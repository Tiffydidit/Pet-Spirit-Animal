import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

export function registerUsersInitRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/users/init', {
    schema: {
      description: 'Initialize or retrieve a user by device_id',
      tags: ['users'],
      body: {
        type: 'object',
        required: ['device_id', 'timezone'],
        properties: {
          device_id: { type: 'string' },
          timezone: { type: 'string' },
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
  }, async (request: FastifyRequest<{ Body: { device_id: string; timezone: string } }>, reply: FastifyReply) => {
    const { device_id, timezone } = request.body;
    app.logger.info({ device_id }, 'Initializing user');

    try {
      const existingUsers = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      let user = existingUsers.length > 0 ? existingUsers[0] : null;

      if (!user) {
        const userId = randomUUID();
        const [newUser] = await app.db.insert(schema.users).values({
          id: userId,
          device_id,
          timezone,
        }).returning();
        user = newUser;
        app.logger.info({ userId }, 'New user created');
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
      app.logger.error({ err: error, device_id }, 'Failed to initialize user');
      throw error;
    }
  });
}
