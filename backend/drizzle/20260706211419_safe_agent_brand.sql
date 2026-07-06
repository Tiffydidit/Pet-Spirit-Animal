CREATE TABLE "mbti_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"question_id" numeric NOT NULL,
	"answer" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "growth_stage" numeric DEFAULT '0.0' NOT NULL;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "hunger" numeric DEFAULT '100.0' NOT NULL;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "hydration" numeric DEFAULT '100.0' NOT NULL;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "happiness" numeric DEFAULT '100.0' NOT NULL;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "last_fed_at" text;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "last_hydrated_at" text;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "last_played_at" text;--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "last_decay_at" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "birth_date" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "birth_time" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "birth_location" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "mbti_type" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "sun_sign" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "moon_sign" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rising_sign" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "venus_sign" text;--> statement-breakpoint
ALTER TABLE "mbti_answers" ADD CONSTRAINT "mbti_answers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;