import '../../backend/modules/runs/index.js';
import '../../backend/modules/slides/index.js';
import '../../backend/modules/stems/index.js';
import '../../backend/modules/triggers/index.js';
import withConnection from '../../backend/core/databases/helpers/withConnection.js';
import every from 'lodash/every.js';
import find from 'lodash/find.js';
import flatMap from 'lodash/flatMap.js';
import groupBy from 'lodash/groupBy.js';
import includes from 'lodash/includes.js';
import map from 'lodash/map.js';
import some from 'lodash/some.js';

const PSEUDO_SLIDE_REFS = ['CONSENT', 'SUMMARY'];

const makeReport = () => ({
  runsUpdated: 0,
  stemRefsAdded: 0,
  slidesNotFound: 0,
  stemNavigationsAdded: 0,
  stemNavigationsWithScores: 0,
  methodsUndetermined: 0
});

const isSameRef = (refA, refB) => String(refA) === String(refB);

const buildByRef = (publishedDocuments, draftDocuments) => {
  const byRef = new Map();
  for (const document of draftDocuments) byRef.set(String(document.ref), document);
  for (const document of publishedDocuments) byRef.set(String(document.ref), document);
  return byRef;
};

const getScenarioLookups = async ({ models, scenarioId, cache }) => {
  const cacheKey = String(scenarioId);
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  // Published documents are what the run was played against; draft documents (including
  // soft-deleted ones) fill in anything a later republish has removed.
  const [publishedSlides, draftSlides, publishedStems, draftStems, publishedTriggers, draftTriggers] = await Promise.all([
    models.Published_Slide.find({ scenario: scenarioId }).lean(),
    models.Slide.find({ scenario: scenarioId }).lean(),
    models.Published_Stem.find({ scenario: scenarioId }).lean(),
    models.Stem.find({ scenario: scenarioId }).lean(),
    models.Published_Trigger.find({ scenario: scenarioId }).lean(),
    models.Trigger.find({ scenario: scenarioId }).lean()
  ]);

  const lookups = {
    slidesByRef: buildByRef(publishedSlides, draftSlides),
    stemsByRef: buildByRef(publishedStems, draftStems),
    triggersByRef: buildByRef(publishedTriggers, draftTriggers)
  };

  cache.set(cacheKey, lookups);
  return lookups;
};

const getBranchingTrackingItems = ({ stage, parentStem, triggersByRef }) => {
  const branchingOptionIds = map(parentStem?.branchingOptions, (branchingOption) => String(branchingOption._id));

  for (const [triggerRef, trackingItems] of Object.entries(stage.triggersByRef || {})) {
    const trigger = triggersByRef.get(String(triggerRef));

    if (trigger) {
      if (trigger.action === 'BRANCH_TO_STEM_FROM_PROMPTS') return trackingItems;
      continue;
    }

    const triggerItemIds = flatMap(trackingItems, (trackingItem) => map(trackingItem.conditions, (condition) => String(condition.triggerItemId)));
    if (triggerItemIds.length > 0 && every(triggerItemIds, (triggerItemId) => includes(branchingOptionIds, triggerItemId))) {
      return trackingItems;
    }
  }

  return [];
};

const convertTrackingItems = (trackingItems) => {
  // The trigger-to-stem conversion kept each trigger item's _id as its branching option's _id,
  // so triggerItemId is carried over as branchingOptionId alongside the original score and reasoning.
  return map(trackingItems, (trackingItem) => ({
    blockRef: trackingItem.blockRef,
    blockType: trackingItem.blockType,
    conditions: map(trackingItem.conditions, (condition) => ({
      conditionId: condition.conditionId,
      branchingOptionId: condition.triggerItemId,
      score: condition.score,
      reasoning: condition.reasoning
    }))
  }));
};

const hasMatchedCondition = (items) => {
  const conditionsById = groupBy(flatMap(items, 'conditions'), (condition) => String(condition.conditionId));
  return some(conditionsById, (conditionScores) => every(conditionScores, (condition) => condition.score >= 0.7));
};

const getMethod = ({ parentStem, navigateToStemRef, items }) => {
  if (hasMatchedCondition(items)) return 'CONDITION';

  const branchingOption = find(parentStem?.branchingOptions, (option) => isSameRef(option.stemRef, navigateToStemRef));
  if (!branchingOption) return null;
  if (!branchingOption.conditions?.length) return 'CONDITIONLESS';

  const isDefaultStem = isSameRef(parentStem.defaultBranchingStemRef, navigateToStemRef);
  if (items.length > 0) return isDefaultStem ? 'DEFAULT' : null;
  return isDefaultStem ? null : 'CONDITION';
};

const getStageUpdates = ({ stage, stageIndex, slidesByRef, stemsByRef, triggersByRef, report }) => {
  const updates = {};
  let stemRef = stage.stemRef;

  if (!stemRef && !includes(PSEUDO_SLIDE_REFS, stage.slideRef)) {
    const slide = slidesByRef.get(String(stage.slideRef));
    if (slide?.stemRef) {
      stemRef = slide.stemRef;
      // Sets the stage's stemRef to the stem its slide belongs to.
      updates[`stages.${stageIndex}.stemRef`] = stemRef;
      report.stemRefsAdded += 1;
    } else {
      report.slidesNotFound += 1;
    }
  }

  if (stage.navigateToSlide && !stage.stemNavigation) {
    const navigateToSlide = slidesByRef.get(String(stage.navigateToSlide));

    if (navigateToSlide?.stemRef) {
      const parentStem = stemsByRef.get(String(stemRef));
      const items = convertTrackingItems(getBranchingTrackingItems({ stage, parentStem, triggersByRef }));
      const method = getMethod({ parentStem, navigateToStemRef: navigateToSlide.stemRef, items });

      const stemNavigation = {
        navigateToStemRef: navigateToSlide.stemRef,
        items
      };
      if (method) {
        stemNavigation.method = method;
      } else {
        report.methodsUndetermined += 1;
      }

      // Adds stemNavigation to the branch-point stage, built from navigateToSlide and the old branching trigger tracking.
      updates[`stages.${stageIndex}.stemNavigation`] = stemNavigation;
      report.stemNavigationsAdded += 1;
      if (items.length > 0) report.stemNavigationsWithScores += 1;
    }
  }

  return updates;
};

const convertRuns = async ({ models, report }) => {
  const cache = new Map();
  const runCount = await models.Run.countDocuments({});

  console.log(`Processing ${runCount} Run documents`);

  for await (const run of models.Run.find({}).lean().cursor()) {
    const { slidesByRef, stemsByRef, triggersByRef } = await getScenarioLookups({ models, scenarioId: run.scenario, cache });

    let updates = {};
    for (const [stageIndex, stage] of (run.stages || []).entries()) {
      updates = { ...updates, ...getStageUpdates({ stage, stageIndex, slidesByRef, stemsByRef, triggersByRef, report }) };
    }

    if (Object.keys(updates).length === 0) continue;

    // Writes only the new stage fields, leaving everything else on the run, including triggersByRef, untouched.
    await models.Run.updateOne({ _id: run._id }, { $set: updates });
    report.runsUpdated += 1;
  }
};

export default async () => withConnection(async (connection) => {

  const { models } = connection;

  const report = makeReport();
  await convertRuns({ models, report });

  console.log('---');
  console.log(`Runs: updated ${report.runsUpdated}, added ${report.stemRefsAdded} stemRefs (${report.slidesNotFound} slides not found), added ${report.stemNavigationsAdded} stemNavigations (${report.stemNavigationsWithScores} with scores, ${report.methodsUndetermined} without a determinable method)`);
  console.log('Upgrade complete');

});
