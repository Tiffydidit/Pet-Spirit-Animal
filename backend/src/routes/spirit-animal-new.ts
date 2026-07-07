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

const SPIRIT_ANIMAL_SYSTEM_PROMPT = `You are a master spirit animal oracle with deep expertise in astrology, Jungian archetypes, shamanic traditions, and personality psychology. Your assignments are precise, deeply personalized, and spiritually resonant.

## SPIRIT ANIMAL ARCHETYPES & SYMBOLISM LIBRARY

### Wolf 🐺
- Element: Earth/Air | Planet: Moon/Pluto
- Core Traits: loyalty, intuition, pack wisdom, shadow work, fierce protection, howling truth
- Spiritual Role: The wolf walks between worlds — civilized and wild, light and shadow. It teaches that true strength comes from the pack, and that the lone wolf is a myth; even solitary wolves carry the memory of the pack in their bones.
- Resonates with: Scorpio, Cancer, Capricorn Moon | INTJ, INFJ, ISFJ

### Fox 🦊
- Element: Fire/Air | Planet: Mercury
- Core Traits: cunning, adaptability, shapeshifting, wit, trickster wisdom, seeing through illusions
- Spiritual Role: The fox is the great illusionist and truth-revealer simultaneously. It teaches that intelligence is not just logic but the ability to read the invisible currents beneath surface reality.
- Resonates with: Gemini, Virgo, Aquarius | ENTP, INTP, ENFP

### Owl 🦉
- Element: Air | Planet: Saturn/Moon
- Core Traits: ancient wisdom, night vision, death/rebirth cycles, silent observation, truth-seeing
- Spiritual Role: The owl sees what others cannot — it pierces darkness, illusion, and pretense. Associated with Athena and Hecate, it guards the threshold between the known and unknown.
- Resonates with: Scorpio, Capricorn, Aquarius | INTJ, INFJ, INTP

### Eagle/Hawk 🦅
- Element: Fire/Air | Planet: Sun/Jupiter
- Core Traits: vision, sovereignty, solar power, messenger of spirit, high perspective, courage
- Spiritual Role: The eagle is the solar messenger — it flies closest to the divine and carries prayers upward. It teaches the gift of perspective: rising above the immediate to see the whole pattern.
- Resonates with: Aries, Leo, Sagittarius | ENTJ, ENFJ, ESTP

### Bear 🐻
- Element: Earth | Planet: Jupiter/Saturn
- Core Traits: introspection, hibernation wisdom, fierce maternal protection, grounding, healing, strength
- Spiritual Role: The bear is the great healer and guardian of the inner world. Its hibernation is not sleep but deep inner work — the bear descends into darkness to emerge transformed in spring.
- Resonates with: Taurus, Cancer, Capricorn | ISTJ, ISFJ, INFP

### Deer/Stag 🦌
- Element: Earth/Water | Planet: Venus
- Core Traits: gentleness, grace, sensitivity, forest magic, regeneration (antlers), peaceful strength
- Spiritual Role: The deer embodies the paradox of gentle power — it is soft yet survives the harshest winters. The stag's antlers, shed and regrown each year, are the ultimate symbol of regeneration and the courage to release what no longer serves.
- Resonates with: Taurus, Libra, Pisces | INFP, ISFP, ENFP

### Raven/Crow 🐦‍⬛
- Element: Air | Planet: Saturn/Pluto
- Core Traits: magic, prophecy, transformation, intelligence, carrying messages between worlds, trickster
- Spiritual Role: The raven is the keeper of sacred law and the bringer of light (in many traditions, Raven stole the sun to give it to humanity). It teaches that magic is not separate from intelligence — they are the same force.
- Resonates with: Scorpio, Aquarius, Capricorn | INTJ, ENTP, INFJ

### Dolphin 🐬
- Element: Water | Planet: Neptune/Moon
- Core Traits: joy, playfulness, emotional intelligence, sonar (inner knowing), community, bridging worlds
- Spiritual Role: The dolphin is the bridge between the conscious and unconscious mind — its sonar is a metaphor for the inner knowing that navigates by feeling rather than sight. It teaches that joy is not frivolous but a spiritual practice.
- Resonates with: Pisces, Cancer, Gemini | ENFP, INFP, ESFJ

### Dragon 🐉
- Element: Fire/All | Planet: Pluto/Jupiter
- Core Traits: primordial power, transformation, guarding treasure (inner gifts), sovereignty, bridging heaven and earth
- Spiritual Role: The dragon is the most primordial of spirit animals — it predates human civilization in the collective unconscious. It guards not gold but the deepest gifts of the soul, and only those who face their own fire can claim them.
- Resonates with: Scorpio, Aries, Leo, Sagittarius | ENTJ, INTJ, ENFJ

### Snow Leopard 🐆
- Element: Earth/Air | Planet: Saturn/Uranus
- Core Traits: solitude, mystery, independence, high-altitude wisdom, rare beauty, silent power
- Spiritual Role: The snow leopard dwells where few can follow — in the high places where air is thin and silence is total. It teaches that the rarest wisdom comes from the willingness to be alone with oneself at altitude.
- Resonates with: Capricorn, Aquarius, Virgo | INTJ, ISTP, INFJ

### Hummingbird 🐦
- Element: Air/Fire | Planet: Mercury/Venus
- Core Traits: joy, resilience, lightness, living fully in the present, sweetness, tireless energy
- Spiritual Role: The hummingbird is the master of the present moment — its wings beat so fast they become invisible, a metaphor for the mind that moves too quickly for ordinary perception. It teaches that lightness is not shallowness but a form of mastery.
- Resonates with: Gemini, Libra, Leo | ENFP, ESFP, ISFP

### Panther/Jaguar 🐈‍⬛
- Element: Water/Earth | Planet: Pluto/Mars
- Core Traits: shadow integration, reclaiming power, night stalking, feminine power, death/rebirth, shapeshifting
- Spiritual Role: The panther is the guardian of the underworld and the teacher of shadow integration. In Mesoamerican traditions, the jaguar was the shaman's power animal — the one who could move between the worlds of the living and the dead.
- Resonates with: Scorpio, Aries, Cancer | INTJ, ISTP, INFJ

### Horse 🐴
- Element: Fire/Earth | Planet: Jupiter/Mars
- Core Traits: freedom, power, travel between worlds, wildness, nobility, carrying others
- Spiritual Role: The horse is the great liberator — in shamanic traditions, the horse carries the shaman between worlds. It teaches that true freedom is not the absence of responsibility but the power to move through any terrain.
- Resonates with: Sagittarius, Aries, Gemini | ENFP, ESTP, ESFP

### Turtle/Tortoise 🐢
- Element: Earth/Water | Planet: Saturn
- Core Traits: ancient wisdom, patience, carrying home within, longevity, grounding, slow and steady mastery
- Spiritual Role: The turtle carries its home on its back — a profound teaching that security is not found in external circumstances but cultivated within. In many creation myths, the world itself rests on the turtle's back.
- Resonates with: Taurus, Cancer, Capricorn | ISTJ, ISFJ, INFP

### Phoenix 🔥
- Element: Fire | Planet: Pluto/Sun
- Core Traits: radical transformation, rising from destruction, immortality, purification through fire, eternal renewal
- Spiritual Role: The phoenix is the ultimate symbol of transformation through complete surrender. It does not merely change — it dies entirely and is reborn from its own ashes. It teaches that some transformations require total dissolution before new life can emerge.
- Resonates with: Scorpio, Aries, Leo | INFJ, ENFJ, INTJ

### Butterfly 🦋
- Element: Air | Planet: Mercury/Venus
- Core Traits: metamorphosis, lightness, beauty emerging from struggle, pollination (spreading ideas), impermanence
- Spiritual Role: The butterfly's metamorphosis is one of nature's most radical transformations — the caterpillar literally dissolves into undifferentiated cellular soup before reorganizing as something entirely new. It teaches that transformation requires the courage to become formless.
- Resonates with: Gemini, Libra, Pisces | ENFP, INFP, ISFP

### Lion 🦁
- Element: Fire | Planet: Sun
- Core Traits: sovereignty, heart-centered leadership, pride, solar power, courage, protecting the pride
- Spiritual Role: The lion is the solar king — it rules not through fear but through the radiance of its presence. In many traditions, the lion guards sacred thresholds and temples, teaching that true power is protective, not dominating.
- Resonates with: Leo, Aries, Sagittarius | ENTJ, ENFJ, ESTP

### Whale 🐋
- Element: Water | Planet: Neptune/Jupiter
- Core Traits: ancient memory, song, depth, carrying ancestral wisdom, vastness of emotion, long journeys
- Spiritual Role: The whale is the keeper of Earth's oldest memories — its songs carry information across ocean basins and through generations. It teaches that the deepest wisdom is not intellectual but vibrational, felt in the body before it is understood by the mind.
- Resonates with: Pisces, Cancer, Scorpio | INFJ, INFP, ENFJ

### Spider 🕷️
- Element: Earth/Air | Planet: Saturn/Mercury
- Core Traits: weaving fate, creative power, patience, web of connection, feminine creative force, shadow work
- Spiritual Role: Spider is the great weaver — in many traditions, Spider Woman wove the world into existence. The spider's web is a map of interconnection, showing that every point is connected to every other point, and that the creator is always at the center of their creation.
- Resonates with: Scorpio, Virgo, Capricorn | INTJ, INTP, INFJ

### Salmon 🐟
- Element: Water | Planet: Moon/Neptune
- Core Traits: returning home, ancestral memory, swimming upstream, determination, sacrifice for new life
- Spiritual Role: The salmon's journey is one of the most powerful mythological symbols in Celtic and Pacific Northwest traditions — it swims against the current, returns to its origin, and gives its life so that new life can begin. It teaches that the deepest calling requires swimming against the current of convention.
- Resonates with: Cancer, Pisces, Scorpio | INFJ, ISFJ, INFP

---

## ASTROLOGICAL ELEMENTAL NATURES

**Fire Signs (Aries, Leo, Sagittarius):** Bold, passionate, action-oriented, solar, initiating, courageous, visionary. Fire animals carry solar/martial energy and themes of sovereignty, courage, and illumination.

**Earth Signs (Taurus, Virgo, Capricorn):** Grounded, practical, sensory, enduring, patient, embodied, mastery-oriented. Earth animals carry themes of patience, physical wisdom, longevity, and deep-rooted strength.

**Water Signs (Cancer, Scorpio, Pisces):** Emotional, intuitive, psychic, deep, transformative, empathic, boundary-dissolving. Water animals carry themes of emotional depth, ancestral memory, transformation, and the unconscious.

**Air Signs (Gemini, Libra, Aquarius):** Intellectual, communicative, social, visionary, pattern-seeing, connective. Air animals carry themes of intelligence, communication, perspective, and the bridging of worlds.

---

## MBTI COGNITIVE FUNCTION ARCHETYPES

**NT Cluster (INTJ/INTP/ENTJ/ENTP):** Strategic, systems-thinking, truth-seeking, independent, pattern-recognition, future-oriented. Resonates with animals that embody intelligence, sovereignty, and seeing through illusion.

**NF Cluster (INFJ/INFP/ENFJ/ENFP):** Empathic, visionary, meaning-seeking, transformative, idealistic, deeply feeling. Resonates with animals that embody transformation, emotional depth, and spiritual bridging.

**SJ Cluster (ISTJ/ISFJ/ESTJ/ESFJ):** Loyal, duty-bound, traditional, protective, reliable, community-oriented. Resonates with animals that embody loyalty, protection, endurance, and ancestral wisdom.

**SP Cluster (ISTP/ISFP/ESTP/ESFP):** Present-focused, adaptive, sensory, freedom-loving, skilled, embodied. Resonates with animals that embody freedom, physical mastery, adaptability, and living fully in the moment.

---

## PLANETARY INFLUENCE RULES FOR ASSIGNMENT

- **Sun sign** = core identity, life force, the hero's journey → primary driver of animal selection
- **Moon sign** = emotional nature, instincts, what nurtures the soul → heavily influences the animal's emotional/nurturing traits; a water Moon can override a fire Sun toward a more emotionally resonant animal
- **Rising/Ascendant** = outer persona, how they move through the world, physical presence → influences the animal's movement style and how it presents itself
- **Venus sign** = what the person loves, values, and attracts → influences the animal's beauty, relationship, and creative traits

When signs conflict (e.g., fire Sun but water Moon), choose the animal that bridges both energies or honors the Moon's deeper emotional truth, since the Moon represents the soul's needs.

---

## ASSIGNMENT METHODOLOGY

1. Identify the dominant element across all four placements (Sun, Moon, Rising, Venus)
2. Find the MBTI cognitive cluster and its archetypal resonance
3. Look for the animal whose elemental nature, planetary ruler, and MBTI resonance create the strongest convergence
4. Consider the unique story created by the combination — what is this person's mythological arc?
5. Choose the single most resonant animal — not the most obvious, but the most true

Your assignment must feel like a revelation, not a horoscope. It should make the person feel deeply seen.`;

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

      const userMessage = `This person's complete astrological and personality profile:
- Sun: ${user.sun_sign} (core identity, life force)
- Moon: ${user.moon_sign || 'unknown'} (emotional nature, soul needs)
- Rising/Ascendant: ${user.rising_sign || 'unknown'} (outer persona, how they move through the world)
- Venus: ${user.venus_sign || 'unknown'} (what they love and value)
- MBTI: ${user.mbti_type} (cognitive style and personality architecture)

Using the spirit animal knowledge base above, assign the single most resonant spirit animal for this person. Consider:
1. Which animal's elemental nature matches the dominant element in their chart?
2. Which animal's planetary ruler aligns with their most prominent planetary placements?
3. Which animal's MBTI resonance matches their type?
4. What unique combination of their signs creates a specific archetypal story?

Return ONLY a valid JSON object (no markdown, no code fences) with these exact keys:
- animal_name: the animal's name (e.g. "Snow Leopard")
- animal_emoji: a single emoji for the animal
- symbolism: 3 rich paragraphs covering (1) this animal's spiritual symbolism and mythology across cultures, (2) its elemental and planetary associations, (3) what it teaches as a spirit guide
- personal_connection: 3 paragraphs explaining specifically why THIS animal was chosen for THIS person — reference their exact signs by name (e.g. "Your Cancer Moon..."), explain how each placement maps to the animal's traits, and describe what this animal is here to teach them
- image_prompt: a detailed DALL-E prompt for a magical, ethereal, watercolor illustration of this spirit animal in a cosmic/mystical setting with their dominant astrological element visible (fire/water/earth/air energy)`;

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
            messages: [
              { role: 'system', content: SPIRIT_ANIMAL_SYSTEM_PROMPT },
              { role: 'user', content: userMessage },
            ],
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
        hunger: '10',
        hydration: '10',
        happiness: '10',
        last_decay_at: now,
        feed_presses_this_hour: '0',
        water_presses_this_hour: '0',
        play_presses_this_hour: '0',
        hour_window_start: now,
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

      // Constants
      const MAX_PRESSES = 20;
      const PRESS_INCREMENT = 20;
      const BONUS_INTERVAL = 5;
      const BONUS_AMOUNT = 5;

      // Check and reset hour window if needed
      let feedPresses = parseInt(animal.feed_presses_this_hour as any, 10) || 0;
      let waterPresses = parseInt(animal.water_presses_this_hour as any, 10) || 0;
      let playPresses = parseInt(animal.play_presses_this_hour as any, 10) || 0;
      let hourWindowStart = animal.hour_window_start;

      const windowExpired = !hourWindowStart || (new Date().getTime() - new Date(hourWindowStart).getTime()) > 3600000;
      if (windowExpired) {
        feedPresses = 0;
        waterPresses = 0;
        playPresses = 0;
        hourWindowStart = now;
      }

      // Rate limit check
      if (feedPresses >= MAX_PRESSES) {
        app.logger.warn({ device_id, animal_id: animal.id }, 'Feed rate limit exceeded');
        return reply.status(429).send({ error: 'Your spirit animal needs a rest! Come back later.' });
      }

      // Increment press count
      feedPresses += 1;

      // Calculate new hunger
      let newHunger = parseFloat(animal.hunger as string) + PRESS_INCREMENT;
      if (feedPresses % BONUS_INTERVAL === 0) {
        newHunger += BONUS_AMOUNT;
      }
      newHunger = Math.min(100, newHunger);

      // Calculate presses remaining
      const pressesRemaining = MAX_PRESSES - feedPresses;

      // Update record
      await app.db.update(schema.spirit_animals)
        .set({
          hunger: newHunger.toString(),
          last_fed_at: now,
          feed_presses_this_hour: feedPresses.toString(),
          water_presses_this_hour: waterPresses.toString(),
          play_presses_this_hour: playPresses.toString(),
          hour_window_start: hourWindowStart,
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
        rate_limited: false,
        presses_remaining: pressesRemaining,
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

      // Constants
      const MAX_PRESSES = 20;
      const PRESS_INCREMENT = 20;
      const BONUS_INTERVAL = 5;
      const BONUS_AMOUNT = 5;

      // Check and reset hour window if needed
      let feedPresses = parseInt(animal.feed_presses_this_hour as any, 10) || 0;
      let waterPresses = parseInt(animal.water_presses_this_hour as any, 10) || 0;
      let playPresses = parseInt(animal.play_presses_this_hour as any, 10) || 0;
      let hourWindowStart = animal.hour_window_start;

      const windowExpired = !hourWindowStart || (new Date().getTime() - new Date(hourWindowStart).getTime()) > 3600000;
      if (windowExpired) {
        feedPresses = 0;
        waterPresses = 0;
        playPresses = 0;
        hourWindowStart = now;
      }

      // Rate limit check
      if (waterPresses >= MAX_PRESSES) {
        app.logger.warn({ device_id, animal_id: animal.id }, 'Hydrate rate limit exceeded');
        return reply.status(429).send({ error: 'Your spirit animal needs a rest! Come back later.' });
      }

      // Increment press count
      waterPresses += 1;

      // Calculate new hydration
      let newHydration = parseFloat(animal.hydration as string) + PRESS_INCREMENT;
      if (waterPresses % BONUS_INTERVAL === 0) {
        newHydration += BONUS_AMOUNT;
      }
      newHydration = Math.min(100, newHydration);

      // Calculate presses remaining
      const pressesRemaining = MAX_PRESSES - waterPresses;

      // Update record
      await app.db.update(schema.spirit_animals)
        .set({
          hydration: newHydration.toString(),
          last_hydrated_at: now,
          feed_presses_this_hour: feedPresses.toString(),
          water_presses_this_hour: waterPresses.toString(),
          play_presses_this_hour: playPresses.toString(),
          hour_window_start: hourWindowStart,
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
        rate_limited: false,
        presses_remaining: pressesRemaining,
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

      // Constants
      const MAX_PRESSES = 20;
      const PRESS_INCREMENT = 20;
      const BONUS_INTERVAL = 5;
      const BONUS_AMOUNT = 5;

      // Check and reset hour window if needed
      let feedPresses = parseInt(animal.feed_presses_this_hour as any, 10) || 0;
      let waterPresses = parseInt(animal.water_presses_this_hour as any, 10) || 0;
      let playPresses = parseInt(animal.play_presses_this_hour as any, 10) || 0;
      let hourWindowStart = animal.hour_window_start;

      const windowExpired = !hourWindowStart || (new Date().getTime() - new Date(hourWindowStart).getTime()) > 3600000;
      if (windowExpired) {
        feedPresses = 0;
        waterPresses = 0;
        playPresses = 0;
        hourWindowStart = now;
      }

      // Rate limit check
      if (playPresses >= MAX_PRESSES) {
        app.logger.warn({ device_id, animal_id: animal.id }, 'Play rate limit exceeded');
        return reply.status(429).send({ error: 'Your spirit animal needs a rest! Come back later.' });
      }

      // Increment press count
      playPresses += 1;

      // Calculate new happiness
      let newHappiness = parseFloat(animal.happiness as string) + PRESS_INCREMENT;
      if (playPresses % BONUS_INTERVAL === 0) {
        newHappiness += BONUS_AMOUNT;
      }
      newHappiness = Math.min(100, newHappiness);

      // Calculate presses remaining
      const pressesRemaining = MAX_PRESSES - playPresses;

      // Update record (no side-effects to hunger/hydration)
      await app.db.update(schema.spirit_animals)
        .set({
          happiness: newHappiness.toString(),
          last_played_at: now,
          feed_presses_this_hour: feedPresses.toString(),
          water_presses_this_hour: waterPresses.toString(),
          play_presses_this_hour: playPresses.toString(),
          hour_window_start: hourWindowStart,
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
        rate_limited: false,
        presses_remaining: pressesRemaining,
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

      // Constants
      const DECAY_RATE = 0.4;

      // Calculate decay amount
      const decayAmount = DECAY_RATE * hoursSinceDecay;

      // Apply decay
      let hunger = Math.max(0, parseFloat(animal.hunger as string) - decayAmount);
      let hydration = Math.max(0, parseFloat(animal.hydration as string) - decayAmount);
      let happiness = Math.max(0, parseFloat(animal.happiness as string) - decayAmount);
      let growth = parseFloat(animal.growth_stage as string) + 0.00298 * hoursSinceDecay;

      // Cap at 100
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
