import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

export function registerUsersInitRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/users/init', {
    schema: {
      description: 'Initialize or retrieve a user by device_id or auth_user_id',
      tags: ['users'],
      body: {
        type: 'object',
        required: ['device_id', 'timezone'],
        properties: {
          device_id: { type: 'string' },
          timezone: { type: 'string' },
          auth_user_id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            user: { type: 'object' },
            has_spirit_animal: { type: 'boolean' },
            spirit_animal: { type: 'object', nullable: true },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string; timezone: string; auth_user_id?: string } }>, reply: FastifyReply) => {
    const { device_id, timezone, auth_user_id } = request.body;
    app.logger.info({ device_id, auth_user_id }, 'Initializing user');

    try {
      let user = null;

      // If auth_user_id provided, try to find existing user by auth_user_id first
      if (auth_user_id) {
        const authUsers = await app.db.select().from(schema.users)
          .where(eq(schema.users.auth_user_id, auth_user_id))
          .limit(1);

        if (authUsers.length > 0) {
          user = authUsers[0];
          app.logger.info({ userId: user.id, auth_user_id }, 'User found by auth_user_id');
        }
      }

      // If not found by auth_user_id, try to find by device_id
      if (!user) {
        const deviceUsers = await app.db.select().from(schema.users)
          .where(eq(schema.users.device_id, device_id))
          .limit(1);

        if (deviceUsers.length > 0) {
          user = deviceUsers[0];
          // If auth_user_id provided and user was found by device_id, link them
          if (auth_user_id && !user.auth_user_id) {
            await app.db.update(schema.users)
              .set({ auth_user_id })
              .where(eq(schema.users.id, user.id))
              .execute();
            user.auth_user_id = auth_user_id;
            app.logger.info({ userId: user.id, auth_user_id }, 'Linked auth_user_id to existing device user');
          }
        }
      }

      // If still not found, create new user
      if (!user) {
        const userId = randomUUID();
        const [newUser] = await app.db.insert(schema.users).values({
          id: userId,
          device_id,
          timezone,
          auth_user_id: auth_user_id || null,
        }).returning();
        user = newUser;
        app.logger.info({ userId, auth_user_id }, 'New user created');
      }

      // Fetch spirit animal
      const spiritAnimals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user.id))
        .limit(1);
      const spirit_animal = spiritAnimals.length > 0 ? spiritAnimals[0] : null;

      return {
        user,
        has_spirit_animal: !!spirit_animal,
        spirit_animal: spirit_animal ? {
          ...spirit_animal,
          animal_type: spirit_animal.animal_name,
        } : null,
      };
    } catch (error) {
      app.logger.error({ err: error, device_id, auth_user_id }, 'Failed to initialize user');
      throw error;
    }
  });
}
