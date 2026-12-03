import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { setupMongo } from '../../../tests/with-mongo.js';

const { connectDatabaseMock } = vi.hoisted(() => ({ connectDatabaseMock: vi.fn() }));

vi.mock('../../../backend/core/databases/helpers/connectDatabase.js', () => ({
  default: (...args) => connectDatabaseMock(...args)
}));

import addStemTrackingToRuns from '../addStemTrackingToRuns.js';

const db = setupMongo();

const objectId = () => new mongoose.Types.ObjectId();

const buildScenario = async ({ privateChatConditions = null, defaultBranchingStemRef = null } = {}) => {
  const scenario = objectId();
  const rootStemRef = objectId();
  const privateStemRef = objectId();
  const classStemRef = objectId();
  const privateOptionId = objectId();
  const classOptionId = objectId();
  const privateConditionId = objectId();
  const classConditionId = objectId();
  const choiceBlockRef = objectId();
  const inputBlockRef = objectId();

  const rootStem = {
    scenario,
    ref: rootStemRef,
    isRoot: true,
    defaultBranchingStemRef,
    branchingOptions: [
      {
        _id: privateOptionId,
        stemRef: privateStemRef,
        conditions: privateChatConditions || [{
          _id: privateConditionId,
          prompts: [{ ref: choiceBlockRef, options: ['option-a'] }, { ref: inputBlockRef, text: 'Talks privately' }]
        }]
      },
      {
        _id: classOptionId,
        stemRef: classStemRef,
        conditions: [{ _id: classConditionId, prompts: [{ ref: choiceBlockRef, options: ['option-b'] }] }]
      }
    ]
  };

  await db.models.Published_Stem.create(rootStem);

  const branchSlideRef = objectId();
  const privateSlideRef = objectId();
  const classSlideRef = objectId();

  await db.models.Published_Slide.create([
    { scenario, ref: branchSlideRef, stemRef: rootStemRef, sortOrder: 0 },
    { scenario, ref: privateSlideRef, stemRef: privateStemRef, sortOrder: 0 },
    { scenario, ref: classSlideRef, stemRef: classStemRef, sortOrder: 0 }
  ]);

  return {
    scenario,
    rootStemRef,
    privateStemRef,
    classStemRef,
    privateOptionId,
    classOptionId,
    privateConditionId,
    classConditionId,
    choiceBlockRef,
    inputBlockRef,
    branchSlideRef,
    privateSlideRef,
    classSlideRef
  };
};

const createTrigger = (Model, { scenario, elementRef, action }) => Model.create({
  scenario,
  ref: objectId(),
  elementRef,
  triggerType: 'SLIDE',
  action,
  isDeleted: true
});

const insertLegacyRun = async ({ scenario, stages }) => {
  const { insertedId } = await db.models.Run.collection.insertOne({
    type: 'run',
    scenario,
    user: objectId(),
    stages
  });
  return insertedId;
};

const getStages = async (runId) => (await db.models.Run.findById(runId).lean()).stages;

describe('addStemTrackingToRuns (in-memory mongo)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    connectDatabaseMock.mockResolvedValue({ models: db.models, close: vi.fn() });
  });

  it('sets each stage stemRef from its slide and leaves CONSENT and SUMMARY without one', async () => {
    const scenarioDetails = await buildScenario();
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [
        { slideRef: 'CONSENT', blocksByRef: {} },
        { slideRef: String(scenarioDetails.branchSlideRef), blocksByRef: {} },
        { slideRef: 'SUMMARY', blocksByRef: {} }
      ]
    });

    await addStemTrackingToRuns();

    const stages = await getStages(runId);
    expect(stages[0].stemRef).toBeUndefined();
    expect(String(stages[1].stemRef)).toBe(String(scenarioDetails.rootStemRef));
    expect(stages[2].stemRef).toBeUndefined();
  });

  it('falls back to a soft-deleted draft slide when the published slide is gone', async () => {
    const scenario = objectId();
    const stemRef = objectId();
    const slideRef = objectId();
    await db.models.Slide.create({ scenario, ref: slideRef, stemRef, sortOrder: 0, isDeleted: true });
    const runId = await insertLegacyRun({ scenario, stages: [{ slideRef: String(slideRef), blocksByRef: {} }] });

    await addStemTrackingToRuns();

    expect(String((await getStages(runId))[0].stemRef)).toBe(String(stemRef));
  });

  it('carries over the score and reasoning from old branching trigger tracking', async () => {
    const scenarioDetails = await buildScenario();
    const trigger = await createTrigger(db.models.Trigger, {
      scenario: scenarioDetails.scenario,
      elementRef: scenarioDetails.branchSlideRef,
      action: 'BRANCH_TO_STEM_FROM_PROMPTS'
    });
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        blocksByRef: {},
        navigateToSlide: scenarioDetails.privateSlideRef,
        triggersByRef: {
          [String(trigger.ref)]: [
            {
              blockRef: String(scenarioDetails.choiceBlockRef),
              blockType: 'MULTIPLE_CHOICE_PROMPT',
              conditions: [
                { conditionId: String(scenarioDetails.privateConditionId), triggerItemId: String(scenarioDetails.privateOptionId), score: 1 },
                { conditionId: String(scenarioDetails.classConditionId), triggerItemId: String(scenarioDetails.classOptionId), score: 0 }
              ]
            },
            {
              blockRef: String(scenarioDetails.inputBlockRef),
              blockType: 'INPUT_PROMPT',
              conditions: [{
                conditionId: String(scenarioDetails.privateConditionId),
                triggerItemId: String(scenarioDetails.privateOptionId),
                score: 0.92,
                reasoning: 'The user describes speaking privately.'
              }]
            }
          ]
        }
      }]
    });

    await addStemTrackingToRuns();

    const { stemNavigation, triggersByRef } = (await getStages(runId))[0];
    expect(String(stemNavigation.navigateToStemRef)).toBe(String(scenarioDetails.privateStemRef));
    expect(stemNavigation.method).toBe('CONDITION');
    expect(stemNavigation.items).toHaveLength(2);
    expect(stemNavigation.items[0].blockType).toBe('MULTIPLE_CHOICE_PROMPT');
    expect(String(stemNavigation.items[0].conditions[1].branchingOptionId)).toBe(String(scenarioDetails.classOptionId));
    expect(stemNavigation.items[0].conditions[1].score).toBe(0);
    expect(String(stemNavigation.items[1].blockRef)).toBe(String(scenarioDetails.inputBlockRef));
    expect(String(stemNavigation.items[1].conditions[0].conditionId)).toBe(String(scenarioDetails.privateConditionId));
    expect(String(stemNavigation.items[1].conditions[0].branchingOptionId)).toBe(String(scenarioDetails.privateOptionId));
    expect(stemNavigation.items[1].conditions[0].score).toBe(0.92);
    expect(stemNavigation.items[1].conditions[0].reasoning).toBe('The user describes speaking privately.');
    expect(triggersByRef[String(trigger.ref)]).toHaveLength(2);
  });

  it('recognises branching tracking by its branching option ids when the trigger no longer exists', async () => {
    const scenarioDetails = await buildScenario();
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        blocksByRef: {},
        navigateToSlide: scenarioDetails.classSlideRef,
        triggersByRef: {
          [String(objectId())]: [{
            blockRef: String(scenarioDetails.choiceBlockRef),
            blockType: 'MULTIPLE_CHOICE_PROMPT',
            conditions: [{ conditionId: String(scenarioDetails.classConditionId), triggerItemId: String(scenarioDetails.classOptionId), score: 1 }]
          }]
        }
      }]
    });

    await addStemTrackingToRuns();

    const { stemNavigation } = (await getStages(runId))[0];
    expect(stemNavigation.method).toBe('CONDITION');
    expect(stemNavigation.items[0].conditions[0].score).toBe(1);
  });

  it('does not carry over feedback trigger tracking as branching', async () => {
    const scenarioDetails = await buildScenario();
    const feedbackTrigger = await createTrigger(db.models.Trigger, {
      scenario: scenarioDetails.scenario,
      elementRef: scenarioDetails.branchSlideRef,
      action: 'SHOW_FEEDBACK_FROM_PROMPTS'
    });
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        blocksByRef: {},
        navigateToSlide: scenarioDetails.classSlideRef,
        triggersByRef: {
          [String(feedbackTrigger.ref)]: [{
            blockRef: String(scenarioDetails.choiceBlockRef),
            blockType: 'MULTIPLE_CHOICE_PROMPT',
            conditions: [{ conditionId: String(objectId()), triggerItemId: String(objectId()), score: 1 }]
          }]
        }
      }]
    });

    await addStemTrackingToRuns();

    const { stemNavigation } = (await getStages(runId))[0];
    expect(stemNavigation.items).toEqual([]);
    expect(stemNavigation.method).toBe('CONDITION');
  });

  it('stores DEFAULT when the scores show no condition matched and the target is the default stem', async () => {
    const scenarioDetails = await buildScenario({ defaultBranchingStemRef: null });
    await db.models.Published_Stem.updateOne({ ref: scenarioDetails.rootStemRef }, { defaultBranchingStemRef: scenarioDetails.classStemRef });
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        blocksByRef: {},
        navigateToSlide: scenarioDetails.classSlideRef,
        triggersByRef: {
          [String(objectId())]: [{
            blockRef: String(scenarioDetails.choiceBlockRef),
            blockType: 'MULTIPLE_CHOICE_PROMPT',
            conditions: [{ conditionId: String(scenarioDetails.classConditionId), triggerItemId: String(scenarioDetails.classOptionId), score: 0 }]
          }]
        }
      }]
    });

    await addStemTrackingToRuns();

    expect((await getStages(runId))[0].stemNavigation.method).toBe('DEFAULT');
  });

  it('stores CONDITIONLESS when the target stem has no conditions', async () => {
    const scenarioDetails = await buildScenario({ privateChatConditions: [] });
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        blocksByRef: {},
        navigateToSlide: scenarioDetails.privateSlideRef
      }]
    });

    await addStemTrackingToRuns();

    const { stemNavigation } = (await getStages(runId))[0];
    expect(stemNavigation.method).toBe('CONDITIONLESS');
    expect(stemNavigation.items).toEqual([]);
  });

  it('leaves the method unset when it cannot be worked out without scores', async () => {
    const scenarioDetails = await buildScenario();
    await db.models.Published_Stem.updateOne({ ref: scenarioDetails.rootStemRef }, { defaultBranchingStemRef: scenarioDetails.classStemRef });
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        blocksByRef: {},
        navigateToSlide: scenarioDetails.classSlideRef
      }]
    });

    await addStemTrackingToRuns();

    const { stemNavigation } = (await getStages(runId))[0];
    expect(String(stemNavigation.navigateToStemRef)).toBe(String(scenarioDetails.classStemRef));
    expect(stemNavigation.method).toBeUndefined();
  });

  it('fills in a stemRef that a later save defaulted to null', async () => {
    const scenarioDetails = await buildScenario();
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{ slideRef: String(scenarioDetails.branchSlideRef), stemRef: null, blocksByRef: {} }]
    });

    await addStemTrackingToRuns();

    expect(String((await getStages(runId))[0].stemRef)).toBe(String(scenarioDetails.rootStemRef));
  });

  it('leaves runs that already have stem tracking unchanged', async () => {
    const scenarioDetails = await buildScenario();
    const stemNavigation = { navigateToStemRef: scenarioDetails.classStemRef, method: 'CONDITION', items: [] };
    const runId = await insertLegacyRun({
      scenario: scenarioDetails.scenario,
      stages: [{
        slideRef: String(scenarioDetails.branchSlideRef),
        stemRef: scenarioDetails.privateStemRef,
        blocksByRef: {},
        navigateToSlide: scenarioDetails.privateSlideRef,
        stemNavigation
      }]
    });

    await addStemTrackingToRuns();

    const stage = (await getStages(runId))[0];
    expect(String(stage.stemRef)).toBe(String(scenarioDetails.privateStemRef));
    expect(String(stage.stemNavigation.navigateToStemRef)).toBe(String(scenarioDetails.classStemRef));
  });
});
