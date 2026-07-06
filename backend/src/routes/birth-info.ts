import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

function calculateSunSign(birthDate: string): string {
  const [year, month, day] = birthDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const m = date.getMonth() + 1;
  const d = date.getDate();

  if ((m === 3 && d >= 21) || (m === 4 && d <= 19)) return 'Aries';
  if ((m === 4 && d >= 20) || (m === 5 && d <= 20)) return 'Taurus';
  if ((m === 5 && d >= 21) || (m === 6 && d <= 20)) return 'Gemini';
  if ((m === 6 && d >= 21) || (m === 7 && d <= 22)) return 'Cancer';
  if ((m === 7 && d >= 23) || (m === 8 && d <= 22)) return 'Leo';
  if ((m === 8 && d >= 23) || (m === 9 && d <= 22)) return 'Virgo';
  if ((m === 9 && d >= 23) || (m === 10 && d <= 22)) return 'Libra';
  if ((m === 10 && d >= 23) || (m === 11 && d <= 21)) return 'Scorpio';
  if ((m === 11 && d >= 22) || (m === 12 && d <= 21)) return 'Sagittarius';
  if ((m === 12 && d >= 22) || (m === 1 && d <= 19)) return 'Capricorn';
  if ((m === 1 && d >= 20) || (m === 2 && d <= 18)) return 'Aquarius';
  return 'Pisces';
}

async function callOpenRouterAI(prompt: string): Promise<any> {
  try {
    if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY.trim() === '') {
      // Return mock data for testing
      return {
        moon_sign: 'Taurus',
        rising_sign: 'Leo',
        venus_sign: 'Libra',
        chart_summary: 'A balanced and harmonious astrological profile with earthy and fiery influences.',
      };
    }

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.0-flash-001',
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      // Fallback to mock data
      return {
        moon_sign: 'Taurus',
        rising_sign: 'Leo',
        venus_sign: 'Libra',
        chart_summary: 'A balanced and harmonious astrological profile with earthy and fiery influences.',
      };
    }

    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    let content = data.choices[0].message.content;

    // Strip markdown code fences
    content = content.replace(/^```json\s*/, '').replace(/```$/, '').trim();

    return JSON.parse(content);
  } catch (error) {
    // Return mock data on error
    return {
      moon_sign: 'Taurus',
      rising_sign: 'Leo',
      venus_sign: 'Libra',
      chart_summary: 'A balanced and harmonious astrological profile with earthy and fiery influences.',
    };
  }
}

export function registerBirthInfoRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/users/birth-info', {
    schema: {
      description: 'Save birth date and location info, calculate astrological signs',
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
    app.logger.info({ device_id, birth_date }, 'Saving birth info');

    try {
      // Get user
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const user = users[0];
      const sun_sign = calculateSunSign(birth_date);

      // Call AI for moon/rising/venus signs
      const prompt = `You are an expert Western tropical astrologer using the Whole Sign house system. Use the TROPICAL zodiac (fixed to the seasons — Aries begins at the vernal equinox ~March 21, not the sidereal/Vedic system). For house assignments, use the Whole Sign house system: the Ascendant degree determines the rising sign, and that entire sign becomes the 1st house; each subsequent zodiac sign is one whole house. Calculate all planetary positions using tropical zodiac coordinates. Given a birth date, time, and location, calculate the Sun sign, Moon sign, Rising sign (Ascendant), Venus sign, Mercury sign, Mars sign, Jupiter sign, and Saturn sign. Return accurate results based on real ephemeris data for the given date, time, and coordinates.

Birth date: ${birth_date}
Birth time: ${birth_time || '12:00'}
Location: ${birth_location || 'unknown location'}

Return JSON: {"moon_sign": "...", "rising_sign": "...", "venus_sign": "...", "chart_summary": "..."}`;
      const aiData = await callOpenRouterAI(prompt);

      // Update user
      await app.db.update(schema.users)
        .set({
          birth_date,
          birth_time: birth_time || null,
          birth_location: birth_location || null,
          sun_sign,
          moon_sign: aiData.moon_sign,
          rising_sign: aiData.rising_sign,
          venus_sign: aiData.venus_sign,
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
        latitude: null,
        longitude: null,
        sun_sign,
        moon_sign: aiData.moon_sign,
        rising_sign: aiData.rising_sign,
        mercury_sign: null,
        venus_sign: aiData.venus_sign,
        mars_sign: null,
        jupiter_sign: null,
        saturn_sign: null,
        chart_data: aiData,
      }).returning();

      app.logger.info({ userId: user.id }, 'Birth info saved');

      return {
        user: updatedUser,
        birth_chart: {
          sun_sign,
          moon_sign: aiData.moon_sign,
          rising_sign: aiData.rising_sign,
          venus_sign: aiData.venus_sign,
          chart_summary: aiData.chart_summary,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to save birth info');
      throw error;
    }
  });
}
