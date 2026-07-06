import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

async function callOpenRouterAI(prompt: string): Promise<any> {
  try {
    if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY.trim() === '') {
      // Return mock data for testing
      return {
        animal_type: 'Wolf',
        animal_emoji: '🐺',
        symbolism: 'The wolf represents loyalty, intelligence, and strong intuition. In many cultures, wolves symbolize guidance and protection. They are known for their strong family bonds and community-oriented nature, embodying the spirit of teamwork and pack mentality.',
        personal_connection: 'Your unique combination of personality traits aligns with the wolf\'s characteristics. Like the wolf, you possess both strength and sensitivity, balancing individual needs with community consciousness. You are intuitive and able to navigate complex social dynamics with grace.',
        image_prompt: 'A cute baby wolf with soft fur, glowing ethereal colors, mystical aura, in a magical enchanted forest with soft green glow and sparkles around it',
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
        animal_type: 'Wolf',
        animal_emoji: '🐺',
        symbolism: 'The wolf represents loyalty, intelligence, and strong intuition.',
        personal_connection: 'Your unique combination of personality traits aligns with the wolf\'s characteristics.',
        image_prompt: 'A cute baby wolf in a magical enchanted forest',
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
      animal_type: 'Wolf',
      animal_emoji: '🐺',
      symbolism: 'The wolf represents loyalty, intelligence, and strong intuition.',
      personal_connection: 'Your unique combination of personality traits aligns with the wolf\'s characteristics.',
      image_prompt: 'A cute baby wolf in a magical enchanted forest',
    };
  }
}

export function registerSpiritAnimalRoutes(app: App, fastify: FastifyInstance) {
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
      // Get user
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

      // Call AI to assign spirit animal
      const prompt = `You are a mystical spirit animal oracle. Based on astrological birth chart data and MBTI personality type, assign the perfect spirit animal.

User's astrological profile:
- Sun sign: ${user.sun_sign}
- Moon sign: ${user.moon_sign}
- Rising sign: ${user.rising_sign}
- Venus sign: ${user.venus_sign}
- MBTI type: ${user.mbti_type}

Choose ONE animal from this list: Wolf, Fox, Owl, Eagle, Deer, Bear, Dolphin, Butterfly, Snow Leopard, Hummingbird, Raven, Sea Turtle, Phoenix, Dragon, Unicorn, Panther, Otter, Hawk, Elephant, Peacock.

Return ONLY valid JSON with no markdown, no code blocks, just raw JSON:
{
  "animal_type": "The animal name",
  "animal_emoji": "Single emoji for the animal",
  "symbolism": "2-3 paragraphs about the animal's spiritual meaning, mythology, and symbolism across cultures",
  "personal_connection": "Explain how this spirit animal reflects the user's Sun sign in ${user.sun_sign}, Moon sign in ${user.moon_sign}, Rising sign in ${user.rising_sign}, Venus sign in ${user.venus_sign}, and MBTI type ${user.mbti_type}. Be specific about how each of these five factors connects to the spirit animal's traits and symbolism.",
  "image_prompt": "A detailed Stable Diffusion style prompt for a cute baby version of this spirit animal in a mystical/ethereal style with soft glowing colors and magical forest background"
}`;

      const animalData = await callOpenRouterAI(prompt);

      // Check if spirit animal already exists
      const existingAnimals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user.id))
        .limit(1);

      let spirit_animal;

      if (existingAnimals.length > 0) {
        // Update existing
        const existing = existingAnimals[0];
        await app.db.update(schema.spirit_animals)
          .set({
            animal_name: animalData.animal_type,
            animal_emoji: animalData.animal_emoji,
            symbolism: animalData.symbolism,
            personal_connection: animalData.personal_connection,
            image_prompt: animalData.image_prompt,
            mbti_type: user.mbti_type,
            sun_sign: user.sun_sign,
            moon_sign: user.moon_sign,
            rising_sign: user.rising_sign,
            venus_sign: user.venus_sign,
          })
          .where(eq(schema.spirit_animals.id, existing.id))
          .returning();

        const updated = await app.db.select().from(schema.spirit_animals)
          .where(eq(schema.spirit_animals.id, existing.id))
          .limit(1);
        spirit_animal = updated[0];
      } else {
        // Create new
        const id = randomUUID();
        const now = new Date().toISOString();
        await app.db.insert(schema.spirit_animals).values({
          id,
          user_id: user.id,
          animal_name: animalData.animal_type,
          animal_emoji: animalData.animal_emoji,
          symbolism: animalData.symbolism,
          personal_connection: animalData.personal_connection,
          image_prompt: animalData.image_prompt,
          mbti_type: user.mbti_type,
          sun_sign: user.sun_sign,
          moon_sign: user.moon_sign,
          rising_sign: user.rising_sign,
          venus_sign: user.venus_sign,
          growth_stage: '0.0',
          hunger: '100.0',
          hydration: '100.0',
          happiness: '100.0',
          last_decay_at: now,
        }).returning();

        const created = await app.db.select().from(schema.spirit_animals)
          .where(eq(schema.spirit_animals.id, id))
          .limit(1);
        spirit_animal = created[0];
      }

      app.logger.info({ userId: user.id, animal: spirit_animal.animal_name }, 'Spirit animal assigned');

      return {
        spirit_animal: {
          ...spirit_animal,
          animal_type: spirit_animal.animal_name,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to assign spirit animal');
      throw error;
    }
  });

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
            spirit_animal: { type: 'object' },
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
        return reply.status(404).send({ error: 'User not found' });
      }

      const animals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, users[0].id))
        .limit(1);

      if (animals.length === 0) {
        return reply.status(404).send({ error: 'Spirit animal not found' });
      }

      const animal = animals[0];
      return {
        spirit_animal: {
          ...animal,
          animal_type: animal.animal_name,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, device_id }, 'Failed to fetch spirit animal');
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
        .returning();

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
        .returning();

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
        .returning();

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
        .returning();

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
