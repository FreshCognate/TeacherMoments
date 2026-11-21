import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { setupMongo } from '../../../../tests/with-mongo.js';

const { populateRunMock } = vi.hoisted(() => ({ populateRunMock: vi.fn() }));

vi.mock('../helpers/populateRun.js', () => ({ default: (...args) => populateRunMock(...args) }));

import updateUsersRunByScenarioId from '../services/updateUsersRunByScenarioId.js';

const db = setupMongo();

const seedRun = (overrides = {}) => {
  const scenario = new mongoose.Types.ObjectId();
  const user = new mongoose.Types.ObjectId();
  return db.models.Run.create({ scenario, user, ...overrides }).then((run) => ({ run, scenario, user }));
};

describe('updateUsersRunByScenarioId (in-memory mongo)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    populateRunMock.mockImplementation(({ run }) => Promise.resolve(run));
  });

  it('stamps archivedAt when isArchived transitions from false to true', async () => {
    const { run, scenario, user } = await seedRun({ isArchived: false });

    await updateUsersRunByScenarioId(
      { scenarioId: scenario, update: { isArchived: true } }, {}, { models: db.models, user: { _id: user } }
    );

    const stored = await db.models.Run.findById(run._id).lean();
    expect(stored.isArchived).toBe(true);
    expect(stored.archivedAt).toBeInstanceOf(Date);
  });

  it('stamps completedAt when isComplete transitions to true', async () => {
    const { run, scenario, user } = await seedRun({ isComplete: false });

    await updateUsersRunByScenarioId(
      { scenarioId: scenario, update: { isComplete: true } }, {}, { models: db.models, user: { _id: user } }
    );

    const stored = await db.models.Run.findById(run._id).lean();
    expect(stored.completedAt).toBeInstanceOf(Date);
  });

  it('computes timeSpentMs per stage and totals across stages', async () => {
    const { run, scenario, user } = await seedRun({});

    await updateUsersRunByScenarioId(
      {
        scenarioId: scenario,
        update: {
          stages: [
            { slideRef: 'a', startedAt: '2026-05-07T12:00:00Z', completedAt: '2026-05-07T12:00:05Z' },
            { slideRef: 'b', startedAt: '2026-05-07T12:01:00Z', completedAt: '2026-05-07T12:01:10Z' }
          ]
        }
      },
      {},
      { models: db.models, user: { _id: user } }
    );

    const stored = await db.models.Run.findById(run._id).lean();
    expect(stored.stages[0].timeSpentMs).toBe(5000);
    expect(stored.stages[1].timeSpentMs).toBe(10000);
    expect(stored.totalTimeSpentMs).toBe(15000);
  });

  it('stores the stem and stem navigation on each stage', async () => {
    const { run, scenario, user } = await seedRun({});
    const stemRef = new mongoose.Types.ObjectId();
    const navigateToStemRef = new mongoose.Types.ObjectId();
    const branchingOptionId = new mongoose.Types.ObjectId();
    const blockRef = new mongoose.Types.ObjectId();
    const conditionId = new mongoose.Types.ObjectId();

    await updateUsersRunByScenarioId(
      {
        scenarioId: scenario,
        update: {
          stages: [
            { slideRef: 'CONSENT', stemRef: null },
            {
              slideRef: 'slide-a',
              stemRef: String(stemRef),
              stemNavigation: {
                navigateToStemRef: String(navigateToStemRef),
                branchingOptionId: String(branchingOptionId),
                method: 'CONDITION',
                items: [{
                  blockRef: String(blockRef),
                  blockType: 'INPUT_PROMPT',
                  conditions: [{
                    conditionId: String(conditionId),
                    branchingOptionId: String(branchingOptionId),
                    score: 0.92,
                    reasoning: 'The user describes speaking to the student privately.'
                  }]
                }]
              }
            }
          ]
        }
      },
      {},
      { models: db.models, user: { _id: user } }
    );

    const stored = await db.models.Run.findById(run._id).lean();
    expect(stored.stages[0].stemRef).toBeNull();
    expect(stored.stages[0].stemNavigation).toBeUndefined();
    expect(String(stored.stages[1].stemRef)).toBe(String(stemRef));
    expect(String(stored.stages[1].stemNavigation.navigateToStemRef)).toBe(String(navigateToStemRef));
    expect(String(stored.stages[1].stemNavigation.branchingOptionId)).toBe(String(branchingOptionId));
    expect(stored.stages[1].stemNavigation.method).toBe('CONDITION');
    const storedItem = stored.stages[1].stemNavigation.items[0];
    expect(String(storedItem.blockRef)).toBe(String(blockRef));
    expect(storedItem.blockType).toBe('INPUT_PROMPT');
    expect(String(storedItem.conditions[0].conditionId)).toBe(String(conditionId));
    expect(String(storedItem.conditions[0].branchingOptionId)).toBe(String(branchingOptionId));
    expect(storedItem.conditions[0].score).toBe(0.92);
    expect(storedItem.conditions[0].reasoning).toBe('The user describes speaking to the student privately.');
  });

  it('stamps updatedAt and updatedBy on every update', async () => {
    const { run, scenario, user } = await seedRun({});

    await updateUsersRunByScenarioId(
      { scenarioId: scenario, update: { activeSlideRef: 'slide-x' } }, {}, { models: db.models, user: { _id: user } }
    );

    const stored = await db.models.Run.findById(run._id).lean();
    expect(stored.updatedAt).toBeInstanceOf(Date);
    expect(String(stored.updatedBy)).toBe(String(user));
  });

  it('returns the populated updated run', async () => {
    const { scenario, user } = await seedRun({});

    const result = await updateUsersRunByScenarioId(
      { scenarioId: scenario, update: {} }, {}, { models: db.models, user: { _id: user } }
    );

    expect(populateRunMock).toHaveBeenCalled();
    expect(String(result.scenario)).toBe(String(scenario));
  });
});
