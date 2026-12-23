CREATE TABLE "disputes" (
	"order_id" uuid PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"detail" text NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seller_reply" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "order_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"amount" bigint NOT NULL,
	"balance_after" bigint NOT NULL,
	"note" text NOT NULL,
	"order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "withdrawals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"bank_name" text NOT NULL,
	"account_no" text NOT NULL,
	"account_name" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "listing_title" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "listing_image" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "carrier" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tracking_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "deadline_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_events_order_idx" ON "order_events" USING btree ("order_id","created_at");--> statement-breakpoint
CREATE INDEX "wallet_transactions_user_idx" ON "wallet_transactions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "withdrawals_user_idx" ON "withdrawals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "orders_deadline_idx" ON "orders" USING btree ("deadline_at");--> statement-breakpoint
UPDATE orders o SET
  listing_title = l.title,
  listing_image = (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY position LIMIT 1),
  deadline_at = CASE o.status
    WHEN 'pending_payment' THEN o.created_at + interval '30 minutes'
    WHEN 'paid' THEN now() + CASE o.delivery_method WHEN 'meetup' THEN interval '7 days' ELSE interval '3 days' END
    WHEN 'shipping' THEN now() + interval '7 days'
  END
FROM listings l WHERE l.id = o.listing_id;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "listing_title" SET NOT NULL;--> statement-breakpoint
UPDATE listings SET status = 'reserved' WHERE status = 'sold'
  AND id IN (SELECT listing_id FROM orders WHERE status IN ('pending_payment', 'paid', 'shipping'));--> statement-breakpoint
INSERT INTO order_events (order_id, type, actor, created_at) SELECT id, 'created', 'buyer', created_at FROM orders;--> statement-breakpoint
INSERT INTO order_events (order_id, type, actor, created_at) SELECT id, 'paid', 'buyer', paid_at FROM orders WHERE paid_at IS NOT NULL;--> statement-breakpoint
INSERT INTO order_events (order_id, type, actor, created_at)
  SELECT id, CASE status WHEN 'shipping' THEN 'shipped' ELSE status END, NULL, updated_at FROM orders WHERE status IN ('shipping', 'completed', 'cancelled');--> statement-breakpoint
INSERT INTO wallet_transactions (user_id, type, amount, balance_after, note)
  SELECT id, 'opening', wallet_balance, wallet_balance, 'Số dư ban đầu' FROM users WHERE wallet_balance > 0;
