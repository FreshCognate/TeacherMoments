import { describe, it, expect } from 'vitest';
import Joi from 'joi';
import routes from '../play.routes.js';

const updateRunBody = Joi.object(routes.find((route) => route.route === '/play/runs').update.body);

const branchPointStage = {
  slideRef: '6740a1f2c3b4d5e6f7a8c001',
  stemRef: '6740a1f2c3b4d5e6f7a8f001',
  navigateToSlide: '6740a1f2c3b4d5e6f7a8c003',
  stemNavigation: {
    navigateToStemRef: '6740a1f2c3b4d5e6f7a8f002',
    branchingOptionId: '6740a1f2c3b4d5e6f7a8f201',
    method: 'CONDITION',
    items: [{
      blockRef: '6740a1f2c3b4d5e6f7a8d002',
      blockType: 'INPUT_PROMPT',
      conditions: [{
        conditionId: '6740a1f2c3b4d5e6f7a8f301',
        branchingOptionId: '6740a1f2c3b4d5e6f7a8f201',
        score: 0.92,
        reasoning: 'The user describes speaking to the student privately.'
      }]
    }]
  }
};

describe('play routes', () => {
  it('accepts a stage with a stem and stem navigation', () => {
    expect(updateRunBody.validate({ stages: [branchPointStage] }).error).toBeUndefined();
  });

  it('accepts a stage with no stem', () => {
    expect(updateRunBody.validate({ stages: [{ slideRef: 'CONSENT', stemRef: null }] }).error).toBeUndefined();
  });

  it('accepts a condition with no reasoning', () => {
    const stage = {
      ...branchPointStage,
      stemNavigation: {
        ...branchPointStage.stemNavigation,
        items: [{
          blockRef: '6740a1f2c3b4d5e6f7a8d001',
          blockType: 'MULTIPLE_CHOICE_PROMPT',
          conditions: [{
            conditionId: '6740a1f2c3b4d5e6f7a8f301',
            branchingOptionId: '6740a1f2c3b4d5e6f7a8f201',
            score: 1,
            reasoning: null
          }]
        }]
      }
    };
    expect(updateRunBody.validate({ stages: [stage] }).error).toBeUndefined();
  });

  it('rejects an unknown stem navigation method', () => {
    const stage = {
      ...branchPointStage,
      stemNavigation: { ...branchPointStage.stemNavigation, method: 'MANUAL' }
    };
    expect(updateRunBody.validate({ stages: [stage] }).error).toBeDefined();
  });
});
