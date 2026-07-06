import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';
import { calculateBirthChart } from '../utils/birth-chart.js';

export function registerBirthInfoRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/users/birth-info', {
    schema: {
      description: 'Save birth date and location info, calculate astrological signs using astronomical algorithms',
      tags: ['users'],
      body: {
        type: 'object',
        required: ['device_id', 'birth_date'],
        properties: {
          device_id: { type: 'string' },
          birth_date: { type: 'string' },
          birth_time: { type: 'string' },
          birth_location: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            user: { type: 'object' },
            birth_chart: { type: 'object' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{
    Body: {
      device_id: string;
      birth_date: string;
      birth_time?: string;
      birth_location?: string;
    };
  }>, reply: FastifyReply) => {
    const { device_id, birth_date, birth_time, birth_location } = request.body;
    app.logger.info({ device_id, birth_date }, 'Saving birth info and calculating birth chart');

    try {
      // Get user
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const user = users[0];

      // Calculate birth chart using astronomical algorithms
      const chartData = await calculateBirthChart({
        birthDate: birth_date,
        birthTime: birth_time,
        birthLocation: birth_location,
      });

      app.logger.info({
        user_id: user.id,
        sun_sign: chartData.sun_sign,
        moon_sign: chartData.moon_sign,
        rising_sign: chartData.rising_sign,
        venus_sign: chartData.venus_sign,
      }, 'Birth chart calculated');

      // Update user
      await app.db.update(schema.users)
        .set({
          birth_date,
          birth_time: birth_time || null,
          birth_location: birth_location || null,
          sun_sign: chartData.sun_sign,
          moon_sign: chartData.moon_sign,
          rising_sign: chartData.rising_sign,
          venus_sign: chartData.venus_sign,
        })
        .where(eq(schema.users.id, user.id))
        .returning();

      // Re-fetch user
      const updatedUsers = await app.db.select().from(schema.users)
        .where(eq(schema.users.id, user.id))
        .limit(1);
      const updatedUser = updatedUsers[0];

      // Create birth profile
      const birthProfileId = randomUUID();
      await app.db.insert(schema.birth_profiles).values({
        id: birthProfileId,
        user_id: user.id,
        birth_date,
        birth_time: birth_time || null,
        birth_city: birth_location || null,
        birth_country: null,
        latitude: chartData.latitude.toString(),
        longitude: chartData.longitude.toString(),
        sun_sign: chartData.sun_sign,
        moon_sign: chartData.moon_sign,
        rising_sign: chartData.rising_sign,
        mercury_sign: null,
        venus_sign: chartData.venus_sign,
        mars_sign: null,
        jupiter_sign: null,
        saturn_sign: null,
        chart_data: chartData,
      }).execute();

      app.logger.info({ userId: user.id, birthProfileId }, 'Birth info and profile saved');

      return {
        user: updatedUser,
        birth_chart: {
          sun_sign: chartData.sun_sign,
          moon_sign: chartData.moon_sign,
          rising_sign: chartData.rising_sign,
          venus_sign: chartData.venus_sign,
          chart_summary: chartData.chart_summary,
          approximate_rising: chartData.approximate_rising,
          latitude: chartData.latitude,
          longitude: chartData.longitude,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to save birth info');
      throw error;
    }
  });
}
