import { pgTable, text, timestamp, numeric, jsonb } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  device_id: text('device_id').unique().notNull(),
  auth_user_id: text('auth_user_id'),
  timezone: text('timezone'),
  birth_date: text('birth_date'),
  birth_time: text('birth_time'),
  birth_location: text('birth_location'),
  mbti_type: text('mbti_type'),
  sun_sign: text('sun_sign'),
  moon_sign: text('moon_sign'),
  rising_sign: text('rising_sign'),
  venus_sign: text('venus_sign'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const birth_profiles = pgTable('birth_profiles', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  birth_date: text('birth_date').notNull(),
  birth_time: text('birth_time'),
  birth_city: text('birth_city'),
  birth_country: text('birth_country'),
  latitude: numeric('latitude'),
  longitude: numeric('longitude'),
  sun_sign: text('sun_sign'),
  moon_sign: text('moon_sign'),
  rising_sign: text('rising_sign'),
  mercury_sign: text('mercury_sign'),
  venus_sign: text('venus_sign'),
  mars_sign: text('mars_sign'),
  jupiter_sign: text('jupiter_sign'),
  saturn_sign: text('saturn_sign'),
  chart_data: jsonb('chart_data'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const mbti_results = pgTable('mbti_results', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  answers: jsonb('answers').notNull(),
  mbti_type: text('mbti_type').notNull(),
  dimension_scores: jsonb('dimension_scores').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const spirit_animals = pgTable('spirit_animals', {
  id: text('id').primaryKey(),
  user_id: text('user_id').unique().notNull().references(() => users.id, { onDelete: 'cascade' }),
  animal_name: text('animal_name').notNull(),
  animal_emoji: text('animal_emoji').notNull(),
  symbolism: text('symbolism').notNull(),
  personal_connection: text('personal_connection').notNull(),
  mbti_type: text('mbti_type'),
  sun_sign: text('sun_sign'),
  moon_sign: text('moon_sign'),
  rising_sign: text('rising_sign'),
  venus_sign: text('venus_sign'),
  image_prompt: text('image_prompt'),
  baby_image_url: text('baby_image_url'),
  adult_image_url: text('adult_image_url'),
  growth_stage: numeric('growth_stage').default('0.0').notNull(),
  hunger: numeric('hunger').default('100.0').notNull(),
  hydration: numeric('hydration').default('100.0').notNull(),
  happiness: numeric('happiness').default('100.0').notNull(),
  last_fed_at: text('last_fed_at'),
  last_hydrated_at: text('last_hydrated_at'),
  last_played_at: text('last_played_at'),
  last_decay_at: text('last_decay_at'),
  feed_presses_this_hour: numeric('feed_presses_this_hour').default('0'),
  water_presses_this_hour: numeric('water_presses_this_hour').default('0'),
  play_presses_this_hour: numeric('play_presses_this_hour').default('0'),
  hour_window_start: text('hour_window_start'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const pets = pgTable('pets', {
  id: text('id').primaryKey(),
  user_id: text('user_id').unique().notNull().references(() => users.id, { onDelete: 'cascade' }),
  spirit_animal_id: text('spirit_animal_id').references(() => spirit_animals.id, { onDelete: 'set null' }),
  name: text('name').default('Spirit').notNull(),
  growth_percent: numeric('growth_percent').default('0').notNull(),
  hunger: numeric('hunger').default('100').notNull(),
  thirst: numeric('thirst').default('100').notNull(),
  happiness: numeric('happiness').default('100').notNull(),
  last_fed_at: timestamp('last_fed_at', { withTimezone: true }).defaultNow().notNull(),
  last_watered_at: timestamp('last_watered_at', { withTimezone: true }).defaultNow().notNull(),
  last_played_at: timestamp('last_played_at', { withTimezone: true }).defaultNow().notNull(),
  last_care_decay_at: timestamp('last_care_decay_at', { withTimezone: true }).defaultNow().notNull(),
  last_growth_at: timestamp('last_growth_at', { withTimezone: true }).defaultNow().notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const care_events = pgTable('care_events', {
  id: text('id').primaryKey(),
  pet_id: text('pet_id').notNull().references(() => pets.id, { onDelete: 'cascade' }),
  event_type: text('event_type').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const mbti_answers = pgTable('mbti_answers', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  question_id: numeric('question_id').notNull(),
  answer: text('answer').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
