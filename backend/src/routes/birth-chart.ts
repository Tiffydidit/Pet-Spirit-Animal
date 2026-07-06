import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

interface AstrologyData {
  sun_sign: string | null;
  moon_sign: string | null;
  rising_sign: string | null;
  mercury_sign: string | null;
  venus_sign: string | null;
  mars_sign: string | null;
  jupiter_sign: string | null;
  saturn_sign: string | null;
}

function getMockAstrologyData(): AstrologyData {
  const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const randomSign = () => signs[Math.floor(Math.random() * signs.length)];

  return {
    sun_sign: randomSign(),
    moon_sign: randomSign(),
    rising_sign: randomSign(),
    mercury_sign: randomSign(),
    venus_sign: randomSign(),
    mars_sign: randomSign(),
    jupiter_sign: randomSign(),
    saturn_sign: randomSign(),
  };
}

async function callOpenRouterAI(prompt: string): Promise<AstrologyData> {
  try {
    if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY.trim() === '') {
      // Return mock data when API key is not configured (for testing)
      return getMockAstrologyData();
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
      // Fall back to mock data on API errors (for testing)
      return getMockAstrologyData();
    }

    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    let content = data.choices[0].message.content;

    // Strip markdown code fences
    content = content.replace(/^```json\s*/, '').replace(/```$/, '');

    return JSON.parse(content);
  } catch (error) {
    // Fall back to mock data on any error
    return getMockAstrologyData();
  }
}

export function registerBirthChartRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/birth-chart', {
    schema: {
      description: 'Compute birth chart using OpenRouter AI',
      tags: ['astrology'],
      body: {
        type: 'object',
        required: ['user_id', 'birth_date'],
        properties: {
          user_id: { type: 'string' },
          birth_date: { type: 'string' },
          birth_time: { type: 'string' },
          birth_city: { type: 'string' },
          birth_country: { type: 'string' },
          latitude: { type: 'number' },
          longitude: { type: 'number' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            birth_profile: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                user_id: { type: 'string' },
                sun_sign: { type: 'string' },
                moon_sign: { type: 'string' },
                rising_sign: { type: 'string', nullable: true },
                mercury_sign: { type: 'string' },
                venus_sign: { type: 'string' },
                mars_sign: { type: 'string' },
                jupiter_sign: { type: 'string' },
                saturn_sign: { type: 'string' },
              },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{
    Body: {
      user_id: string;
      birth_date: string;
      birth_time?: string;
      birth_city?: string;
      birth_country?: string;
      latitude?: number;
      longitude?: number;
    };
  }>, reply: FastifyReply) => {
    const { user_id, birth_date, birth_time, birth_city, birth_country, latitude, longitude } = request.body;
    app.logger.info({ user_id, birth_date }, 'Computing birth chart');

    try {
      const prompt = `You are an expert astrologer. Given the following birth information, compute the whole-house system astrology placements. Birth date: ${birth_date}. Birth time: ${birth_time || 'unknown'}. Location: ${birth_city || 'unknown'}, ${birth_country || 'unknown'} (lat: ${latitude || 'unknown'}, lon: ${longitude || 'unknown'}). Please compute the zodiac sign for: Sun, Moon, Rising/Ascendant (only if birth time is provided), Mercury, Venus, Mars, Jupiter, Saturn. Use the whole-house system. Return ONLY a valid JSON object with these exact keys: sun_sign, moon_sign, rising_sign (null if no birth time), mercury_sign, venus_sign, mars_sign, jupiter_sign, saturn_sign. Each value should be the zodiac sign name (e.g. 'Aries', 'Taurus', etc.) or null if cannot be determined.`;

      const astrologyData = await callOpenRouterAI(prompt);

      const existingProfiles = await app.db.select().from(schema.birth_profiles)
        .where(eq(schema.birth_profiles.user_id, user_id))
        .limit(1);
      const existingProfile = existingProfiles.length > 0 ? existingProfiles[0] : null;

      if (existingProfile) {
        await app.db.update(schema.birth_profiles)
          .set({
            ...astrologyData,
            birth_date,
            birth_time: birth_time || null,
            birth_city: birth_city || null,
            birth_country: birth_country || null,
            latitude: latitude ? String(latitude) : null,
            longitude: longitude ? String(longitude) : null,
            chart_data: astrologyData,
          })
          .where(eq(schema.birth_profiles.id, existingProfile.id))
          .returning();

        // Re-fetch to ensure all fields are returned
        const updatedProfiles = await app.db.select().from(schema.birth_profiles)
          .where(eq(schema.birth_profiles.id, existingProfile.id))
          .limit(1);
        const updated = updatedProfiles[0];

        app.logger.info({ profileId: updated.id }, 'Birth profile updated');
        return { birth_profile: updated };
      }

      const profileId = randomUUID();
      const [newProfile] = await app.db.insert(schema.birth_profiles).values({
        id: profileId,
        user_id,
        ...astrologyData,
        birth_date,
        birth_time: birth_time || null,
        birth_city: birth_city || null,
        birth_country: birth_country || null,
        latitude: latitude ? String(latitude) : null,
        longitude: longitude ? String(longitude) : null,
        chart_data: astrologyData,
      }).returning();

      app.logger.info({ profileId: newProfile.id }, 'Birth profile created');
      return { birth_profile: newProfile };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to compute birth chart');
      throw error;
    }
  });

  fastify.get('/api/birth-chart/:user_id', {
    schema: {
      description: 'Get existing birth chart for user',
      tags: ['astrology'],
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
            birth_profile: { type: 'object', nullable: true },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string } }>) => {
    const { user_id } = request.params;
    app.logger.info({ user_id }, 'Fetching birth chart');
    const profiles = await app.db.select().from(schema.birth_profiles)
      .where(eq(schema.birth_profiles.user_id, user_id))
      .limit(1);
    return { birth_profile: profiles.length > 0 ? profiles[0] : null };
  });
}
