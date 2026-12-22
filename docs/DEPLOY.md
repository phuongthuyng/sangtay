# Triển khai Sang Tay

Tất cả dịch vụ dưới đây đều có gói miễn phí. Mỗi tích hợp là **tuỳ chọn**: thiếu biến môi trường nào thì tính năng đó tự tắt
hoặc chuyển sang chế độ dự phòng, nên bạn có thể deploy từng bước.

| Thành phần | Dịch vụ | Thiếu cấu hình thì sao |
|---|---|---|
| Database | **Neon** (PostgreSQL serverless) | PGlite trên đĩa (mất khi redeploy) |
| Ảnh | **Cloudinary** (lưu + nén `f_auto,q_auto`) | Lưu trên đĩa server |
| API + WebSocket | **Render** (Docker) | — |
| Website | **Vercel** | — |
| App Android | **Expo EAS Build** → file APK | — |
| Thanh toán thẻ | **VNPay sandbox** | Ẩn lựa chọn VNPay (hoặc dùng nút mô phỏng) |
| Chuyển khoản | **VietQR** + webhook **SePay/Casso** | Ẩn lựa chọn chuyển khoản |
| Push | **Expo Notifications** (FCM) | Chỉ có thông báo realtime trong app |
| Email | **Resend** | In email ra log |
| Theo dõi lỗi | **Sentry** (API, web, app) | Không gửi |
| Đăng nhập Google | **Google OAuth** | Ẩn nút Google |
| Bản đồ | **Goong Maps** | Toạ độ trung tâm quận/huyện + bản đồ OpenStreetMap |

Thứ tự khuyến nghị: Neon → Cloudinary → seed dữ liệu → Render → Vercel → các tích hợp còn lại → EAS.

---

## 1. Neon (PostgreSQL)

1. Tạo project tại <https://console.neon.tech> (region **Singapore** cho gần Việt Nam).
2. **Connection string** → bật **Pooled connection** → copy chuỗi dạng
   `postgresql://user:pass@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
3. Đây là `DATABASE_URL`. API tự chạy migration (Drizzle) khi khởi động.

## 2. Cloudinary

1. Đăng ký <https://cloudinary.com> → Dashboard → copy **API environment variable**: `cloudinary://KEY:SECRET@CLOUD_NAME`.
2. Đặt vào `CLOUDINARY_URL`. Ảnh người dùng tải lên được resize ≤ 1600px bằng sharp rồi upload có chữ ký; URL trả về có `f_auto,q_auto`.

## 3. Seed dữ liệu mẫu (tự động)

`render.yaml` đặt sẵn `SEED_ON_EMPTY=true`: lần khởi động đầu tiên, nếu database còn trống thì API tự tạo bảng và nạp dữ liệu mẫu
(10 người dùng, 53 tin, hội thoại, đơn hàng). Những lần khởi động sau không nạp lại. Muốn **reset** dữ liệu mẫu thì chạy tay trên máy bạn:

```bash
cd apps/api
DATABASE_URL="<neon pooled url>" CLOUDINARY_URL="cloudinary://..." pnpm db:seed
```

Không có Cloudinary, ảnh mẫu được phục vụ thẳng từ image Docker qua `/uploads/seed/…` (vẫn hiển thị bình thường).
Ảnh mẫu trong `apps/api/seed-assets/` được đẩy lên Cloudinary với `public_id` cố định (chạy lại không bị trùng).
Nguồn & giấy phép ảnh: [`apps/api/seed-assets/CREDITS.md`](../apps/api/seed-assets/CREDITS.md).

## 4. Render (API + Socket.IO)

1. Render → **New → Blueprint** → chọn repo → Render đọc [`render.yaml`](../render.yaml) (Docker, region Singapore, health check `/api/health`).
2. Điền các biến `sync: false` (xem [`apps/api/.env.example`](../apps/api/.env.example)). Tối thiểu:
   - `DATABASE_URL`, `CLOUDINARY_URL`
   - `PUBLIC_API_URL=https://sangtay-api.onrender.com`
   - `WEB_URL=https://<ten-du-an>.vercel.app`
   - `CORS_ORIGINS=https://<ten-du-an>.vercel.app,https://*.vercel.app`
3. WebSocket chạy chung cổng HTTP, Render hỗ trợ sẵn. Gói free sẽ “ngủ” sau 15 phút không có request, lần đầu gọi lại mất ~30–50 giây.

## 5. Vercel (website)

1. Vercel → **Add New → Project** → chọn repo → **Root Directory: `apps/web`** (Vercel đọc [`apps/web/vercel.json`](../apps/web/vercel.json): cài bằng pnpm ở gốc monorepo, SPA rewrite, cache `assets/`).
2. Environment Variables:
   - `VITE_API_URL=https://sangtay-api.onrender.com`
   - `VITE_GOOGLE_CLIENT_ID=` (bước 10)
   - `VITE_SENTRY_DSN=` (bước 9)
   - `VITE_GOONG_MAPTILES_KEY=` (bước 11, key **Maptiles**, khác key REST)

## 6. VNPay sandbox

1. Đăng ký merchant test: <https://sandbox.vnpayment.vn/devreg/> → email trả về `vnp_TmnCode`, `vnp_HashSecret`.
2. Đặt `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` trên Render.
3. Khai báo **IPN URL** trong trang quản trị sandbox (hoặc gửi cho VNPay): `https://sangtay-api.onrender.com/api/payments/vnpay/ipn`.
4. Thẻ test (ngân hàng NCB): `9704198526191432198` · NGUYEN VAN A · 07/15 · OTP `123456`.

Luồng: tạo đơn → `POST /api/orders/:id/vnpay` trả `payUrl` (ký HMAC-SHA512) → người dùng thanh toán → VNPay gọi **IPN** (nguồn sự thật, idempotent)
và redirect về `/api/payments/vnpay/return/web|app` → web/app hiển thị kết quả. Đơn chưa thanh toán tự huỷ sau 30 phút; tiền về muộn được hoàn vào ví người mua.

## 7. VietQR + đối soát tự động

1. Điền tài khoản nhận tiền: `VIETQR_BANK_ID` (ví dụ `MB`, `VCB`, `TCB` hoặc BIN `970422`), `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME`.
   Mã QR lấy từ `img.vietqr.io`, có sẵn số tiền + nội dung `ST12345678` (mã đơn).
2. Tự xác nhận khi tiền về: tạo tài khoản **SePay** (<https://sepay.vn>) hoặc **Casso**, liên kết tài khoản ngân hàng, thêm webhook:
   - URL: `https://sangtay-api.onrender.com/api/payments/bank-webhook`
   - Kiểu xác thực **API Key** → giá trị đặt vào `BANK_WEBHOOK_KEY` (header `Authorization: Apikey <key>`).
   API tìm mã `ST########` trong nội dung, kiểm tra đúng số tiền rồi chuyển đơn sang “đã thanh toán”.

> Khi chưa cấu hình đủ VNPay **và** VietQR, web/app hiện nút **“Mô phỏng đã thanh toán”** để demo. Tắt hẳn: `DEMO_PAYMENTS=false`.

## 8. Resend (email)

1. <https://resend.com> → API Keys → tạo key → `RESEND_API_KEY`.
2. Chưa có tên miền: dùng `MAIL_FROM=Sang Tay <onboarding@resend.dev>` (chỉ gửi được tới email chủ tài khoản Resend).
   Có tên miền: Domains → thêm & xác minh DNS (SPF/DKIM) → `MAIL_FROM=Sang Tay <no-reply@ten-mien.vn>`.
3. Email được gửi: đặt lại mật khẩu (link hết hạn 30 phút) và thông báo đơn hàng (đơn mới, đã thanh toán, đã gửi, hoàn tất, huỷ).

## 9. Sentry

Tạo 3 project trong cùng organization: **Node/Express** (`SENTRY_DSN` trên Render), **React** (`VITE_SENTRY_DSN` trên Vercel),
**React Native** (`EXPO_PUBLIC_SENTRY_DSN` khi build EAS). Muốn stacktrace app đọc được: thêm `SENTRY_AUTH_TOKEN` (secret trên EAS),
`SENTRY_ORG`, `SENTRY_PROJECT` và đặt `SENTRY_DISABLE_AUTO_UPLOAD=false` trong `eas.json`.

## 10. Google OAuth

Google Cloud Console → APIs & Services → **OAuth consent screen** (External) → **Credentials**:
1. **Web application**: Authorized JavaScript origins = `http://localhost:5173`, `https://<ten-du-an>.vercel.app`.
   Client ID này dùng cho `VITE_GOOGLE_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` và `GOOGLE_CLIENT_IDS` (API).
2. **Android**: package `vn.sangtay.app`, SHA-1 lấy bằng `npx eas-cli credentials -p android` (keystore do EAS quản lý).
   Không cần đưa Android client ID vào code — Google chỉ dùng nó để xác minh app.

API xác minh ID token bằng `google-auth-library`, tự liên kết với tài khoản có cùng email (email đã xác minh), hoặc tạo tài khoản mới.

## 11. Goong Maps

<https://account.goong.io> → tạo 2 key:
- **API key** (REST: geocode, autocomplete, reverse) → `GOONG_API_KEY` trên Render (key không lộ ra trình duyệt, web/app gọi qua `/api/geo/*`).
- **Maptiles key** → `VITE_GOONG_MAPTILES_KEY` trên Vercel (bản đồ MapLibre ở trang chi tiết tin).

Toạ độ tin đăng được làm tròn ~200 m trước khi lưu để không lộ địa chỉ chính xác. “Tin gần bạn” tính khoảng cách bằng công thức haversine ngay trong SQL.

## 12. App Android (EAS Build → APK)

```bash
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest init                    # tạo projectId → đặt EAS_PROJECT_ID
npx eas-cli@latest env:create --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value <web client id> --environment preview
npx eas-cli@latest env:create --name EXPO_PUBLIC_SENTRY_DSN --value <dsn> --environment preview
# Push Android cần Firebase: tạo app Android vn.sangtay.app trong Firebase → tải google-services.json
npx eas-cli@latest env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment preview
npx eas-cli@latest credentials -p android   # upload FCM V1 service account key (cho Expo push)
npx eas-cli@latest build -p android --profile preview
```

`EXPO_PUBLIC_API_URL` đặt sẵn trong `eas.json` (sửa nếu URL Render của bạn khác). Profile `preview` trong [`apps/mobile/eas.json`](../apps/mobile/eas.json) tạo file **.apk** cài trực tiếp (gửi link tải kèm CV).
Đăng nhập Google, push và Sentry là module native nên **không chạy trong Expo Go**, chỉ chạy trong bản build EAS.
