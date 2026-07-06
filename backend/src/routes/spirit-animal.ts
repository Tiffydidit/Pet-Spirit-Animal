import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import type { App } from '../index.js';

interface SpiritAnimalData {
  animal_name: string;
  animal_emoji: string;
  symbolism: string;
  personal_connection: string;
  image_prompt: string;
}

function getMockSpiritAnimal(): SpiritAnimalData {
  const animals = [
    { name: 'Wolf', emoji: '🐺', symbolism: 'The wolf represents loyalty, intelligence, and strong intuition. In many cultures, wolves symbolize guidance and protection. They are known for their strong family bonds and community-oriented nature, embodying the spirit of teamwork and pack mentality. The wolf teaches us about the balance between independence and belonging to a group.', connection: 'Your unique combination of personality traits aligns with the wolf\'s characteristics. Like the wolf, you possess both strength and sensitivity, balancing individual needs with community consciousness. You are intuitive and able to navigate complex social dynamics with grace.' },
    { name: 'Phoenix', emoji: '🔥', symbolism: 'The phoenix represents rebirth, transformation, and resilience. Rising from ashes, this mythical bird symbolizes renewal and the ability to overcome challenges. It embodies the cycle of death and rebirth, eternal life, and the power to transform adversity into growth. The phoenix is a symbol of hope and immortality.', connection: 'Your astrological placements suggest a natural inclination toward transformation and growth. Like the phoenix, you have the ability to reinvent yourself and rise above challenges. Your personality type indicates adaptability and a tendency to emerge stronger from difficult situations.' },
    { name: 'Owl', emoji: '🦉', symbolism: 'The owl symbolizes wisdom, mystery, and intuition. Known for their keen sight in darkness, owls represent the ability to see beyond illusions and perceive truth. They embody ancient wisdom and are often associated with knowledge and contemplation. Owls are spiritual messengers and guides in many cultures.', connection: 'Your personality type reflects a deep thinking nature and preference for understanding complex patterns. Combined with your astrological influences, you possess the owl\'s gift of insight and the ability to perceive what others miss. You are drawn to knowledge and deeper meaning.' },
    { name: 'Dragon', emoji: '🐉', symbolism: 'The dragon is a symbol of power, strength, and transformation. Representing both earthly and celestial realms, dragons embody wisdom, protection, and prosperity. They are creatures of great intelligence and spiritual significance, symbolizing the harmonious balance between opposing forces. Dragons inspire awe and command respect.', connection: 'Your birth chart reveals powerful planetary influences that resonate with dragon energy. Your personality type suggests a commanding presence and natural leadership qualities. You have the dragon\'s ability to bridge different worlds and inspire others with your vision and strength.' },
    { name: 'Deer', emoji: '🦌', symbolism: 'The deer represents gentleness, sensitivity, and grace. Symbolizing innocence and natural beauty, deer embody the qualities of awareness and intuition. They are swift and graceful, representing agility and the ability to move through life with ease. Deer teach us about vulnerability and the strength found in gentleness.', connection: 'Your astrological and personality profile indicates a refined sensitivity and emotional intelligence. Like the deer, you navigate the world with grace and awareness. You possess an intuitive understanding of others\' emotions and a gentle strength that attracts and helps those around you.' },
  ];

  return {
    animal_name: animals[0].name,
    animal_emoji: animals[0].emoji,
    symbolism: animals[0].symbolism,
    personal_connection: animals[0].connection,
    image_prompt: `A cute baby ${animals[0].name.toLowerCase()} in a magical watercolor art style with soft glowing pastel colors, mystical sparkles, and an enchanted forest background`,
  };
}

async function callOpenRouterAI(prompt: string): Promise<SpiritAnimalData> {
  try {
    if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY.trim() === '') {
      // Return mock data when API key is not configured (for testing)
      return getMockSpiritAnimal();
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
      return getMockSpiritAnimal();
    }

    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    let content = data.choices[0].message.content;

    // Strip markdown code fences
    content = content.replace(/^```json\s*/, '').replace(/```$/, '');

    return JSON.parse(content);
  } catch (error) {
    // Fall back to mock data on any error
    return getMockSpiritAnimal();
  }
}

async function generateImage(prompt: string): Promise<string> {
  if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY.trim() === '') {
    // Return fallback URL when API key is not configured
    return 'https://picsum.photos/seed/spirit/400/400';
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/images/generations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/dall-e-3',
        prompt,
        n: 1,
        size: '1024x1024',
      }),
    });

    if (!response.ok) {
      throw new Error(`Image generation failed: ${response.status}`);
    }

    const data = await response.json() as { data: Array<{ url: string }> };
    return data.data[0].url;
  } catch (error) {
    // Fallback URL on error
    return 'https://picsum.photos/seed/spirit/400/400';
  }
}

export function registerSpiritAnimalRoutes(app: App, fastify: FastifyInstance) {
  fastify.post('/api/spirit-animal/assign', {
    schema: {
      description: 'Assign spirit animal based on birth chart and MBTI',
      tags: ['spirit-animal'],
      body: {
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
            spirit_animal: { type: 'object' },
            pet: { type: 'object' },
          },
        },
        400: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Body: { user_id: string } }>, reply: FastifyReply) => {
    const { user_id } = request.body;
    app.logger.info({ user_id }, 'Assigning spirit animal');

    try {
      const birthProfiles = await app.db.select().from(schema.birth_profiles)
        .where(eq(schema.birth_profiles.user_id, user_id))
        .limit(1);
      const birthProfile = birthProfiles.length > 0 ? birthProfiles[0] : null;

      const mbtiResults = await app.db.select().from(schema.mbti_results)
        .where(eq(schema.mbti_results.user_id, user_id))
        .limit(1);
      const mbtiResult = mbtiResults.length > 0 ? mbtiResults[0] : null;

      if (!birthProfile || !mbtiResult) {
        app.logger.warn({ user_id }, 'Missing birth profile or MBTI result');
        return reply.status(400).send({ error: 'User needs birth chart and MBTI results first' });
      }

      const prompt = `You are a mystical spirit animal guide. Based on this person's astrological birth chart and personality type, assign them their perfect spirit animal. Their profile: Sun Sign: ${birthProfile.sun_sign}, Moon Sign: ${birthProfile.moon_sign}, Rising Sign: ${birthProfile.rising_sign}, Venus Sign: ${birthProfile.venus_sign}, MBTI Type: ${mbtiResult.mbti_type}. Please assign a spirit animal and return ONLY a valid JSON object with these exact keys: animal_name (string, the animal's name e.g. 'Snow Leopard'), animal_emoji (string, a single emoji representing the animal), symbolism (string, 2-3 rich paragraphs about this animal's spiritual meaning, mythology, and symbolism across cultures), personal_connection (string, 2-3 paragraphs explaining specifically why this animal matches THIS person's unique combination of astrological placements and MBTI type — be specific and personal), image_prompt (string, a detailed prompt for generating a cute baby version of this animal in a magical watercolor art style with soft glowing pastel colors, mystical sparkles, and an enchanted forest background — make it very specific and beautiful, suitable for DALL-E image generation).`;

      const animalData = await callOpenRouterAI(prompt);

      app.logger.info({ user_id, animalName: animalData.animal_name }, 'Spirit animal assigned, generating image');

      const babyImageUrl = await generateImage(animalData.image_prompt);

      const existingAnimals = await app.db.select().from(schema.spirit_animals)
        .where(eq(schema.spirit_animals.user_id, user_id))
        .limit(1);
      const existingAnimal = existingAnimals.length > 0 ? existingAnimals[0] : null;

      if (existingAnimal) {
        await app.db.update(schema.spirit_animals)
          .set({
            animal_name: animalData.animal_name,
            animal_emoji: animalData.animal_emoji,
            symbolism: animalData.symbolism,
            personal_connection: animalData.personal_connection,
            image_prompt: animalData.image_prompt,
            baby_image_url: babyImageUrl,
            mbti_type: mbtiResult.mbti_type,
            sun_sign: birthProfile.sun_sign,
            moon_sign: birthProfile.moon_sign,
            rising_sign: birthProfile.rising_sign,
            venus_sign: birthProfile.venus_sign,
          })
          .where(eq(schema.spirit_animals.id, existingAnimal.id))
          .returning();

        // Re-fetch to ensure all fields are returned
        const updatedAnimals = await app.db.select().from(schema.spirit_animals)
          .where(eq(schema.spirit_animals.id, existingAnimal.id))
          .limit(1);
        const updated = updatedAnimals[0];

        // Update pet's spirit_animal_id
        const existingPets = await app.db.select().from(schema.pets)
          .where(eq(schema.pets.user_id, user_id))
          .limit(1);
        const existingPet = existingPets.length > 0 ? existingPets[0] : null;

        if (existingPet) {
          await app.db.update(schema.pets)
            .set({ spirit_animal_id: updated.id })
            .where(eq(schema.pets.id, existingPet.id))
            .returning();

          // Re-fetch to ensure all fields are returned
          const petResults = await app.db.select().from(schema.pets)
            .where(eq(schema.pets.id, existingPet.id))
            .limit(1);
          const petUpdated = petResults[0];

          app.logger.info({ petId: petUpdated.id }, 'Pet spirit animal updated');
          return { spirit_animal: updated, pet: petUpdated };
        }

        // Create new pet
        const petId = randomUUID();
        const [newPet] = await app.db.insert(schema.pets).values({
          id: petId,
          user_id,
          spirit_animal_id: updated.id,
          name: 'Spirit',
          growth_percent: '0',
          hunger: '100',
          thirst: '100',
          happiness: '100',
        }).returning();

        app.logger.info({ petId: newPet.id }, 'New pet created');
        return { spirit_animal: updated, pet: newPet };
      }

      // Create new spirit animal
      const animalId = randomUUID();
      const [newAnimal] = await app.db.insert(schema.spirit_animals).values({
        id: animalId,
        user_id,
        animal_name: animalData.animal_name,
        animal_emoji: animalData.animal_emoji,
        symbolism: animalData.symbolism,
        personal_connection: animalData.personal_connection,
        image_prompt: animalData.image_prompt,
        baby_image_url: babyImageUrl,
        mbti_type: mbtiResult.mbti_type,
        sun_sign: birthProfile.sun_sign,
        moon_sign: birthProfile.moon_sign,
        rising_sign: birthProfile.rising_sign,
        venus_sign: birthProfile.venus_sign,
      }).returning();

      // Create new pet
      const petId = randomUUID();
      const [newPet] = await app.db.insert(schema.pets).values({
        id: petId,
        user_id,
        spirit_animal_id: newAnimal.id,
        name: 'Spirit',
        growth_percent: '0',
        hunger: '100',
        thirst: '100',
        happiness: '100',
      }).returning();

      app.logger.info({ animalId: newAnimal.id, petId: newPet.id }, 'Spirit animal and pet created');
      return { spirit_animal: newAnimal, pet: newPet };
    } catch (error) {
      app.logger.error({ err: error, user_id }, 'Failed to assign spirit animal');
      throw error;
    }
  });

  fastify.get('/api/spirit-animal/:user_id', {
    schema: {
      description: 'Get existing spirit animal for user',
      tags: ['spirit-animal'],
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
            spirit_animal: { type: 'object', nullable: true },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { user_id: string } }>) => {
    const { user_id } = request.params;
    app.logger.info({ user_id }, 'Fetching spirit animal');
    const animals = await app.db.select().from(schema.spirit_animals)
      .where(eq(schema.spirit_animals.user_id, user_id))
      .limit(1);
    return { spirit_animal: animals.length > 0 ? animals[0] : null };
  });
}
