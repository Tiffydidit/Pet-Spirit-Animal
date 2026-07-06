import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

const spiritAnimalSchema = z.object({
  animal_name: z.string(),
  animal_emoji: z.string(),
  symbolism: z.string(),
  personal_connection: z.string(),
  image_prompt: z.string(),
});

type SpiritAnimal = z.infer<typeof spiritAnimalSchema>;

export function registerSpiritAnimalRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/spirit-animal', {
    schema: {
      description: 'Get user\'s spirit animal',
      tags: ['spirit-animal'],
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
            spirit_animal: {
              type: 'object',
              nullable: true,
              properties: {
                id: { type: 'string' },
                user_id: { type: 'string' },
                animal_name: { type: 'string' },
                animal_emoji: { type: 'string' },
                symbolism: { type: 'string' },
                personal_connection: { type: 'string' },
                growth_stage: { type: 'number' },
                hunger: { type: 'number' },
                hydration: { type: 'number' },
                happiness: { type: 'number' },
                last_fed_at: { type: 'string', nullable: true },
                last_hydrated_at: { type: 'string', nullable: true },
                last_played_at: { type: 'string', nullable: true },
                mbti_type: { type: 'string', nullable: true },
                sun_sign: { type: 'string', nullable: true },
                moon_sign: { type: 'string', nullable: true },
                rising_sign: { type: 'string', nullable: true },
                venus_sign: { type: 'string', nullable: true },
                baby_image_url: { type: 'string', nullable: true },
                adult_image_url: { type: 'string', nullable: true },
                image_prompt: { type: 'string', nullable: true },
                created_at: { type: 'string' },
              },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Querystring: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.query;
    app.logger.info({ device_id }, 'Fetching spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        app.logger.info({ device_id }, 'User not found');
        return { spirit_animal: null };
      }

      const user = users[0];

      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user.id))
        .limit(1);

      if (animals.length === 0) {
        app.logger.info({ user_id: user.id }, 'No spirit animal found');
        return { spirit_animal: null };
      }

      const animal = animals[0];

      // Check if animal_name is empty or null — if so, delete the row
      if (!animal.animal_name || animal.animal_name.trim() === '') {
        app.logger.info({ animal_id: animal.id }, 'Spirit animal has empty name, deleting');
        await app.db.delete(schema.spirit_animals)
          .where(eq(schema.spirit_animals.id, animal.id))
          .execute();
        return { spirit_animal: null };
      }

      app.logger.info({ animal_id: animal.id, animal_name: animal.animal_name }, 'Spirit animal fetched');
      return {
        spirit_animal: {
          id: animal.id,
          user_id: animal.user_id,
          animal_name: animal.animal_name,
          animal_emoji: animal.animal_emoji,
          symbolism: animal.symbolism,
          personal_connection: animal.personal_connection,
          growth_stage: parseFloat(animal.growth_stage as string),
          hunger: parseFloat(animal.hunger as string),
          hydration: parseFloat(animal.hydration as string),
          happiness: parseFloat(animal.happiness as string),
          last_fed_at: animal.last_fed_at,
          last_hydrated_at: animal.last_hydrated_at,
          last_played_at: animal.last_played_at,
          mbti_type: animal.mbti_type,
          sun_sign: animal.sun_sign,
          moon_sign: animal.moon_sign,
          rising_sign: animal.rising_sign,
          venus_sign: animal.venus_sign,
          baby_image_url: animal.baby_image_url,
          adult_image_url: animal.adult_image_url,
          image_prompt: animal.image_prompt,
          created_at: animal.created_at,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to fetch spirit animal');
      throw error;
    }
  });

  fastify.post('/api/spirit-animal/assign', {
    schema: {
      description: 'Assign a spirit animal based on birth chart and MBTI',
      tags: ['spirit-animal'],
      body: {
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
            spirit_animal: { type: 'object' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.body;
    app.logger.info({ device_id }, 'Assigning spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const user = users[0];

      if (!user.mbti_type || !user.sun_sign) {
        return reply.status(400).send({ error: 'User must complete MBTI and birth info first' });
      }

      app.logger.info({ user_id: user.id, mbti_type: user.mbti_type }, 'Calling AI to assign spirit animal');

      const prompt = `Based on this person's profile: MBTI type: ${user.mbti_type}, Sun sign: ${user.sun_sign}, Moon sign: ${user.moon_sign || 'unknown'}, Rising sign: ${user.rising_sign || 'unknown'}, Venus sign: ${user.venus_sign || 'unknown'} — assign them a spirit animal. Return a JSON object with: animal_name (the animal's name), animal_emoji (a single emoji for the animal), symbolism (2-3 sentences about what this animal symbolizes spiritually), personal_connection (2-3 sentences about why this specific animal matches this person's unique astrological and personality profile), image_prompt (a detailed image generation prompt for a magical, ethereal illustration of this spirit animal in a cosmic/mystical style).`;

      let animalData: SpiritAnimal;

      if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY.trim() === '') {
        // Mock data for testing
        animalData = {
          animal_name: 'Wolf',
          animal_emoji: '🐺',
          symbolism: 'The wolf represents loyalty, intelligence, and strong intuition. In many cultures, wolves symbolize guidance and protection.',
          personal_connection: 'Your unique combination of personality traits aligns with the wolf\'s characteristics. Like the wolf, you possess both strength and sensitivity.',
          image_prompt: 'A magical ethereal wolf with cosmic energy, glowing fur in blues and purples, surrounded by stars and mystical light',
        };
      } else {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [{ role: 'user', content: prompt }],
          }),
        });

        if (!response.ok) {
          throw new Error(`OpenRouter API error: ${response.status}`);
        }

        const data = await response.json() as { choices: Array<{ message: { content: string } }> };
        let content = data.choices[0].message.content;

        // Strip markdown code fences
        content = content.replace(/^```json\s*/, '').replace(/```$/, '').trim();

        const parsed = JSON.parse(content);
        animalData = spiritAnimalSchema.parse(parsed);
      }

      app.logger.info({
        user_id: user.id,
        animal_name: animalData.animal_name,
        animal_emoji: animalData.animal_emoji,
      }, 'AI response received');

      // Upsert spirit animal
      const spiritAnimalId = randomUUID();
      const now = new Date().toISOString();

      await app.db.insert(schema.spirit_animals).values({
        id: spiritAnimalId,
        user_id: user.id,
        animal_name: animalData.animal_name,
        animal_emoji: animalData.animal_emoji,
        symbolism: animalData.symbolism,
        personal_connection: animalData.personal_connection,
        image_prompt: animalData.image_prompt,
        mbti_type: user.mbti_type,
        sun_sign: user.sun_sign,
        moon_sign: user.moon_sign || null,
        rising_sign: user.rising_sign || null,
        venus_sign: user.venus_sign || null,
        growth_stage: '1',
        hunger: '100',
        hydration: '100',
        happiness: '100',
        last_decay_at: now,
      }).onConflictDoUpdate({
        target: schema.spirit_animals.user_id,
        set: {
          animal_name: animalData.animal_name,
          animal_emoji: animalData.animal_emoji,
          symbolism: animalData.symbolism,
          personal_connection: animalData.personal_connection,
          image_prompt: animalData.image_prompt,
          mbti_type: user.mbti_type,
          sun_sign: user.sun_sign,
          moon_sign: user.moon_sign || null,
          rising_sign: user.rising_sign || null,
          venus_sign: user.venus_sign || null,
        },
      }).execute();

      // Re-fetch the spirit animal to return full data
      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user.id))
        .limit(1);

      if (animals.length === 0) {
        return reply.status(500).send({ error: 'Failed to retrieve spirit animal after creation' });
      }

      const spiritAnimal = animals[0];

      app.logger.info({ animal_id: spiritAnimal.id, animal_name: spiritAnimal.animal_name }, 'Spirit animal assigned');

      return {
        spirit_animal: {
          ...spiritAnimal,
          animal_type: spiritAnimal.animal_name,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to assign spirit animal');
      throw error;
    }
  });

  fastify.delete('/api/spirit-animal/reset', {
    schema: {
      description: 'Delete user\'s spirit animal',
      tags: ['spirit-animal'],
      body: {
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
            success: { type: 'boolean' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.body;
    app.logger.info({ device_id }, 'Resetting spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const user = users[0];

      await app.db.delete(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user.id))
        .execute();

      app.logger.info({ user_id: user.id }, 'Spirit animal deleted');

      return { success: true };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to reset spirit animal');
      throw error;
    }
  });

  fastify.post('/api/spirit-animal/feed', {
    schema: {
      description: 'Feed the spirit animal',
      tags: ['spirit-animal'],
      body: {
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
            spirit_animal: { type: 'object' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.body;
    app.logger.info({ device_id }, 'Feeding spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, users[0].id))
        .limit(1);

      if (animals.length === 0) {
        return reply.status(404).send({ error: 'Spirit animal not found' });
      }

      const animal = animals[0];
      const now = new Date().toISOString();

      await app.db.update(schema.spirit_animals)
        .set({
          hunger: '100.0',
          last_fed_at: now,
        })
        .where(eq(schema.spirit_animals.id, animal.id))
        .execute();

      const updated = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.id, animal.id))
        .limit(1);

      return {
        spirit_animal: {
          ...updated[0],
          animal_type: updated[0].animal_name,
        },
        message: `${animal.animal_name} is happily eating!`,
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to feed spirit animal');
      throw error;
    }
  });

  fastify.post('/api/spirit-animal/hydrate', {
    schema: {
      description: 'Give water to the spirit animal',
      tags: ['spirit-animal'],
      body: {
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
            spirit_animal: { type: 'object' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.body;
    app.logger.info({ device_id }, 'Hydrating spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, users[0].id))
        .limit(1);

      if (animals.length === 0) {
        return reply.status(404).send({ error: 'Spirit animal not found' });
      }

      const animal = animals[0];
      const now = new Date().toISOString();

      await app.db.update(schema.spirit_animals)
        .set({
          hydration: '100.0',
          last_hydrated_at: now,
        })
        .where(eq(schema.spirit_animals.id, animal.id))
        .execute();

      const updated = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.id, animal.id))
        .limit(1);

      return {
        spirit_animal: {
          ...updated[0],
          animal_type: updated[0].animal_name,
        },
        message: `${animal.animal_name} is drinking happily!`,
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to hydrate spirit animal');
      throw error;
    }
  });

  fastify.post('/api/spirit-animal/play', {
    schema: {
      description: 'Play with the spirit animal',
      tags: ['spirit-animal'],
      body: {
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
            spirit_animal: { type: 'object' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.body;
    app.logger.info({ device_id }, 'Playing with spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, users[0].id))
        .limit(1);

      if (animals.length === 0) {
        return reply.status(404).send({ error: 'Spirit animal not found' });
      }

      const animal = animals[0];
      const now = new Date().toISOString();

      const newHunger = Math.min(100, parseFloat(animal.hunger as string) + 5);
      const newHydration = Math.min(100, parseFloat(animal.hydration as string) + 5);

      await app.db.update(schema.spirit_animals)
        .set({
          happiness: '100.0',
          hunger: newHunger.toString(),
          hydration: newHydration.toString(),
          last_played_at: now,
        })
        .where(eq(schema.spirit_animals.id, animal.id))
        .execute();

      const updated = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.id, animal.id))
        .limit(1);

      return {
        spirit_animal: {
          ...updated[0],
          animal_type: updated[0].animal_name,
        },
        message: `${animal.animal_name} is playing joyfully!`,
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to play with spirit animal');
      throw error;
    }
  });

  fastify.post('/api/spirit-animal/decay', {
    schema: {
      description: 'Apply stat decay to the spirit animal',
      tags: ['spirit-animal'],
      body: {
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
            spirit_animal: { type: 'object' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { device_id: string } }>, reply: FastifyReply) => {
    const { device_id } = request.body;
    app.logger.info({ device_id }, 'Applying decay to spirit animal');

    try {
      const users = await app.db.select().from(schema.users)
        .where(eq(schema.users.device_id, device_id))
        .limit(1);

      if (users.length === 0) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, users[0].id))
        .limit(1);

      if (animals.length === 0) {
        return reply.status(404).send({ error: 'Spirit animal not found' });
      }

      const animal = animals[0];
      const now = new Date();
      const lastDecay = animal.last_decay_at ? new Date(animal.last_decay_at) : now;
      const hoursSinceDecay = (now.getTime() - lastDecay.getTime()) / (1000 * 60 * 60);

      let hunger = Math.max(0, parseFloat(animal.hunger as string) - 10 * hoursSinceDecay);
      let hydration = Math.max(0, parseFloat(animal.hydration as string) - 8 * hoursSinceDecay);
      let happiness = Math.max(0, parseFloat(animal.happiness as string) - 5 * hoursSinceDecay);
      let growth = parseFloat(animal.growth_stage as string) + 0.00298 * hoursSinceDecay;

      if (hunger < 30 && hydration < 30 && happiness < 30) {
        growth = Math.max(0, growth - 2);
      }

      hunger = Math.min(100, hunger);
      hydration = Math.min(100, hydration);
      happiness = Math.min(100, happiness);
      growth = Math.min(100, growth);

      await app.db.update(schema.spirit_animals)
        .set({
          hunger: hunger.toString(),
          hydration: hydration.toString(),
          happiness: happiness.toString(),
          growth_stage: growth.toString(),
          last_decay_at: now.toISOString(),
        })
        .where(eq(schema.spirit_animals.id, animal.id))
        .execute();

      const updated = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.id, animal.id))
        .limit(1);

      return {
        spirit_animal: {
          ...updated[0],
          animal_type: updated[0].animal_name,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to apply decay');
      throw error;
    }
  });
}
