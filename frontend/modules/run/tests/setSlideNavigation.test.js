import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../helpers/getScenarioDetails', () => ({
  default: vi.fn(() => ({ activeSlideRef: 'slide-1' }))
}));

vi.mock('~/modules/stems/helpers/getActiveStemRef', () => ({
  default: vi.fn(() => 'stem-1')
}));

import setSlideNavigation from '../helpers/setSlideNavigation';
import { createCache, resetCache, getCache } from '~/core/cache/helpers/cacheManager';

const seed = (key, data) => {
  resetCache(key);
  createCache({
    key,
    cache: { getInitialData: () => data },
    container: { props: {} }
  });
};

const stemNavigation = {
  navigateToStemRef: 'stem-2',
  branchingOptionId: 'branching-option-1',
  method: 'CONDITION',
  items: [{
    blockRef: 'block-1',
    blockType: 'MULTIPLE_CHOICE_PROMPT',
    conditions: [{
      conditionId: 'condition-1',
      branchingOptionId: 'branching-option-1',
      score: 1
    }]
  }]
};

describe('setSlideNavigation', () => {
  const originalUrl = window.location.href;

  beforeEach(() => {
    seed('run', { stages: [{ slideRef: 'slide-1', stemRef: 'stem-1' }] });
    seed('editor', { stemPath: [] });
    window.history.replaceState({}, '', '/scenarios/scenario-1/create');
  });

  afterEach(() => {
    window.history.replaceState({}, '', originalUrl);
  });

  it('stores the next slide and stem navigation on the active stage', () => {
    setSlideNavigation({ slideRef: 'slide-2', stemRef: 'stem-2', stemNavigation });

    const stage = getCache('run').data.stages[0];
    expect(stage.navigateToSlide).toBe('slide-2');
    expect(stage.stemNavigation).toEqual(stemNavigation);
  });

  it('saves the stages via PUT in play mode', () => {
    window.history.replaceState({}, '', '/play/scenario-1');
    const mutate = vi.spyOn(getCache('run'), 'mutate');

    setSlideNavigation({ slideRef: 'slide-2', stemRef: 'stem-2', stemNavigation });

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        update: {
          stages: [expect.objectContaining({
            slideRef: 'slide-1',
            navigateToSlide: 'slide-2',
            stemNavigation
          })]
        },
        options: { method: 'put' }
      }),
      undefined
    );
  });
});
