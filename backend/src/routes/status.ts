import type { FastifyInstance, FastifyRequest } from 'fastify';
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
  };
}

export function registerStatusRoutes(app: App, fastify: FastifyInstance) {
  fastify.get('/api/user/:user_id/status', {
    schema: {
      description: 'Get full user status',
      tags: ['users'],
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
            has_birth_profile: { type: 'boolean' },
            has_mbti: { type: 'boolean' },
            has_spirit_animal: { type: 'boolean' },
            has_pet: { type: 'boolean' },
            birth_profile: { type: 'object', nullable: true },
            mbti_result: { type: 'object', nullable: true },
            spirit_animal: { type: 'object', nullable: true },
            pet: { type: 'object', nullable: true },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string } }>) => {
    const { user_id } = request.params;
    app.logger.info({ user_id }, 'Fetching user status');

    try {
      const birthProfiles = await app.db.select().from(schema.birth_profiles)
        .where(eq(schema.birth_profiles.user_id, user_id))
        .limit(1);
      const birthProfile = birthProfiles.length > 0 ? birthProfiles[0] : null;

      const mbtiResults = await app.db.select().from(schema.mbti_results)
        .where(eq(schema.mbti_results.user_id, user_id))
        .limit(1);
      const mbtiResult = mbtiResults.length > 0 ? mbtiResults[0] : null;

      const spiritAnimals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user_id))
        .limit(1);
      const spiritAnimal = spiritAnimals.length > 0 ? spiritAnimals[0] : null;

      const pets = await app.db.select().from(schema.pets)
        .where(eq(schema.pets.user_id, user_id))
        .limit(1);
      let pet = pets.length > 0 ? pets[0] : null;

      if (pet) {
        pet = applyDecay(pet);
      }

      return {
        has_birth_profile: !!birthProfile,
        has_mbti: !!mbtiResult,
        has_spirit_animal: !!spiritAnimal,
        has_pet: !!pet,
        birth_profile: birthProfile || null,
        mbti_result: mbtiResult || null,
        spirit_animal: spiritAnimal || null,
        pet: pet || null,
      };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to fetch user status');
      throw error;
    }
  });
}
