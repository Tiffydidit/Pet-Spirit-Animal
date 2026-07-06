import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import * as authSchema from '../db/schema/auth-schema.js';
import type { App } from '../index.js';

export function registerUsersProfileRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/users/profile', {
    schema: {
      description: 'Get user profile including birth chart, MBTI, and spirit animal',
      tags: ['users'],
      querystring: {
        type: 'object',
        required: ['device_id'],
        properties: {
          device_id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            user: {
              type: 'object',
              properties: {
                name: { type: 'string', nullable: true },
                email: { type: 'string', nullable: true },
                username: { type: 'string', nullable: true },
              },
            },
            birth_chart: {
              type: 'object',
              properties: {
                sun_sign: { type: 'string', nullable: true },
                moon_sign: { type: 'string', nullable: true },
                rising_sign: { type: 'string', nullable: true },
                venus_sign: { type: 'string', nullable: true },
              },
            },
            mbti: {
              type: 'object',
              nullable: true,
              properties: {
                type: { type: 'string' },
                ei_score: { type: 'number' },
                sn_score: { type: 'number' },
                tf_score: { type: 'number' },
                jp_score: { type: 'number' },
              },
            },
            spirit_animal: {
              type: 'object',
              nullable: true,
              properties: {
                animal_name: { type: 'string' },
                animal_emoji: { type: 'string' },
                growth_stage: { type: 'number' },
                symbolism: { type: 'string' },
                personal_connection: { type: 'string' },
              },
            },
          },
        },
        404: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Querystring: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.query;
    app.logger.info({ device_id }, 'Fetching user profile');

    try {
      // Find user by device_id
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        app.logger.info({ device_id }, 'User not found');
        return reply.status(404).send({ error: 'User not found' });
      }

      const user = users[0];
      app.logger.info({ user_id: user.id }, 'Building user profile');

      // Get user auth data if auth_user_id is linked
      let authUser = { name: null, email: null, username: null };
      if (user.auth_user_id) {
        const authUsers = await app.db.select({
          name: authSchema.user.name,
          email: authSchema.user.email,
          username: authSchema.user.username,
        }).from(authSchema.user)
          .where(eq(authSchema.user.id, user.auth_user_id))
          .limit(1);

        if (authUsers.length > 0) {
          authUser = authUsers[0];
        }
      }

      // Get birth chart from users table
      const birth_chart = {
        sun_sign: user.sun_sign || null,
        moon_sign: user.moon_sign || null,
        rising_sign: user.rising_sign || null,
        venus_sign: user.venus_sign || null,
      };

      // Get MBTI from mbti_results table
      let mbti = null;
      const mbtiResults = await app.db.select().from(schema.mbti_results)
        .where(eq(schema.mbti_results.user_id, user.id))
        .orderBy(schema.mbti_results.created_at)
        .limit(1);

      if (mbtiResults.length > 0) {
        const result = mbtiResults[0];
        const scores = result.dimension_scores as any;
        mbti = {
          type: result.mbti_type,
          ei_score: scores?.ei_score || 0,
          sn_score: scores?.sn_score || 0,
          tf_score: scores?.tf_score || 0,
          jp_score: scores?.jp_score || 0,
        };
        app.logger.info({ user_id: user.id, mbti_type: result.mbti_type }, 'MBTI found');
      }

      // Get spirit animal
      let spirit_animal = null;
      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user.id))
        .limit(1);

      if (animals.length > 0) {
        const animal = animals[0];
        spirit_animal = {
          animal_name: animal.animal_name,
          animal_emoji: animal.animal_emoji,
          growth_stage: parseFloat(animal.growth_stage as string),
          symbolism: animal.symbolism,
          personal_connection: animal.personal_connection,
        };
        app.logger.info({ user_id: user.id, animal_name: animal.animal_name }, 'Spirit animal found');
      }

      app.logger.info({ user_id: user.id }, 'Profile fetched successfully');

      return {
        user: authUser,
        birth_chart,
        mbti,
        spirit_animal,
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to fetch user profile');
      throw error;
    }
  });
}
