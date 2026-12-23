<p align="center">
  <img src="apps/mobile/assets/images/icon.png" width="72" alt="Sang Tay logo" />
</p>

<h1 align="center">Sang Tay</h1>
<p align="center"><b>Chợ đồ cũ của người Việt</b> — đăng tin, chat realtime, tin gần bạn và mua bán an toàn qua VNPay / VietQR.<br/>Web (React) · Mobile app (React Native / Expo) · REST + WebSocket API (Node.js / PostgreSQL)</p>

<p align="center">
  <img src="docs/screenshots/web-home.jpg" width="820" alt="Trang chủ web" />
</p>

> **English summary** — *Sang Tay* (“changing hands”) is a full-stack second-hand marketplace built for the Vietnamese market.
> It is a TypeScript monorepo with a **React 19 + Vite + Tailwind v4** web app, a **React Native (Expo SDK 58, expo-router)** mobile app,
> and an **Express 5 + Drizzle ORM + PostgreSQL** API with JWT auth, image upload/processing, **Socket.IO** real-time chat,
> an escrow-style checkout with **VNPay (sandbox)**, **VietQR** bank transfer with automatic reconciliation via bank webhook, and COD,
> price offers in chat, vouchers, seller follows and in-app notifications, plus Google sign-in, Expo push notifications, transactional email (Resend), Cloudinary image storage, Goong Maps “near me” search and Sentry.
> Deployed with Neon (Postgres) + Render (API) + Vercel (web) + EAS Build (Android APK). Types, validation schemas (zod) and design tokens are shared
> across all three apps. The UI was designed in Figma first (design system with light/dark variables) and then implemented.
> Zero-config local setup: the API falls back to **PGlite** (embedded WASM Postgres) when no `DATABASE_URL` is provided, and ships with realistic Vietnamese seed data.

---

## Tính năng

**Người mua**
- Tìm kiếm không dấu (“iphone 14”, “xe may”), lọc theo danh mục, khu vực, khoảng giá, tình trạng, thương hiệu, người bán xác thực, giao hàng; gợi ý khi gõ; sắp xếp theo giá / mới nhất / **gần tôi nhất**
- **Tin gần bạn**: bật định vị → tin trong bán kính 2–30 km, hiển thị khoảng cách; bản đồ khu vực (Goong Maps) ở trang chi tiết
- Trang chi tiết: gallery, thông số theo danh mục, thông tin người bán (đánh giá, đã bán, hoạt động gần nhất), tin tương tự
- Lưu tin yêu thích, chat với người bán (câu hỏi nhanh, đang nhập…, đã xem — realtime), **trả giá ngay trong chat**, **hẹn giờ xem hàng** và lưu vào lịch, gửi ảnh và vị trí
- So sánh tối đa 4 tin cùng danh mục theo giá, tình trạng, thông số và người bán
- **Mua ngay – thanh toán đảm bảo**: trả qua **VNPay** (thẻ ATM/Visa/QR) hoặc **chuyển khoản VietQR** (đơn tự xác nhận khi ngân hàng báo có qua webhook SePay/Casso) hoặc COD; Sang Tay giữ tiền đến khi người mua bấm “Đã nhận hàng”; mã giảm giá, giao tận nơi hoặc hẹn gặp trực tiếp; đơn chưa trả tự huỷ sau 30 phút; đánh giá người bán sau khi hoàn tất
- Đăng nhập bằng **Google**, quên mật khẩu qua **email** (Resend), nhận **push notification** khi có tin nhắn / đơn hàng mới (Expo Notifications)
- **Lưu tìm kiếm** và nhận thông báo khi có tin mới khớp; **hỏi đáp công khai** dưới tin; đăng tin **cần mua** để người bán chào hàng
- Theo dõi người bán, nhận thông báo khi có tin mới hoặc tin đã lưu giảm giá
- Khiếu nại đơn hàng kèm ảnh, theo dõi lịch sử từng đơn và mã vận đơn

**Người bán**
- Đăng / sửa tin với nhiều ảnh (nén & resize bằng sharp, lưu trên **Cloudinary**), thông số gợi ý theo danh mục, chọn địa điểm bằng GPS hoặc gợi ý địa chỉ Goong, gợi ý giá từ các tin tương tự, tự lưu nháp và xem trước
- Quản lý tin: đang hiển thị / hết hạn / đã bán / đã ẩn, lượt xem – lượt lưu – lượt chat, đẩy tin miễn phí mỗi 72 giờ, mua tin ưu tiên, gia hạn 60 ngày; chọn người mua khi đánh dấu đã bán
- Quản lý đơn bán: xác nhận gửi hàng kèm mã vận đơn, trả lời khiếu nại, nhận tiền vào ví khi đơn hoàn tất
- Ví có lịch sử giao dịch và yêu cầu rút tiền

**An toàn & quản trị**
- Giới hạn số lần nhập sai mật khẩu, đổi mật khẩu thì đăng xuất các thiết bị khác, tự xoá tài khoản
- Chặn người dùng, tố cáo tin hoặc tài khoản, đánh giá hai chiều giữa người mua và người bán
- Trang quản trị: xử lý tố cáo, phân xử khiếu nại, duyệt rút tiền và yêu cầu xác thực, khoá tài khoản

**Khác**: giao diện sáng/tối, responsive mobile → desktop, toàn bộ tiếng Việt, định dạng tiền `18.500.000 đ`, thời gian “2 giờ trước”.

## Kiến trúc

```
sangtay/
├── apps/
│   ├── api/       Express 5 · Drizzle ORM · PostgreSQL (Neon)/PGlite · Socket.IO · JWT · sharp + Cloudinary · VNPay · Resend · Sentry · vitest
│   ├── web/       React 19 · Vite · Tailwind CSS v4 · React Router · TanStack Query · MapLibre (Goong) · Google Identity · Sentry
│   └── mobile/    React Native 0.88 · Expo SDK 58 · expo-router · expo-notifications · expo-location · Google Sign-In · Sentry · EAS Build
├── packages/
│   └── shared/    Kiểu dữ liệu, zod schema, danh mục, tỉnh thành, format tiền/thời gian, design tokens (Figma)
├── docs/              DEPLOY.md (hướng dẫn triển khai) · screenshots
├── render.yaml        Blueprint deploy API lên Render
└── docker-compose.yml PostgreSQL 16 + API
```

```mermaid
flowchart LR
  W[Web · React] -- REST /api --> A[API · Express]
  M[Mobile · Expo] -- REST /api --> A
  W <-. Socket.IO .-> A
  M <-. Socket.IO .-> A
  A -- Drizzle ORM --> D[(Neon PostgreSQL / PGlite)]
  A -- sharp --> U[(Cloudinary)]
  A <-- IPN / return --> V[VNPay]
  B[Ngân hàng · SePay webhook] -- báo có --> A
  A -- push --> X[Expo Push]
  A -- email --> R[Resend]
  A -- geocode --> G[Goong]
  S[[packages/shared<br/>types · zod · tokens]] --- W & M & A
```

**Điểm kỹ thuật đáng chú ý**
- **Một nguồn sự thật cho dữ liệu**: zod schema trong `packages/shared` dùng để validate ở API *và* ở form web/mobile; lỗi trả về theo từng trường bằng tiếng Việt.
- **Thanh toán đảm bảo trong transaction** (`SELECT … FOR UPDATE`): khoá tin khi đặt, ghi nhận thanh toán **idempotent** (bảng `payment_events` unique theo provider + mã giao dịch) nên IPN VNPay gọi lại hay webhook ngân hàng gửi trùng đều an toàn; kiểm tra đúng số tiền; hoàn tiền vào ví nếu tiền về sau khi đơn đã huỷ.
- **Đơn hàng không bị treo**: mỗi trạng thái có hạn xử lý (`deadline_at`), tác vụ nền tự huỷ, hoàn tiền hoặc hoàn tất khi quá hạn; mọi thay đổi số dư đi qua sổ giao dịch `wallet_transactions` trong cùng transaction với đơn.
- **Phiên đăng nhập thu hồi được**: JWT mang số phiên bản so với cột `token_version`, tăng khi đổi mật khẩu hoặc xoá tài khoản; kết nối Socket.IO đang mở cũng bị ngắt.
- **Xoá tài khoản là ẩn danh hoá**: gỡ thông tin cá nhân nhưng giữ dòng dữ liệu, nên đơn hàng, đánh giá và tin nhắn của người còn lại không mất.
- **VNPay v2.1.0**: ký HMAC-SHA512 trên tham số đã sắp xếp, xác minh chữ ký ở cả IPN lẫn return URL, mã phản hồi IPN chuẩn (`00/01/02/04/97`); app mobile mở cổng bằng `WebBrowser.openAuthSessionAsync` và nhận kết quả qua deep link `sangtay://`.
- **Vị trí an toàn**: toạ độ tin được làm tròn ~200 m trước khi lưu; khoảng cách tính bằng haversine trong SQL; key Goong REST chỉ nằm ở server.
- **Tìm kiếm tiếng Việt không dấu** bằng cột `search_text` đã bỏ dấu + ILIKE theo từng từ.
- **Realtime** qua Socket.IO với room theo user: tin nhắn mới, đã xem, đang nhập, cập nhật đơn hàng → TanStack Query cập nhật cache tức thì.
- **Chạy không cần cài DB hay tài khoản dịch vụ nào**: không có `DATABASE_URL` → PGlite (Postgres WASM); thiếu key Cloudinary / Resend / VNPay / Goong… thì tự chuyển sang chế độ dự phòng (lưu đĩa, in email ra log, nút mô phỏng thanh toán, toạ độ quận/huyện). `/api/meta` báo tích hợp nào đang bật để web/app ẩn hiện tuỳ chọn tương ứng.
- **Design tokens từ Figma** (màu light/dark, spacing, radius) dùng chung: CSS variables cho web, object JS cho React Native.

## Chạy dự án

Yêu cầu: **Node.js ≥ 22** và **pnpm 10** (`corepack enable`).

```bash
pnpm install
pnpm db:seed      # tạo DB (PGlite) + 10 người dùng, 53 tin đăng có ảnh, hội thoại, đơn hàng mẫu
pnpm dev          # API http://localhost:4000  +  Web http://localhost:5173
```

Mobile app (mở thêm 1 terminal, cài **Expo Go** trên điện thoại, cùng Wi-Fi với máy tính):

```bash
pnpm dev:mobile   # quét QR code bằng Expo Go
```

**Tài khoản demo:** `0909000001` / `sangtay123` (có sẵn ví 50 triệu, tin đăng, tin nhắn, đơn hàng). Mọi tài khoản mẫu khác dùng chung mật khẩu này.

### Dùng PostgreSQL thật

```bash
docker compose up -d db
cp apps/api/.env.example apps/api/.env   # bỏ comment dòng DATABASE_URL
pnpm db:seed && pnpm dev
```

Hoặc chạy cả API trong Docker: `docker compose up --build` rồi `docker compose exec api node dist/seed.js`.

### Lệnh hữu ích

| Lệnh | Mô tả |
|---|---|
| `pnpm test` | Unit test (shared) + integration test API (supertest, PGlite in-memory) |
| `pnpm typecheck` | Kiểm tra kiểu toàn bộ monorepo |
| `pnpm build` | Build API (tsup) và web (Vite) |
| `pnpm --filter @sangtay/api db:generate` | Sinh migration sau khi sửa `schema.ts` |

## Triển khai

Neon (Postgres) · Cloudinary (ảnh) · Render (API + WebSocket, [`render.yaml`](render.yaml)) · Vercel (web, [`apps/web/vercel.json`](apps/web/vercel.json)) · EAS Build (APK, [`apps/mobile/eas.json`](apps/mobile/eas.json)) — từng bước và các key cần lấy (VNPay sandbox, VietQR/SePay, Resend, Sentry, Google OAuth, Goong) xem **[docs/DEPLOY.md](docs/DEPLOY.md)**.

## API chính

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` · `/api/auth/google` | Đăng ký / đăng nhập (SĐT, email hoặc Google ID token) → JWT |
| POST | `/api/auth/forgot-password` · `/reset-password` · `/change-password` · `/push-token` | Quên mật khẩu qua email, đổi mật khẩu, đăng ký Expo push token |
| GET/PATCH/DELETE | `/api/auth/me` | Hồ sơ của tôi, sửa hồ sơ, xoá tài khoản |
| GET | `/api/listings` | Tìm kiếm: `q, category, province, minPrice, maxPrice, condition, shipping, sort (nearest…), lat, lng, radiusKm, page` |
| GET | `/api/listings/home` | Dữ liệu trang chủ (tin ưu tiên, tin mới, tin gần bạn khi có `lat,lng`, số tin theo danh mục) |
| GET/POST/PUT/DELETE | `/api/listings/:id` | Chi tiết, đăng, sửa, xoá tin · `PATCH /:id/status` · `POST /:id/renew` · `POST/DELETE /:id/favorite` |
| GET | `/api/me/listings` · `/api/me/listings/stats` · `/api/me/favorites` | Quản lý tin của tôi |
| GET/POST | `/api/conversations` · `/:id/messages` · `/:id/images` · `/:id/offers` · `/:id/offers/:messageId/respond` · `/:id/meetups` · `/:id/meetups/:messageId` · `/:id/read` | Chat, trả giá, hẹn xem hàng |
| GET | `/api/listings/facets` · `/suggest` · `/price-suggestion` | Số tin theo bộ lọc, gợi ý từ khoá, gợi ý giá |
| GET/POST | `/api/notifications` · `/unread-count` · `/read` · `/:id/read` | Thông báo trong ứng dụng |
| POST/DELETE | `/api/users/:id/follow` | Theo dõi người bán |
| GET/POST/DELETE | `/api/me/saved-searches` · `/api/listings/:id/questions` · `/api/wanted` · `/:id/offers` · `/:id/close` | Tìm kiếm đã lưu, hỏi đáp, tin cần mua |
| POST | `/api/listings/:id/promote` · `/api/wallet/withdrawals` | Mua tin ưu tiên, yêu cầu rút tiền |
| GET/POST | `/api/admin/queue` · `/reports/:id` · `/disputes/:id` · `/withdrawals/:id` · `/verifications/:id` | Quản trị (chỉ `role = admin`) |
| GET | `/api/me/vouchers` · `/api/me/reviews` · `/api/me/following/listings` | Mã giảm giá, đánh giá, tin từ người bán đang theo dõi |
| POST | `/api/orders` · `/:id/vnpay` · `/:id/ship` · `/:id/complete` · `/:id/cancel` · `/:id/dispute` · `/:id/review` | Đơn hàng, khiếu nại, tạo link VNPay |
| GET | `/api/orders/:id/bank-transfer` | Thông tin chuyển khoản + ảnh VietQR |
| GET/POST | `/api/payments/vnpay/ipn` · `/vnpay/return/web` · `/vnpay/return/app/:to` · `/bank-webhook` | Callback VNPay, webhook ngân hàng (SePay/Casso) |
| GET | `/api/geo/autocomplete` · `/place/:id` · `/reverse` | Proxy Goong Maps (gợi ý địa chỉ, toạ độ) |
| POST | `/api/uploads` | Upload tối đa 12 ảnh (multipart `files`) |

Sự kiện Socket.IO: `message:new`, `conversation:read`, `typing`, `order:new`, `order:updated`, `offer:updated`, `notification:new`.

## Ảnh màn hình

| Tìm kiếm | Chi tiết tin |
|---|---|
| ![](docs/screenshots/web-search.jpg) | ![](docs/screenshots/web-detail.jpg) |

| Cần mua | Chat realtime |
|---|---|
| ![](docs/screenshots/web-wanted.jpg) | ![](docs/screenshots/web-chat.jpg) |

**Mobile app (Expo)**

![](docs/screenshots/mobile-1.jpg)
![](docs/screenshots/mobile-2.jpg)

## Hướng phát triển

- Thêm MoMo / ZaloPay; payout tự động cho người bán
- Đăng nhập OTP qua SMS (eSMS) và Zalo
- Tìm kiếm full-text (Postgres `unaccent` + `pg_trgm` hoặc Meilisearch), PostGIS cho truy vấn vị trí lớn
- Kiểm duyệt ảnh / tin đăng tự động

## Ghi chú

- Ảnh sản phẩm mẫu là **ảnh thật có giấy phép mở** từ Wikimedia Commons (CC BY / CC BY-SA / CC0) và Unsplash, ghi nguồn đầy đủ trong [`apps/api/seed-assets/CREDITS.md`](apps/api/seed-assets/CREDITS.md).
- Thiết kế UI/UX được làm trên Figma trước (design system, light/dark, web + mobile) rồi hiện thực hoá.
- Đây là dự án cá nhân phục vụ học tập / portfolio, không phải sản phẩm thương mại.
