import { describe, it, expect, beforeEach, vi } from 'vitest';

const {
  blocksMock,
  blockTrackingMock,
  generateMock,
  setSlideNavigationMock,
  navigateToMock,
  stemsByRef,
  conditionlessStemsMock,
  slidesMock
} = vi.hoisted(() => ({
  blocksMock: vi.fn(),
  blockTrackingMock: vi.fn(),
  generateMock: vi.fn(),
  setSlideNavigationMock: vi.fn(),
  navigateToMock: vi.fn(),
  stemsByRef: {},
  conditionlessStemsMock: vi.fn(),
  slidesMock: vi.fn()
}));

vi.mock('~/modules/blocks/helpers/getBlocksBySlideRef', () => ({ default: () => blocksMock() }));
vi.mock('~/modules/blocks/helpers/getBlockDisplayType', () => ({ default: () => 'PROMPT' }));
vi.mock('~/modules/ls/helpers/getString', () => ({ default: () => 'What would you do?' }));
vi.mock('~/modules/run/helpers/getBlockTracking', () => ({ default: ({ blockRef }) => blockTrackingMock(blockRef) }));
vi.mock('~/modules/run/helpers/setSlideStatus', () => ({ default: vi.fn() }));
vi.mock('~/modules/run/helpers/setSlideNavigation', () => ({ default: (args) => setSlideNavigationMock(args) }));
vi.mock('~/modules/run/helpers/navigateTo', () => ({ default: (args) => navigateToMock(args) }));
vi.mock('~/modules/generate/helpers/generate', () => ({ default: (args) => generateMock(args) }));
vi.mock('~/core/cache/helpers/getCache', () => ({ default: () => ({ data: slidesMock() }) }));
vi.mock('../helpers/getStemByRef', () => ({ default: ({ ref }) => stemsByRef[ref] }));
vi.mock('../helpers/getConditionlessStems', () => ({ default: () => conditionlessStemsMock() }));
vi.mock('../helpers/getStemErrors', () => ({ default: () => [] }));

import triggerStemBranching from '../helpers/triggerStemBranching';

const buildStem = ({ privateChatConditions, wholeClassConditions, defaultBranchingStemRef = null }) => ({
  ref: 'stem-root',
  defaultBranchingStemRef,
  branchingOptions: [
    { _id: 'option-private', stemRef: 'stem-private', conditions: privateChatConditions },
    { _id: 'option-class', stemRef: 'stem-class', conditions: wholeClassConditions }
  ]
});

const multipleChoiceCondition = (conditionId, options) => ({
  _id: conditionId,
  prompts: [{ ref: 'block-choice', options, text: '' }]
});

describe('triggerStemBranching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stemsByRef['stem-private'] = { ref: 'stem-private' };
    stemsByRef['stem-class'] = { ref: 'stem-class' };
    blocksMock.mockReturnValue([{ ref: 'block-choice', blockType: 'MULTIPLE_CHOICE_PROMPT' }]);
    blockTrackingMock.mockReturnValue({ selectedOptions: ['option-a'] });
    conditionlessStemsMock.mockReturnValue([]);
    slidesMock.mockReturnValue([
      { ref: 'slide-private', stemRef: 'stem-private' },
      { ref: 'slide-class', stemRef: 'stem-class' }
    ]);
  });

  it('stores a matched condition and every condition checked', async () => {
    const stem = buildStem({
      privateChatConditions: [multipleChoiceCondition('condition-private', ['option-a'])],
      wholeClassConditions: [multipleChoiceCondition('condition-class', ['option-b'])]
    });

    await triggerStemBranching({ stem, slide: { ref: 'slide-branch' }, router: {} });

    expect(setSlideNavigationMock).toHaveBeenCalledWith({
      slideRef: 'slide-private',
      stemRef: 'stem-private',
      stemNavigation: {
        navigateToStemRef: 'stem-private',
        branchingOptionId: 'option-private',
        method: 'CONDITION',
        items: [{
          blockRef: 'block-choice',
          blockType: 'MULTIPLE_CHOICE_PROMPT',
          conditions: [
            { conditionId: 'condition-private', branchingOptionId: 'option-private', score: 1, reasoning: undefined },
            { conditionId: 'condition-class', branchingOptionId: 'option-class', score: 0, reasoning: undefined }
          ]
        }]
      }
    });
    expect(navigateToMock).toHaveBeenCalledWith({ slideRef: 'slide-private', router: {} });
  });

  it('stores the reasoning for an input prompt condition', async () => {
    blocksMock.mockReturnValue([{ ref: 'block-input', blockType: 'INPUT_PROMPT' }]);
    blockTrackingMock.mockReturnValue({ textValue: 'I would talk to them after class.' });
    generateMock.mockResolvedValue({
      payload: {
        conditions: [{ _id: 'condition-private', score: 0.92, reasoning: 'The user describes speaking privately.' }]
      }
    });
    const stem = buildStem({
      privateChatConditions: [{
        _id: 'condition-private',
        prompts: [{ ref: 'block-input', options: [], text: 'The user talks to the student privately' }]
      }],
      wholeClassConditions: []
    });

    await triggerStemBranching({ stem, slide: { ref: 'slide-branch' }, router: {} });

    const { stemNavigation } = setSlideNavigationMock.mock.calls[0][0];
    expect(stemNavigation.method).toBe('CONDITION');
    expect(stemNavigation.items[0].conditions[0]).toEqual({
      conditionId: 'condition-private',
      branchingOptionId: 'option-private',
      score: 0.92,
      reasoning: 'The user describes speaking privately.'
    });
  });

  it('stores CONDITIONLESS when no condition matches and a stem has no conditions', async () => {
    const stem = buildStem({
      privateChatConditions: [multipleChoiceCondition('condition-private', ['option-b'])],
      wholeClassConditions: []
    });
    conditionlessStemsMock.mockReturnValue([stemsByRef['stem-class']]);

    await triggerStemBranching({ stem, slide: { ref: 'slide-branch' }, router: {} });

    const { stemNavigation } = setSlideNavigationMock.mock.calls[0][0];
    expect(stemNavigation.navigateToStemRef).toBe('stem-class');
    expect(stemNavigation.branchingOptionId).toBe('option-class');
    expect(stemNavigation.method).toBe('CONDITIONLESS');
  });

  it('stores DEFAULT when no condition matches and a default stem is set', async () => {
    const stem = buildStem({
      privateChatConditions: [multipleChoiceCondition('condition-private', ['option-b'])],
      wholeClassConditions: [multipleChoiceCondition('condition-class', ['option-c'])],
      defaultBranchingStemRef: 'stem-class'
    });

    await triggerStemBranching({ stem, slide: { ref: 'slide-branch' }, router: {} });

    const { stemNavigation } = setSlideNavigationMock.mock.calls[0][0];
    expect(stemNavigation.navigateToStemRef).toBe('stem-class');
    expect(stemNavigation.branchingOptionId).toBe('option-class');
    expect(stemNavigation.method).toBe('DEFAULT');
  });

  it('stores nothing when no condition matches and there is no fallback', async () => {
    const stem = buildStem({
      privateChatConditions: [multipleChoiceCondition('condition-private', ['option-b'])],
      wholeClassConditions: [multipleChoiceCondition('condition-class', ['option-c'])]
    });

    await triggerStemBranching({ stem, slide: { ref: 'slide-branch' }, router: {} });

    expect(setSlideNavigationMock).not.toHaveBeenCalled();
    expect(navigateToMock).not.toHaveBeenCalled();
  });
});
