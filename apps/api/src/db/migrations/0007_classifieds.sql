CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"asker_id" uuid NOT NULL,
	"body" text NOT NULL,
	"answer" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_searches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"query" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wanted_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category" text NOT NULL,
	"max_price" bigint,
	"province" text NOT NULL,
	"district" text,
	"status" text DEFAULT 'open' NOT NULL,
	"offer_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_asker_id_users_id_fk" FOREIGN KEY ("asker_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_searches" ADD CONSTRAINT "saved_searches_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wanted_posts" ADD CONSTRAINT "wanted_posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "questions_listing_idx" ON "questions" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "saved_searches_user_idx" ON "saved_searches" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "wanted_posts_status_created_idx" ON "wanted_posts" USING btree ("status","created_at");--> statement-breakpoint
INSERT INTO questions (listing_id, asker_id, body, answer, answered_at, created_at)
SELECT l.id, u.id, v.body, v.answer, CASE WHEN v.answer IS NULL THEN NULL ELSE now() - v.hours * interval '1 hour' + interval '40 minutes' END, now() - v.hours * interval '1 hour'
FROM (VALUES
  ('0767000009', 'Giường gỗ 1m6 kèm nệm và tab đầu giường', 'Giường tháo rời chở bằng xe ba gác được không chị?', 'Được em, khung bắt ốc nên tháo ra gọn. Chị có sẵn đồ nghề.', 20),
  ('0987000004', 'Giường gỗ 1m6 kèm nệm và tab đầu giường', 'Tab đầu giường có ngăn kéo không ạ?', NULL, 9),
  ('0899000010', 'Máy ảnh Sony A7 III kèm lens 28-70', 'Máy bao nhiêu shot rồi bạn?', 'Khoảng 18.000 shot, bạn qua xem mình mở phần mềm đếm cho coi.', 5),
  ('0909000001', 'Máy ảnh Sony A7 III kèm lens 28-70', 'Máy còn bảo hành không ạ?', NULL, 3),
  ('0905000005', 'Xe đẩy em bé gấp gọn, mái che đỏ', 'Xe này gấp lại có bỏ vừa cốp xe tay ga không chị?', 'Để ngang trên sàn xe được em, bỏ cốp thì không vừa.', 12),
  ('0977000006', 'Đàn guitar acoustic Yamaha', 'Cần đàn có bị cong không bạn?', 'Cần thẳng, mình vừa thay dây tháng trước.', 14)
) AS v(phone, title, body, answer, hours) JOIN users u ON u.phone = v.phone JOIN listings l ON l.title = v.title AND l.seller_id <> u.id;--> statement-breakpoint
INSERT INTO wanted_posts (user_id, title, description, category, max_price, province, district, expires_at, created_at)
SELECT u.id, v.title, v.description, v.category, v.max_price, u.province, u.district, now() + interval '5 years', now() - v.hours * interval '1 hour'
FROM (VALUES
  ('0767000009', 'Cần mua laptop học đồ hoạ, RAM 16GB', 'Mình học năm nhất ngành thiết kế, cần máy chạy được Photoshop và Illustrator. Ưu tiên còn bảo hành.', 'laptop', 14000000, 6),
  ('0938000003', 'Tìm ghế ăn dặm cho bé còn sạch', 'Loại có khay tháo rời, gấp gọn được càng tốt.', 'me-be', 500000, 11),
  ('0977000006', 'Cần tủ lạnh mini cho phòng trọ', 'Dung tích 90 lít trở xuống, chạy êm. Mình tự qua chở.', 'dien-lanh', 1500000, 18),
  ('0899000010', 'Tìm xe đạp đường trường size 52', 'Đã qua sử dụng cũng được, khung nhôm, groupset Shimano.', 'the-thao', 8000000, 27),
  ('0909000001', 'Cần mua kệ sách gỗ 5 tầng', 'Cao khoảng 1m8, màu gỗ sáng cho hợp với bàn làm việc.', 'noi-that', 900000, 33),
  ('0905000005', 'Tìm máy ảnh film cho người mới', 'Máy cơ, đo sáng còn hoạt động. Có kèm lens càng tốt.', 'dien-tu', 3000000, 45),
  ('0868000007', 'Cần chuồng mèo 2 tầng', 'Mình nuôi 2 bé, cần chuồng cao có khay vệ sinh.', 'thu-cung', 700000, 52)
) AS v(phone, title, description, category, max_price, hours) JOIN users u ON u.phone = v.phone;--> statement-breakpoint
UPDATE listings l SET expires_at = now() + interval '5 years' FROM users u WHERE u.id = l.seller_id AND l.status = 'active' AND u.phone IN ('0909000001', '0912000002', '0938000003', '0987000004', '0905000005', '0977000006', '0868000007', '0353000008', '0767000009', '0899000010');
