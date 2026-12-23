DROP INDEX "listings_status_created_idx";--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "priority_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "old_price" bigint;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "price_since" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "sold_to_id" uuid;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "bumped_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "offer_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_sold_to_id_users_id_fk" FOREIGN KEY ("sold_to_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listings_status_bumped_idx" ON "listings" USING btree ("status","bumped_at");--> statement-breakpoint
UPDATE listings SET bumped_at = created_at, price_since = created_at;--> statement-breakpoint
UPDATE messages SET offer_expires_at = now() + interval '3 days' WHERE offer_status = 'accepted';--> statement-breakpoint
UPDATE listings l SET old_price = v.old_price FROM (VALUES
  ('Yamaha MT-15 2021 đen xám', 49000000),
  ('Tai nghe Sony WH-1000XM5 đen, fullbox', 5900000),
  ('Sofa da 3 chỗ màu be, kèm gối', 4000000),
  ('Túi xách Michael Kors da màu be, mới 95%', 850000),
  ('Xe đạp địa hình Giant xanh dương size M', 7000000),
  ('Máy giặt cửa ngang Inverter 8kg trắng', 4200000),
  ('Đàn piano điện 88 phím', 8900000),
  ('Lều cắm trại 4 người Naturehike', 1500000)
) AS v(title, old_price) WHERE l.title = v.title AND l.price < v.old_price;
