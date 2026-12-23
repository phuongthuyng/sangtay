ALTER TABLE "users" ADD COLUMN "token_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_demo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
UPDATE "users" SET "is_demo" = true WHERE "phone" IN ('0909000001', '0912000002', '0938000003', '0987000004', '0905000005', '0977000006', '0868000007', '0353000008', '0767000009', '0899000010');
