import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

function applyDecay(pet: any): any {
  const now = new Date();
  const lastDecay = new Date(pet.last_care_decay_at);
  const hoursSinceDecay = (now.getTime() - lastDecay.getTime()) / (1000 * 60 * 60);

  return {
    ...pet,
    hunger: Math.max(0, parseFloat(pet.hunger as string) - (hoursSinceDecay * 5)),
    thirst: Math.max(0, parseFloat(pet.thirst as string) - (hoursSinceDecay * 7)),
    happiness: Math.max(0, parseFloat(pet.happiness as string) - (hoursSinceDecay * 3)),
    last_care_decay_at: now,
  };
}

export function registerPetsRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/pet/:user_id', {
    schema: {
      description: 'Get pet state with computed decay applied',
      tags: ['pets'],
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
            pet: { type: 'object', nullable: true },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string } }>) => {
    const { user_id } = request.params;
    app.logger.info({ user_id }, 'Fetching pet');

    try {
      const pets = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.user_id, user_id))
        .limit(1);
      const pet = pets.length > 0 ? pets[0] : null;

      if (!pet) {
        return { pet: null };
      }

      const decayedPet = applyDecay(pet);

      await app.db.update(schema.pets)
        .set({
          hunger: decayedPet.hunger.toString(),
          thirst: decayedPet.thirst.toString(),
          happiness: decayedPet.happiness.toString(),
          last_care_decay_at: decayedPet.last_care_decay_at,
        })
        .where(eq(schema.pets.id, pet.id))
        .returning();

      // Re-fetch to ensure all fields are returned
      const updatedPets = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.id, pet.id))
        .limit(1);
      const updated = updatedPets[0];

      return { pet: updated };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to fetch pet');
      throw error;
    }
  });

  fastify.post('/api/pet/:user_id/care', {
    schema: {
      description: 'Perform a care action',
      tags: ['pets'],
      params: {
        type: 'object',
        required: ['user_id'],
        properties: {
          user_id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['action'],
        properties: {
          action: { type: 'string', enum: ['feed', 'water', 'play'] },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            pet: { type: 'object' },
            event: { type: 'object' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string }; Body: { action: 'feed' | 'water' | 'play' } }>, reply: FastifyReply) => {
    const { user_id } = request.params;
    const { action } = request.body;
    app.logger.info({ user_id, action }, 'Performing pet care action');

    try {
      const petsResult = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.user_id, user_id))
        .limit(1);
      const pet = petsResult.length > 0 ? petsResult[0] : null;

      if (!pet) {
        return reply.status(404).send({ error: 'Pet not found' });
      }

      const decayedPet = applyDecay(pet);

      let updatedStats: any = {
        last_care_decay_at: decayedPet.last_care_decay_at,
      };

      if (action === 'feed') {
        updatedStats.hunger = Math.min(100, parseFloat(decayedPet.hunger as string) + 30).toString();
        updatedStats.last_fed_at = new Date();
      } else if (action === 'water') {
        updatedStats.thirst = Math.min(100, parseFloat(decayedPet.thirst as string) + 35).toString();
        updatedStats.last_watered_at = new Date();
      } else if (action === 'play') {
        updatedStats.happiness = Math.min(100, parseFloat(decayedPet.happiness as string) + 25).toString();
        updatedStats.last_played_at = new Date();
      }

      await app.db.update(schema.pets)
        .set(updatedStats)
        .where(eq(schema.pets.id, pet.id))
        .returning();

      // Re-fetch to ensure all fields are returned
      const updatedPets = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.id, pet.id))
        .limit(1);
      const updatedPet = updatedPets[0];

      const eventId = randomUUID();
      const [careEvent] = await app.db.insert(schema.care_events).values({
        id: eventId,
        pet_id: pet.id,
        event_type: action,
      }).returning();

      app.logger.info({ petId: pet.id, eventId, action }, 'Care event recorded');
      return { pet: updatedPet, event: careEvent };
    } catch (error) {
      app.logger.error({ err: error, user_id, action }, 'Failed to perform care action');
      throw error;
    }
  });

  fastify.post('/api/pet/:user_id/grow', {
    schema: {
      description: 'Apply weekly growth tick',
      tags: ['pets'],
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
            pet: { type: 'object' },
            grew: { type: 'boolean' },
            growth_delta: { type: 'number' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string } }>, reply: FastifyReply) => {
    const { user_id } = request.params;
    app.logger.info({ user_id }, 'Checking pet growth');

    try {
      const petsResult = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.user_id, user_id))
        .limit(1);
      const pet = petsResult.length > 0 ? petsResult[0] : null;

      if (!pet) {
        return reply.status(404).send({ error: 'Pet not found' });
      }

      const decayedPet = applyDecay(pet);

      const now = new Date();
      const lastGrowth = new Date(decayedPet.last_growth_at);
      const secondsSinceGrowth = (now.getTime() - lastGrowth.getTime()) / 1000;
      const WEEK_SECONDS = 604800;

      if (secondsSinceGrowth < WEEK_SECONDS) {
        return { pet: decayedPet, grew: false, growth_delta: 0 };
      }

      const avg = (parseFloat(decayedPet.hunger as string) + parseFloat(decayedPet.thirst as string) + parseFloat(decayedPet.happiness as string)) / 3;
      let growthDelta = 0;

      if (avg >= 60) {
        growthDelta = 5;
      } else if (avg < 40) {
        growthDelta = -3;
      }

      const newGrowthPercent = Math.min(100, Math.max(0, parseFloat(decayedPet.growth_percent as string) + growthDelta));

      await app.db.update(schema.pets)
        .set({
          growth_percent: newGrowthPercent.toString(),
          last_growth_at: now,
          hunger: decayedPet.hunger.toString(),
          thirst: decayedPet.thirst.toString(),
          happiness: decayedPet.happiness.toString(),
          last_care_decay_at: decayedPet.last_care_decay_at,
        })
        .where(eq(schema.pets.id, pet.id))
        .returning();

      // Re-fetch to ensure all fields are returned
      const updatedPets = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.id, pet.id))
        .limit(1);
      const updatedPet = updatedPets[0];

      const grew = growthDelta !== 0;
      app.logger.info({ petId: pet.id, growthDelta, newGrowthPercent }, `Pet ${grew ? 'grew' : 'stable'}`);
      return { pet: updatedPet, grew, growth_delta: growthDelta };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to apply growth');
      throw error;
    }
  });

  fastify.post('/api/pet/:user_id/rename', {
    schema: {
      description: 'Rename the pet',
      tags: ['pets'],
      params: {
        type: 'object',
        required: ['user_id'],
        properties: {
          user_id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            pet: { type: 'object' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string }; Body: { name: string } }>, reply: FastifyReply) => {
    const { user_id } = request.params;
    const { name } = request.body;
    app.logger.info({ user_id, name }, 'Renaming pet');

    try {
      const petsResult = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.user_id, user_id))
        .limit(1);
      const pet = petsResult.length > 0 ? petsResult[0] : null;

      if (!pet) {
        return reply.status(404).send({ error: 'Pet not found' });
      }

      await app.db.update(schema.pets)
        .set({ name })
        .where(eq(schema.pets.id, pet.id))
        .returning();

      // Re-fetch the updated pet to ensure all fields are returned
      const updatedPets = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.id, pet.id))
        .limit(1);
      const updated = updatedPets[0];

      app.logger.info({ petId: updated.id, newName: name }, 'Pet renamed');
      return { pet: updated };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to rename pet');
      throw error;
    }
  });
}
