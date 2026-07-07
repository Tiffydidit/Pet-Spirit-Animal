ALTER TABLE "spirit_animals" ADD COLUMN "feed_presses_this_hour" numeric DEFAULT '0';--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "water_presses_this_hour" numeric DEFAULT '0';--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "play_presses_this_hour" numeric DEFAULT '0';--> statement-breakpoint
ALTER TABLE "spirit_animals" ADD COLUMN "hour_window_start" text;