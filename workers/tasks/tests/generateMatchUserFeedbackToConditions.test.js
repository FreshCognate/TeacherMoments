import { describe, it, expect, vi, beforeEach } from 'vitest';

const { agentRunMock, addUserMessageMock, createAgentMock } = vi.hoisted(() => ({
  agentRunMock: vi.fn(),
  addUserMessageMock: vi.fn(),
  createAgentMock: vi.fn()
}));

vi.mock('../../agents/helpers/createAgent.js', () => ({
  default: (...args) => createAgentMock(...args)
}));

import generateMatchUserFeedbackToConditions from '../generateMatchUserFeedbackToConditions.js';

const conditions = [
  { _id: '6a1f0c2b9d4e8f7a6b5c4d3e', condition: 'The answer names a way to form groups.' },
  { _id: '6a1f0c2b9d4e8f7a6b5c4d3f', condition: 'The answer gives no real plan.' }
];

beforeEach(() => {
  vi.clearAllMocks();
  agentRunMock.mockResolvedValue({ conditions: [] });
  createAgentMock.mockReturnValue({
    addSystemMessage: vi.fn(),
    addUserMessage: addUserMessageMock,
    run: agentRunMock
  });
});

describe('generateMatchUserFeedbackToConditions', () => {
  it('scores with the large agent at medium thinking', async () => {
    await generateMatchUserFeedbackToConditions({ stem: 'q', usersAnswer: 'a', conditions });

    expect(createAgentMock).toHaveBeenCalledWith(expect.objectContaining({ quality: 'large', thinking: 'medium' }));
  });

  it('only allows the given condition ids, one score for each condition', async () => {
    await generateMatchUserFeedbackToConditions({ stem: 'q', usersAnswer: 'a', conditions });

    const { schema } = createAgentMock.mock.calls[0][0];
    const conditionsSchema = schema.properties.conditions;

    expect(conditionsSchema.minItems).toBe(2);
    expect(conditionsSchema.maxItems).toBe(2);
    expect(conditionsSchema.items.properties._id.enum).toEqual([
      '6a1f0c2b9d4e8f7a6b5c4d3e',
      '6a1f0c2b9d4e8f7a6b5c4d3f'
    ]);
    expect(conditionsSchema.items.required).toEqual(['_id', 'reasoning', 'score']);
  });

  it('puts the reasoning before the score, as the prompt asks', async () => {
    await generateMatchUserFeedbackToConditions({ stem: 'q', usersAnswer: 'a', conditions });

    const { schema } = createAgentMock.mock.calls[0][0];

    expect(Object.keys(schema.properties.conditions.items.properties)).toEqual(['_id', 'reasoning', 'score']);
  });

  it('sends no schema when there are no conditions', async () => {
    await generateMatchUserFeedbackToConditions({ stem: 'q', usersAnswer: 'a', conditions: [] });

    expect(createAgentMock.mock.calls[0][0].schema).toBeUndefined();
  });

  it('sends the question, the answer and each condition id to the agent', async () => {
    await generateMatchUserFeedbackToConditions({ stem: 'Which grouping?', usersAnswer: 'Random groups', conditions });

    const message = addUserMessageMock.mock.calls[0][0];

    expect(message).toContain('Which grouping?');
    expect(message).toContain('Random groups');
    expect(message).toContain('_id: 6a1f0c2b9d4e8f7a6b5c4d3e');
    expect(message).toContain('_id: 6a1f0c2b9d4e8f7a6b5c4d3f');
  });

  it('returns the agent reply', async () => {
    const reply = { conditions: [{ _id: '6a1f0c2b9d4e8f7a6b5c4d3e', reasoning: 'r', score: 0.9 }] };
    agentRunMock.mockResolvedValue(reply);

    const result = await generateMatchUserFeedbackToConditions({ stem: 'q', usersAnswer: 'a', conditions });

    expect(result).toBe(reply);
  });
});
