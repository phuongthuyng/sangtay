ALTER TABLE "messages" ADD COLUMN "meetup_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "meetup_place" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "meetup_status" text;