import mongoose, { Schema } from 'mongoose';

const stemNavigationSchema = new Schema({
  navigateToStemRef: { type: mongoose.Schema.Types.ObjectId },
  branchingOptionId: { type: mongoose.Schema.Types.ObjectId },
  method: { type: String, enum: ['CONDITION', 'CONDITIONLESS', 'DEFAULT'] },
  items: [{
    _id: false,
    blockRef: { type: mongoose.Schema.Types.ObjectId },
    blockType: { type: String },
    conditions: [{
      _id: false,
      conditionId: { type: mongoose.Schema.Types.ObjectId },
      branchingOptionId: { type: mongoose.Schema.Types.ObjectId },
      score: { type: Number },
      reasoning: { type: String }
    }]
  }]
}, { _id: false });

const schema = {
  type: { type: String, default: 'run' },
  scenario: { type: mongoose.Schema.Types.ObjectId, ref: 'Scenario', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  activeSlideRef: { type: String },
  stages: [{
    _id: false,
    isComplete: { type: Boolean, default: false },
    isSubmitted: { type: Boolean, default: false },
    slideRef: { type: String, required: true },
    stemRef: { type: mongoose.Schema.Types.ObjectId, default: null },
    startedAt: { type: Date },
    completedAt: { type: Date },
    timeSpentMs: { type: Number },
    feedbackItems: [],
    feedbackResponses: [],
    shouldStopNavigation: { type: Boolean, default: false },
    status: { type: String },
    blocksByRef: {
      type: Map,
      of: {
        audio: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset' },
        isAbleToComplete: { type: Boolean, default: false },
        isComplete: { type: Boolean, default: false },
        textValue: { type: String, default: "" },
        selectedOptions: [String],
        _id: false,
      }
    },
    triggersByRef: {},
    navigateToSlide: { type: mongoose.Schema.Types.ObjectId },
    stemNavigation: { type: stemNavigationSchema }
  }],
  totalTimeSpentMs: { type: Number },
  isArchived: { type: Boolean, default: false },
  archivedAt: { type: Date },
  isComplete: { type: Boolean, default: false },
  completedAt: { type: Date },
  isConsentAcknowledged: { type: Boolean, default: false },
  consentAcknowledgedAt: { type: Date },
  hasGivenConsent: { type: Boolean, default: false },
  givenConsentAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedAt: { type: Date },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date },
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
};

export default schema;