import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, sql } from 'drizzle-orm';
import * as schema from '../db/schema/auth-schema.js';
import type { App } from '../index.js';

export function registerAuthUtilsRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/auth-utils/email-by-username', {
    schema: {
      description: 'Look up email address by username (public endpoint)',
      tags: ['auth-utils'],
      querystring: {
        type: 'object',
        required: ['username'],
        properties: {
          username: { type: 'string', description: 'Username to look up' },
        },
      },
      response: {
        200: {
          description: 'Username found',
          type: 'object',
          properties: {
            email: { type: 'string' },
          },
        },
        400: {
          description: 'Missing or invalid username query param',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        404: {
          description: 'Username not found',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Querystring: { username?: string } }>, reply: FastifyReply) => {
    const { username: usernameParam } = request.query;

    app.logger.info({ username: usernameParam }, 'Looking up email by username');

    // Validate username param is provided
    if (!usernameParam || usernameParam.trim() === '') {
      app.logger.warn('Username query param is missing');
      return reply.status(400).send({ error: 'username query param is required' });
    }

    try {
      // Query user table WHERE LOWER(username) = LOWER(:username)
      const trimmedUsername = usernameParam.trim();
      const users = await app.db.select({ email: schema.user.email })
        .from(schema.user)
        .where(sql`LOWER(${schema.user.username}) = LOWER(${trimmedUsername})`)
        .limit(1);

      if (users.length === 0) {
        app.logger.info({ username: usernameParam }, 'Username not found');
        return reply.status(404).send({ error: 'Username not found' });
      }

      app.logger.info({ username: usernameParam }, 'Email lookup successful');
      return { email: users[0].email };
    } catch (error) {
      app.logger.error({ err: error, username: usernameParam }, 'Failed to lookup email by username');
      throw error;
    }
  });
}
