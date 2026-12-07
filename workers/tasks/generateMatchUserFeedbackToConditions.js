import createAgent from "../agents/helpers/createAgent.js";
import each from 'lodash/each.js';
import map from 'lodash/map.js';

const getSchema = (conditions) => {
  const conditionIds = map(conditions, (condition) => String(condition._id));

  if (conditionIds.length === 0) return undefined;

  return {
    type: 'object',
    properties: {
      conditions: {
        type: 'array',
        minItems: conditionIds.length,
        maxItems: conditionIds.length,
        items: {
          type: 'object',
          properties: {
            _id: { type: 'string', enum: conditionIds },
            reasoning: { type: 'string' },
            score: { type: 'number', minimum: 0, maximum: 1 }
          },
          required: ['_id', 'reasoning', 'score']
        }
      }
    },
    required: ['conditions']
  };
};

export default async ({ stem, usersAnswer, conditions }) => {

  const agent = createAgent({ quality: 'large', thinking: 'medium', schema: getSchema(conditions) });

  let conditionsAsString = "";

  each(conditions, (condition) => {
    conditionsAsString += `
      _id: ${condition._id}
      condition: ${condition.condition}
    `
  })

  agent.addSystemMessage(`
    You are a supporting coach who is guiding a learner through a set of scenarios. 
    During this scenario the learner is asked a question and you need to match their answer to a set of predefined possible answers.
    The JSON structured returned should be: 
    
    {"conditions": [{"_id": "", "reasoning": "", "score": 0.0}]}
    
    Where:
    - "_id" = The id of the condition.
    - "score" = How much on a scale of 0.0 to 1.0 that this condition matches the users input. 
      0.0 being not at all, 0.5 being a partial match and 1.0 being an exact match.
    - "reasoning" = The reason why you chose the score for this condition

    Important: Always return a score!
  `);

  agent.addUserMessage(`
      Based upon the user answering the following question:
  
      ## Question
      ${stem}

      ## User's answer
      ${usersAnswer}

      ## Conditions
      ${conditionsAsString}
    `)

  const response = await agent.run()

  return response;

}
