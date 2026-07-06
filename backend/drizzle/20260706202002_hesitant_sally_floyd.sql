CREATE TABLE "birth_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"birth_date" text NOT NULL,
	"birth_time" text,
	"birth_city" text,
	"birth_country" text,
	"latitude" numeric,
	"longitude" numeric,
	"sun_sign" text,
	"moon_sign" text,
	"rising_sign" text,
	"mercury_sign" text,
	"venus_sign" text,
	"mars_sign" text,
	"jupiter_sign" text,
	"saturn_sign" text,
	"chart_data" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "care_events" (
	"id" text PRIMARY KEY NOT NULL,
	"pet_id" text NOT NULL,
	"event_type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mbti_results" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"answers" jsonb NOT NULL,
	"mbti_type" text NOT NULL,
	"dimension_scores" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pets" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"spirit_animal_id" text,
	"name" text DEFAULT 'Spirit' NOT NULL,
	"growth_percent" numeric DEFAULT '0' NOT NULL,
	"hunger" numeric DEFAULT '100' NOT NULL,
	"thirst" numeric DEFAULT '100' NOT NULL,
	"happiness" numeric DEFAULT '100' NOT NULL,
	"last_fed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_watered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_played_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_care_decay_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_growth_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pets_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "spirit_animals" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"animal_name" text NOT NULL,
	"animal_emoji" text NOT NULL,
	"symbolism" text NOT NULL,
	"personal_connection" text NOT NULL,
	"mbti_type" text,
	"sun_sign" text,
	"moon_sign" text,
	"rising_sign" text,
	"venus_sign" text,
	"image_prompt" text,
	"baby_image_url" text,
	"adult_image_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spirit_animals_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"device_id" text NOT NULL,
	"timezone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_device_id_unique" UNIQUE("device_id")
);
--> statement-breakpoint
ALTER TABLE "birth_profiles" ADD CONSTRAINT "birth_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_events" ADD CONSTRAINT "care_events_pet_id_pets_id_fk" FOREIGN KEY ("pet_id") REFERENCES "public"."pets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mbti_results" ADD CONSTRAINT "mbti_results_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pets" ADD CONSTRAINT "pets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pets" ADD CONSTRAINT "pets_spirit_animal_id_spirit_animals_id_fk" FOREIGN KEY ("spirit_animal_id") REFERENCES "public"."spirit_animals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD CONSTRAINT "spirit_animals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;