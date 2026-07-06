import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

const MBTI_QUESTIONS = [
  { id: 'q1', text: 'At a party, you tend to...', option_a: 'Mingle with many people, including strangers', option_b: 'Stick to a few close friends or spend time alone', dimension: 'EI' },
  { id: 'q2', text: 'After a long week, you recharge by...', option_a: 'Going out and being social', option_b: 'Staying in and having quiet time', dimension: 'EI' },
  { id: 'q3', text: 'In group projects, you prefer to...', option_a: 'Take the lead and coordinate the group', option_b: 'Work independently on your assigned part', dimension: 'EI' },
  { id: 'q4', text: 'You feel most energized when...', option_a: 'Surrounded by people and activity', option_b: 'Alone or with one close person', dimension: 'EI' },
  { id: 'q5', text: 'When you have a problem, you first...', option_a: 'Talk it through with someone', option_b: 'Think it through on your own', dimension: 'EI' },
  { id: 'q6', text: 'You trust more in...', option_a: 'Concrete facts and direct experience', option_b: 'Patterns, hunches, and possibilities', dimension: 'SN' },
  { id: 'q7', text: 'When learning something new, you prefer...', option_a: 'Step-by-step instructions with clear examples', option_b: 'Understanding the big picture first', dimension: 'SN' },
  { id: 'q8', text: 'You are more drawn to...', option_a: 'What is real and present', option_b: 'What could be and what might happen', dimension: 'SN' },
  { id: 'q9', text: 'In conversations, you focus on...', option_a: 'The specific details being discussed', option_b: 'The underlying meaning and implications', dimension: 'SN' },
  { id: 'q10', text: 'You would rather be known as...', option_a: 'Practical and grounded', option_b: 'Imaginative and visionary', dimension: 'SN' },
  { id: 'q11', text: 'When making decisions, you rely more on...', option_a: 'Logic and objective analysis', option_b: 'Personal values and how others will be affected', dimension: 'TF' },
  { id: 'q12', text: 'A friend shares bad news. You first...', option_a: 'Help them analyze the situation and find solutions', option_b: 'Offer emotional support and empathy', dimension: 'TF' },
  { id: 'q13', text: 'You believe the best decisions are made by...', option_a: 'Removing emotion and being purely rational', option_b: 'Considering both logic and human impact', dimension: 'TF' },
  { id: 'q14', text: 'When someone is upset with you, you...', option_a: 'Try to understand the logical reason for their reaction', option_b: 'Feel deeply affected and want to restore harmony', dimension: 'TF' },
  { id: 'q15', text: 'You value more in others...', option_a: 'Competence and intelligence', option_b: 'Warmth and compassion', dimension: 'TF' },
  { id: 'q16', text: 'Your workspace is usually...', option_a: 'Organized with everything in its place', option_b: 'Flexible and a bit chaotic — you know where things are', dimension: 'JP' },
  { id: 'q17', text: 'You prefer to...', option_a: 'Have a plan and stick to it', option_b: 'Keep options open and adapt as you go', dimension: 'JP' },
  { id: 'q18', text: 'Deadlines feel...', option_a: 'Like helpful structure that keeps you on track', option_b: 'Like pressure that stifles your creativity', dimension: 'JP' },
  { id: 'q19', text: 'On vacation, you prefer...', option_a: 'A detailed itinerary planned in advance', option_b: 'Spontaneous exploration with no fixed schedule', dimension: 'JP' },
  { id: 'q20', text: 'You feel most comfortable when...', option_a: 'Things are decided and settled', option_b: 'Things are open and flexible', dimension: 'JP' },
];

export function registerMBTIRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/mbti/questions', {
    schema: {
      description: 'Get MBTI assessment questions',
      tags: ['mbti'],
      response: {
        200: {
          type: 'object',
          properties: {
            questions: { type: 'array' },
          },
        },
      },
    },
  }, async () => {
    return { questions: MBTI_QUESTIONS };
  });

  fastify.post('/api/mbti/submit', {
    schema: {
      description: 'Submit MBTI answers and compute type',
      tags: ['mbti'],
      body: {
        type: 'object',
        required: ['user_id', 'answers'],
        properties: {
          user_id: { type: 'string' },
          answers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question_id: { type: 'string' },
                answer: { type: 'string', enum: ['A', 'B'] },
              },
            },
          },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            mbti_result: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                mbti_type: { type: 'string' },
                dimension_scores: { type: 'object' },
              },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{
    Body: {
      user_id: string;
      answers: Array<{ question_id: string; answer: 'A' | 'B' }>;
    };
  }>) => {
    const { user_id, answers } = request.body;
    app.logger.info({ user_id, answerCount: answers.length }, 'Submitting MBTI');

    try {
      const dimensionScores: Record<string, number> = {
        EI: 0,
        SN: 0,
        TF: 0,
        JP: 0,
      };

      const answerMap = new Map(answers.map(a => [a.question_id, a.answer]));

      MBTI_QUESTIONS.forEach(q => {
        const answer = answerMap.get(q.id);
        if (answer === 'A') {
          dimensionScores[q.dimension]++;
        }
      });

      const mbtiType = [
        dimensionScores.EI >= 2.5 ? 'E' : 'I',
        dimensionScores.SN >= 2.5 ? 'S' : 'N',
        dimensionScores.TF >= 2.5 ? 'T' : 'F',
        dimensionScores.JP >= 2.5 ? 'J' : 'P',
      ].join('');

      const existingResults = await app.db.select().from(schema.mbti_results)
        .where(eq(schema.mbti_results.user_id, user_id))
        .limit(1);
      const existing = existingResults.length > 0 ? existingResults[0] : null;

      if (existing) {
        await app.db.update(schema.mbti_results)
          .set({
            answers,
            mbti_type: mbtiType,
            dimension_scores: dimensionScores,
          })
          .where(eq(schema.mbti_results.id, existing.id))
          .returning();

        // Re-fetch to ensure all fields are returned
        const updatedResults = await app.db.select().from(schema.mbti_results)
          .where(eq(schema.mbti_results.id, existing.id))
          .limit(1);
        const updated = updatedResults[0];

        app.logger.info({ resultId: updated.id, mbtiType }, 'MBTI result updated');
        return { mbti_result: updated };
      }

      const resultId = randomUUID();
      const [newResult] = await app.db.insert(schema.mbti_results).values({
        id: resultId,
        user_id,
        answers,
        mbti_type: mbtiType,
        dimension_scores: dimensionScores,
      }).returning();

      app.logger.info({ resultId: newResult.id, mbtiType }, 'MBTI result created');
      return { mbti_result: newResult };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to submit MBTI');
      throw error;
    }
  });

  fastify.get('/api/mbti/:user_id', {
    schema: {
      description: 'Get existing MBTI result for user',
      tags: ['mbti'],
      params: {
        type: 'object',
        required: ['user_id'],
        properties: {
          user_id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            mbti_result: { type: 'object', nullable: true },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string } }>) => {
    const { user_id } = request.params;
    app.logger.info({ user_id }, 'Fetching MBTI result');
    const results = await app.db.select().from(schema.mbti_results)
      .where(eq(schema.mbti_results.user_id, user_id))
      .limit(1);
    return { mbti_result: results.length > 0 ? results[0] : null };
  });
}
