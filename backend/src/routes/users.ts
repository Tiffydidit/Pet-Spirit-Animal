import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

export function registerUsersRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/users/register', {
    schema: {
      description: 'Register or retrieve a user by device_id',
      tags: ['users'],
      body: {
        type: 'object',
        required: ['device_id'],
        properties: {
          device_id: { type: 'string' },
          timezone: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            user: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                device_id: { type: 'string' },
                timezone: { type: 'string', nullable: true },
                created_at: { type: 'string', format: 'date-time' },
              },
            },
            is_new: { type: 'boolean' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string; timezone?: string } }>, reply: FastifyReply) => {
    app.logger.info({ device_id: request.body.device_id }, 'Registering user');
    const { device_id, timezone } = request.body;

    try {
      const existingUsers = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);
      const existing = existingUsers.length > 0 ? existingUsers[0] : null;

      if (existing) {
        app.logger.info({ userId: existing.id }, 'User already exists');
        return { user: existing, is_new: false };
      }

      const userId = randomUUID();
      const [newUser] = await app.db.insert(schema.users).values({
        id: userId,
        device_id,
        timezone: timezone || null,
      }).returning();

      app.logger.info({ userId: newUser.id }, 'New user created');
      return { user: newUser, is_new: true };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to register user');
      throw error;
    }
  });
}
