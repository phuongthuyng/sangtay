<p align="center"><img src="apps/web/public/favicon.svg" width="64" alt="Sang Tay" /></p>
<h1 align="center">Sang Tay</h1>
<p align="center">Chợ đồ cũ: đăng tin, chat, trả giá và mua bán có giữ tiền hộ.</p>
<p align="center">
  <a href="https://sangtay.me"><b>sangtay.me</b></a> ·
  <a href="docs/demo/sang-tay.mp4"><b>Video demo (3,5 phút)</b></a>
</p>
<p align="center">
  <a href="https://github.com/phuongthuyng/sang-tay/actions/workflows/ci.yml"><img src="https://github.com/phuongthuyng/sang-tay/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

[![Người mua và người bán chat, trả giá theo thời gian thực](docs/demo/preview.gif)](docs/demo/sang-tay.mp4)

> **English** – Sang Tay is a full-stack second-hand marketplace for Vietnam: listings, accent-insensitive search, real-time chat with price offers, escrow-style orders, a wallet ledger, disputes and an admin console. TypeScript monorepo with React 19, Express 5, PostgreSQL and Socket.IO. [Live site](https://sangtay.me) · [3.5-minute demo](docs/demo/sang-tay.mp4)

**Tài khoản dùng thử:** `0909000001` / `sangtay123`. API chạy trên gói miễn phí nên lần mở đầu có thể mất khoảng một phút. Thanh toán và vận chuyển trên bản demo là mô phỏng, không có tiền thật: thẻ dùng OTP `123456`, người bán mẫu tự gửi hàng sau vài phút và trang đơn có nút tua hành trình.

## Tính năng

| Vai trò | Làm được gì |
|---|---|
| **Khách** | Tìm không dấu, lọc theo khu vực, giá, tình trạng, thương hiệu, tìm quanh vị trí hiện tại, so sánh tối đa 4 tin |
| **Người mua** | Chat, trả giá, hẹn xem hàng, lưu tìm kiếm và nhận báo tin mới, đăng tin cần mua, đặt hàng, khiếu nại, đánh giá |
| **Người bán** | Đăng tin nhiều ảnh có gợi ý giá và tự lưu nháp, đẩy tin, quản lý đơn bán, ví và yêu cầu rút tiền |
| **Quản trị** | Xử lý tố cáo, phân xử khiếu nại, duyệt rút tiền và xác thực người bán, khoá tài khoản |

Đăng nhập bằng mật khẩu hoặc Google, quên mật khẩu qua email. Giao diện sáng và tối, dùng được từ điện thoại đến máy tính.

## Ảnh màn hình

| Trang chủ | Tìm kiếm |
|---|---|
| ![Trang chủ](docs/screenshots/web-home.jpg) | ![Tìm kiếm](docs/screenshots/web-search.jpg) |
| **Chi tiết tin** | **Chat** |
| ![Chi tiết tin](docs/screenshots/web-detail.jpg) | ![Chat](docs/screenshots/web-chat.jpg) |

## Kiến trúc

![Sơ đồ kiến trúc](docs/diagrams/architecture.png)

| Phần | Công nghệ |
|---|---|
| Web | React 19, Vite, Tailwind CSS 4, React Router, TanStack Query |
| API | Express 5, Drizzle ORM, PostgreSQL, Socket.IO, zod, sharp |
| Dịch vụ | Neon, Render, Vercel, Cloudinary, Resend, Google Identity |
| Kiểm thử, CI/CD | Vitest, Supertest, GitHub Actions |

```
apps/api          REST API, Socket.IO, tác vụ nền, migration, dữ liệu mẫu
apps/web          Giao diện web
packages/shared   Kiểu dữ liệu, schema zod và hàm định dạng dùng chung
docs              Sơ đồ (mở bằng draw.io), ảnh, video
```

### Đơn hàng và dòng tiền

![Vòng đời đơn hàng](docs/diagrams/order-flow.png)

### Cơ sở dữ liệu

![Các bảng chính](docs/diagrams/database.png)

## Các quyết định kỹ thuật

- **Tiền và đơn hàng đi cùng một transaction.** Mỗi bước khoá dòng đơn hàng trước khi đổi trạng thái, mọi thay đổi số dư đều ghi vào `wallet_transactions`. Bấm hai lần hoặc hai người cùng mua một món thì chỉ một lệnh thành công.
- **Thông báo thanh toán gửi trùng không cộng tiền hai lần.** `payment_events` có khoá duy nhất theo nhà cung cấp và mã giao dịch. Tiền về sau khi đơn đã huỷ thì hoàn vào ví.
- **Đơn không bị treo.** Mỗi trạng thái có hạn xử lý, tác vụ nền tự huỷ, hoàn tiền hoặc hoàn tất khi quá hạn.
- **Vận đơn là một chuỗi sự kiện có giờ.** Phí giao do máy chủ tính theo vùng và loại hàng. Hành trình được lên lịch lúc tạo vận đơn, nên tiền chỉ tự giải ngân sau khi hàng đã giao. Nối hãng vận chuyển thật thì thay phần lên lịch bằng webhook.
- **Phiên đăng nhập thu hồi được.** JWT mang số phiên bản, đổi mật khẩu hoặc khoá tài khoản thì token cũ và kết nối Socket.IO đang mở mất hiệu lực.
- **Một schema cho cả hai phía.** zod trong `packages/shared` kiểm tra dữ liệu ở API và ở form trên web.
- **Chạy được khi chưa có dịch vụ ngoài.** Không có `DATABASE_URL` thì dùng PGlite, thiếu khoá của dịch vụ nào thì tính năng đó có phương án dự phòng hoặc tự ẩn.

**Bảo mật:** giới hạn số lần đăng nhập và số lượt ghi, kiểm tra quyền ở từng API, link đặt lại mật khẩu dùng một lần, xác minh chữ ký VNPay và khoá webhook, CSP cùng các security header, toạ độ tin được làm tròn trước khi lưu.

## Chạy dự án

Cần Node.js 22 trở lên và pnpm 10.

```bash
pnpm install
pnpm db:seed    # 10 người dùng, 53 tin đăng, hội thoại và đơn hàng mẫu
pnpm dev        # web http://localhost:5173, API http://localhost:4000
```

Mặc định dùng PGlite nên không cần cài database. Để dùng PostgreSQL: chạy `docker compose up -d db`, chép `apps/api/.env.example` thành `apps/api/.env` và bật dòng `DATABASE_URL`.

| Lệnh | Việc |
|---|---|
| `pnpm test` | 104 test: nghiệp vụ, phân quyền, thanh toán, thao tác đồng thời |
| `pnpm typecheck` | Kiểm tra kiểu toàn bộ monorepo |
| `pnpm build` | Build API và web |

Ảnh sản phẩm mẫu lấy từ Wikimedia Commons và Unsplash, ghi nguồn trong [CREDITS.txt](apps/api/seed-assets/CREDITS.txt).
