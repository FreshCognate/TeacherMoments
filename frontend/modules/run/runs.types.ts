export type StageFeedbackItemCondition = {
  conditionId: string,
  feedbackItemId: string,
  score: number,
  reasoning?: string
}

export type StageFeedbackItem = {
  blockRef: string,
  blockType: string,
  conditions: StageFeedbackItemCondition[]
}

export type StemNavigationMethod = 'CONDITION' | 'CONDITIONLESS' | 'DEFAULT';

export type StemNavigationCondition = {
  conditionId: string,
  branchingOptionId: string,
  score: number,
  reasoning?: string
}

export type StemNavigationItem = {
  blockRef: string,
  blockType: string,
  conditions: StemNavigationCondition[]
}

export type StemNavigation = {
  navigateToStemRef: string,
  branchingOptionId: string | null,
  method: StemNavigationMethod,
  items: StemNavigationItem[]
}

export type Stage = {
  slideRef: string,
  stemRef: string | null,
  isComplete: boolean,
  isSubmitted?: boolean,
  startedAt?: Date,
  completedAt?: Date,
  timeSpentMs?: number,
  blocksByRef: Record<string, any>,
  feedbackItems?: StageFeedbackItem[],
  feedbackResponses?: any[],
  shouldStopNavigation?: boolean,
  status?: string | null,
  navigateToSlide?: string,
  stemNavigation?: StemNavigation
}

export type Run = {
  _id: string
  isComplete: boolean
}