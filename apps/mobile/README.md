# Sang Tay — Mobile app (Expo)

App iOS/Android viết bằng **React Native + Expo SDK 58 + expo-router**, dùng chung API, kiểu dữ liệu và design token với bản web qua `@sangtay/shared`.

## Chạy thử

```bash
# ở thư mục gốc monorepo
pnpm dev:api          # API phải chạy trước (cổng 4000)
pnpm dev:mobile       # mở Expo Dev Server → quét QR bằng app Expo Go
```

- Điện thoại và máy tính cần **cùng mạng Wi-Fi**. App tự lấy IP máy dev từ Expo để gọi API `http://<ip>:4000`.
- Muốn trỏ tới API khác: tạo `apps/mobile/.env` với `EXPO_PUBLIC_API_URL=https://api.example.com`.
- Nhấn `w` trong terminal Expo để mở bản web của app.
- Tài khoản demo: **0909000001 / sangtay123**.

## Màn hình

| Tab / route | Nội dung |
|---|---|
| `(tabs)/index` | Trang chủ: tìm kiếm, banner, danh mục, tin ưu tiên, tin mới + lọc nhanh |
| `(tabs)/manage` | Quản lý tin: thống kê, tab trạng thái, sửa / đẩy / ẩn / xoá tin |
| `(tabs)/post` | Đăng tin & sửa tin: chọn ảnh (expo-image-picker), danh mục, thông số theo danh mục, giá, khu vực |
| `(tabs)/chat` | Danh sách hội thoại, số tin chưa đọc |
| `(tabs)/account` | Tài khoản, số dư ví, đơn hàng, tin đã lưu, đăng xuất |
| `search` | Kết quả tìm kiếm: cuộn vô hạn, lưới/danh sách, bộ lọc dạng bottom sheet |
| `listing/[id]` | Chi tiết tin: gallery vuốt, người bán, câu hỏi nhanh, tin tương tự, Chat / Mua ngay |
| `chat/[id]` | Hội thoại realtime (Socket.IO): đang nhập…, đã xem, gợi ý trả lời |
| `checkout/[id]` | Thanh toán đảm bảo: ví Sang Tay / chuyển khoản / COD |
| `orders`, `saved`, `login` | Đơn mua – đơn bán, tin đã lưu, đăng nhập / đăng ký |

## Build bản cài đặt

Dùng [EAS Build](https://docs.expo.dev/build/introduction/): `npm i -g eas-cli && eas build -p android --profile preview` (cần tài khoản Expo miễn phí).
