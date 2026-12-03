# Run tracking

A run stores one user's progress through one scenario. Each screen change creates a stage, in the order the user navigated, so the stages are the user's path through the scenario's slides and stems.

Going back is view-only. If changing answers is added later, the stages after the current stage are removed and the path starts again from there.

## Stage

| Field | Type | Description |
|---|---|---|
| `slideRef` | String | The slide's ref, or `CONSENT` / `SUMMARY`. |
| `stemRef` | ObjectId | The stem the slide belongs to. |
| `isComplete` | Boolean | Whether the slide is complete. |
| `isSubmitted` | Boolean | Whether the slide has been submitted. |
| `startedAt` | Date | When the user navigated to the slide. |
| `completedAt` | Date | When the slide was completed. |
| `timeSpentMs` | Number | Time spent on the slide. |
| `blocksByRef` | Map | The user's responses, keyed by block ref. |
| `feedbackItems` | Array | Feedback shown on the slide. |
| `feedbackResponses` | Array | The user's responses to feedback. |
| `shouldStopNavigation` | Boolean | Stops automatic navigation after submit. |
| `status` | String | Current processing status, e.g. "Analyzing prompts". |
| `navigateToSlide` | ObjectId | The slide the user is sent to from this slide. |
| `stemNavigation` | Object | How the user was sent to another stem from this slide. Only set on branch-point slides. |

### `stemNavigation`

| Field | Type | Description |
|---|---|---|
| `navigateToStemRef` | ObjectId | The stem the user was sent to. |
| `method` | String | `CONDITION` (a condition matched), `CONDITIONLESS` (the stem with no conditions), or `DEFAULT` (the default stem). |
| `items` | Array | One entry per prompt block (`blockRef`, `blockType`), each with the `conditions` it was checked against (`conditionId`, `branchingOptionId`, `score`, `reasoning`). Same shape as `feedbackItems`. |

## Example

```javascript
{
  _id: '6740a1f2c3b4d5e6f7a8b901',
  type: 'run',
  scenario: '6740a1f2c3b4d5e6f7a8b001',
  user: '6740a1f2c3b4d5e6f7a8b002',
  activeSlideRef: '6740a1f2c3b4d5e6f7a8c003',
  stages: [
    {
      slideRef: 'CONSENT',
      stemRef: null,
      isComplete: true,
      isSubmitted: false,
      startedAt: '2026-11-20T10:00:00.000Z',
      completedAt: '2026-11-20T10:00:20.000Z',
      timeSpentMs: 20000,
      blocksByRef: {},
      feedbackItems: [],
      feedbackResponses: [],
      shouldStopNavigation: false
    },
    {
      slideRef: '6740a1f2c3b4d5e6f7a8c001',
      stemRef: '6740a1f2c3b4d5e6f7a8f001',
      isComplete: true,
      isSubmitted: true,
      startedAt: '2026-11-20T10:00:20.000Z',
      completedAt: '2026-11-20T10:02:55.000Z',
      timeSpentMs: 155000,
      blocksByRef: {
        '6740a1f2c3b4d5e6f7a8d001': {
          selectedOptions: ['6740a1f2c3b4d5e6f7a8e001'],
          isAbleToComplete: true,
          isComplete: true
        },
        '6740a1f2c3b4d5e6f7a8d002': {
          textValue: 'I would ask them to stay behind after class.',
          isAbleToComplete: true,
          isComplete: true
        }
      },
      feedbackItems: [],
      feedbackResponses: [],
      shouldStopNavigation: true,
      navigateToSlide: '6740a1f2c3b4d5e6f7a8c003',
      stemNavigation: {
        navigateToStemRef: '6740a1f2c3b4d5e6f7a8f002',
        method: 'CONDITION',
        items: [
          {
            blockRef: '6740a1f2c3b4d5e6f7a8d001',
            blockType: 'MULTIPLE_CHOICE_PROMPT',
            conditions: [
              {
                conditionId: '6740a1f2c3b4d5e6f7a8f301',
                branchingOptionId: '6740a1f2c3b4d5e6f7a8f201',
                score: 1,
                reasoning: null
              },
              {
                conditionId: '6740a1f2c3b4d5e6f7a8f302',
                branchingOptionId: '6740a1f2c3b4d5e6f7a8f202',
                score: 0,
                reasoning: null
              }
            ]
          },
          {
            blockRef: '6740a1f2c3b4d5e6f7a8d002',
            blockType: 'INPUT_PROMPT',
            conditions: [
              {
                conditionId: '6740a1f2c3b4d5e6f7a8f301',
                branchingOptionId: '6740a1f2c3b4d5e6f7a8f201',
                score: 0.92,
                reasoning: 'The user describes speaking to the student privately.'
              }
            ]
          }
        ]
      }
    },
    {
      slideRef: '6740a1f2c3b4d5e6f7a8c003',
      stemRef: '6740a1f2c3b4d5e6f7a8f002',
      isComplete: false,
      isSubmitted: false,
      startedAt: '2026-11-20T10:02:57.000Z',
      blocksByRef: {},
      feedbackItems: [],
      feedbackResponses: [],
      shouldStopNavigation: false
    }
  ],
  totalTimeSpentMs: 175000,
  isComplete: false,
  isConsentAcknowledged: true,
  hasGivenConsent: true
}
```
