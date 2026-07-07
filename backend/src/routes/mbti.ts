import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

const MBTI_QUESTIONS = [
  { id: 1, text: 'At a party, you tend to...', option_a: 'Talk to many different people', option_b: 'Stick with a few close friends', dimension: 'E/I' },
  { id: 2, text: 'After a long week, you recharge by...', option_a: 'Going out with friends', option_b: 'Spending time alone', dimension: 'E/I' },
  { id: 3, text: 'In group projects, you prefer to...', option_a: 'Lead discussions and coordinate', option_b: 'Work independently on your part', dimension: 'E/I' },
  { id: 4, text: 'You feel most energized when...', option_a: 'Surrounded by people and activity', option_b: 'In a quiet, peaceful environment', dimension: 'E/I' },
  { id: 5, text: 'When you have free time, you...', option_a: 'Seek out social activities', option_b: 'Enjoy solitary hobbies', dimension: 'E/I' },
  { id: 6, text: 'You trust more...', option_a: 'Concrete facts and details', option_b: 'Gut feelings and patterns', dimension: 'S/N' },
  { id: 7, text: 'When learning something new, you prefer...', option_a: 'Step-by-step instructions', option_b: 'Understanding the big picture first', dimension: 'S/N' },
  { id: 8, text: 'You are more drawn to...', option_a: 'What is real and practical', option_b: 'What is possible and imaginative', dimension: 'S/N' },
  { id: 9, text: 'When solving problems, you...', option_a: 'Use proven methods', option_b: 'Look for creative new approaches', dimension: 'S/N' },
  { id: 10, text: 'You pay more attention to...', option_a: 'Present realities', option_b: 'Future possibilities', dimension: 'S/N' },
  { id: 11, text: 'When making decisions, you rely more on...', option_a: 'Logic and objective analysis', option_b: 'Personal values and how others feel', dimension: 'T/F' },
  { id: 12, text: 'You find it more important to be...', option_a: 'Truthful, even if it hurts', option_b: 'Tactful and considerate of feelings', dimension: 'T/F' },
  { id: 13, text: 'In conflicts, you tend to...', option_a: 'Focus on finding the logical solution', option_b: 'Focus on maintaining harmony', dimension: 'T/F' },
  { id: 14, text: 'You are more convinced by...', option_a: 'A well-reasoned argument', option_b: 'A heartfelt appeal', dimension: 'T/F' },
  { id: 15, text: 'When someone shares a problem, you first...', option_a: 'Offer practical solutions', option_b: 'Offer emotional support', dimension: 'T/F' },
  { id: 16, text: 'You prefer your life to be...', option_a: 'Planned and organized', option_b: 'Spontaneous and flexible', dimension: 'J/P' },
  { id: 17, text: 'When working on a project, you...', option_a: 'Create a detailed plan and stick to it', option_b: 'Adapt as you go', dimension: 'J/P' },
  { id: 18, text: 'You feel more comfortable when...', option_a: 'Decisions are made and settled', option_b: 'Options are kept open', dimension: 'J/P' },
  { id: 19, text: 'Your workspace is usually...', option_a: 'Neat and organized', option_b: 'Creative and a bit cluttered', dimension: 'J/P' },
  { id: 20, text: 'Deadlines make you feel...', option_a: 'Motivated to plan ahead', option_b: 'Pressured but you work well under them', dimension: 'J/P' },
  { id: 21, text: 'When meeting new people, you...', option_a: 'Introduce yourself confidently', option_b: 'Wait for others to approach you', dimension: 'E/I' },
  { id: 22, text: 'You prefer conversations that are...', option_a: 'Grounded in real experiences', option_b: 'Exploring abstract ideas and theories', dimension: 'S/N' },
  { id: 23, text: 'You are more naturally...', option_a: 'Skeptical and questioning', option_b: 'Trusting and accepting', dimension: 'T/F' },
  { id: 24, text: 'When a plan changes unexpectedly, you...', option_a: 'Feel frustrated and need to re-plan', option_b: 'Adapt easily and go with the flow', dimension: 'J/P' },
  { id: 25, text: 'You find it easier to...', option_a: 'Follow a set routine', option_b: 'Improvise as situations arise', dimension: 'J/P' },
  { id: 26, text: 'You are more interested in...', option_a: 'How things work in practice', option_b: 'Why things work the way they do', dimension: 'S/N' },
  { id: 27, text: 'When giving feedback, you tend to be...', option_a: 'Direct and honest, even if blunt', option_b: 'Gentle and encouraging', dimension: 'T/F' },
];

const MBTI_DESCRIPTIONS: Record<string, string> = {
  'ISTJ': 'The Logistician - Practical, fact-oriented, reliable, and organized. Dedicated to duty and responsibility.',
  'ISFJ': 'The Defender - Loyal, protective, and dedicated to serving others. Warm and considerate.',
  'INFJ': 'The Advocate - Insightful, compassionate, and driven by their ideals. Rare and inspiring.',
  'INTJ': 'The Architect - Innovative, strategic, and independent. Visionary problem-solver.',
  'ISTP': 'The Virtuoso - Logical, practical, and analytical. Master of tools and techniques.',
  'ISFP': 'The Adventurer - Artistic, sensitive, and spontaneous. Lives in the present moment.',
  'INFP': 'The Mediator - Idealistic, thoughtful, and artistic. Guided by personal values.',
  'INTP': 'The Logician - Analytical, original, and curious. Loves intellectual exploration.',
  'ESTP': 'The Entrepreneur - Bold, pragmatic, and energetic. Thrives in dynamic environments.',
  'ESFP': 'The Entertainer - Outgoing, spontaneous, and fun-loving. Life of the party.',
  'ENFP': 'The Campaigner - Enthusiastic, creative, and spontaneous. Natural motivators.',
  'ENTP': 'The Debater - Clever, curious, and argumentative. Loves to challenge ideas.',
  'ESTJ': 'The Executive - Organized, efficient, and direct. Natural leaders.',
  'ESFJ': 'The Consul - Warmhearted, conscientious, and social. Natural caretakers.',
  'ENFJ': 'The Protagonist - Charismatic, inspiring, and focused on others. Natural leaders.',
  'ENTJ': 'The Commander - Strategic, ambitious, and authoritative. Born leaders.',
};

export function registerMBTIRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/mbti/questions', {
    schema: {
      description: 'Get all MBTI assessment questions',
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
      description: 'Submit MBTI answers and calculate type',
      tags: ['mbti'],
      body: {
        type: 'object',
        required: ['device_id', 'answers'],
        properties: {
          device_id: { type: 'string' },
          answers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question_id: { type: 'number' },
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
            mbti_type: { type: 'string' },
            description: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{
    Body: {
      device_id: string;
      answers: Array<{ question_id: number; answer: 'A' | 'B' }>;
    };
  }>, reply: FastifyReply) => {
    const { device_id, answers } = request.body;
    app.logger.info({ device_id }, 'Submitting MBTI answers');

    try {
      // Get user
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const user = users[0];

      // Calculate MBTI type
      const dimensions = { 'E/I': { A: 0, B: 0 }, 'S/N': { A: 0, B: 0 }, 'T/F': { A: 0, B: 0 }, 'J/P': { A: 0, B: 0 } };

      for (const answer of answers) {
        const q = MBTI_QUESTIONS.find(q => q.id === answer.question_id);
        if (q) {
          if (answer.answer === 'A') dimensions[q.dimension as keyof typeof dimensions].A++;
          else dimensions[q.dimension as keyof typeof dimensions].B++;
        }
      }

      const mbti_type = [
        dimensions['E/I'].A >= dimensions['E/I'].B ? 'E' : 'I',
        dimensions['S/N'].A >= dimensions['S/N'].B ? 'S' : 'N',
        dimensions['T/F'].A >= dimensions['T/F'].B ? 'T' : 'F',
        dimensions['J/P'].A >= dimensions['J/P'].B ? 'J' : 'P',
      ].join('');

      // Update user
      await app.db.update(schema.users)
        .set({ mbti_type })
        .where(eq(schema.users.id, user.id))
        .returning();

      // Save answers
      const resultId = randomUUID();
      await app.db.insert(schema.mbti_results).values({
        id: resultId,
        user_id: user.id,
        answers: answers as any,
        mbti_type,
        dimension_scores: dimensions,
      }).returning();

      // Save individual answers
      for (const answer of answers) {
        await app.db.insert(schema.mbti_answers).values({
          id: randomUUID(),
          user_id: user.id,
          question_id: String(answer.question_id),
          answer: answer.answer,
        }).returning();
      }

      app.logger.info({ userId: user.id, mbti_type }, 'MBTI type calculated');

      return {
        mbti_type,
        description: MBTI_DESCRIPTIONS[mbti_type] || 'A unique personality type.',
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to submit MBTI');
      throw error;
    }
  });
}
