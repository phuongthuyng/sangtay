/**
 * Dữ liệu mẫu cho bản demo — người bán, tin đăng, hội thoại, đơn hàng, đánh giá.
 * Ảnh sản phẩm là ảnh chụp thật có giấy phép mở (seed-assets/listings, nguồn trong seed-assets/CREDITS.md).
 */
export interface SeedUser {
  key: string; name: string; phone: string; email?: string; province: string; district: string;
  bio?: string; verified?: boolean; avatarColor: string; joinedDaysAgo: number;
}

export const DEMO_PASSWORD = 'sangtay123';

export const USERS: SeedUser[] = [
  { key: 'anh', name: 'Nguyễn Minh Anh', phone: '0909000001', email: 'demo@sangtay.vn', province: 'TP.HCM', district: 'Quận 7', bio: 'Tài khoản demo — dọn nhà nên pass lại đồ còn tốt.', verified: true, avatarColor: '#ff5a1f', joinedDaysAgo: 420 },
  { key: 'hung', name: 'Trần Quốc Hùng', phone: '0912000002', province: 'Hà Nội', district: 'Cầu Giấy', bio: 'Chuyên đồ công nghệ cũ chính hãng, bảo hành 1 đổi 1 trong 7 ngày.', verified: true, avatarColor: '#2e90fa', joinedDaysAgo: 980 },
  { key: 'lan', name: 'Lê Thị Lan', phone: '0938000003', province: 'TP.HCM', district: 'Bình Thạnh', bio: 'Mẹ bỉm sữa thanh lý đồ cho bé.', verified: true, avatarColor: '#12b76a', joinedDaysAgo: 365 },
  { key: 'tuan', name: 'Phạm Anh Tuấn', phone: '0987000004', province: 'Đà Nẵng', district: 'Hải Châu', bio: 'Mua bán xe máy, ô tô cũ uy tín tại Đà Nẵng.', verified: true, avatarColor: '#7a5af8', joinedDaysAgo: 1500 },
  { key: 'mai', name: 'Võ Ngọc Mai', phone: '0905000005', province: 'TP.HCM', district: 'Quận 3', bio: 'Thời trang si tuyển, đồ hiệu pass lại giá mềm.', avatarColor: '#ee46bc', joinedDaysAgo: 210 },
  { key: 'khoa', name: 'Đặng Minh Khoa', phone: '0977000006', province: 'Hà Nội', district: 'Đống Đa', bio: 'Sinh viên năm cuối, thanh lý đồ trước khi về quê.', avatarColor: '#f79009', joinedDaysAgo: 60 },
  { key: 'thao', name: 'Bùi Phương Thảo', phone: '0868000007', province: 'Cần Thơ', district: 'Ninh Kiều', bio: 'Yêu chó mèo, tìm nhà mới cho các bé.', verified: true, avatarColor: '#06aed4', joinedDaysAgo: 700 },
  { key: 'duc', name: 'Hoàng Văn Đức', phone: '0353000008', province: 'Bình Dương', district: 'Thủ Dầu Một', bio: 'Đồ điện lạnh cũ, bao lắp đặt khu vực Bình Dương – Thủ Đức.', avatarColor: '#667085', joinedDaysAgo: 1100 },
  { key: 'vy', name: 'Ngô Tường Vy', phone: '0767000009', province: 'TP.HCM', district: 'TP. Thủ Đức', avatarColor: '#d92d20', joinedDaysAgo: 30 },
  { key: 'son', name: 'Lý Thanh Sơn', phone: '0899000010', province: 'Hải Phòng', district: 'Lê Chân', bio: 'Đam mê thể thao, xe đạp, guitar.', avatarColor: '#039855', joinedDaysAgo: 540 },
];

export interface SeedListing {
  seller: string; category: string; title: string; price: number; condition: 'new' | 'like_new' | 'good' | 'fair';
  /** icon Lucide dùng để vẽ ảnh minh hoạ; có thể nhiều icon → nhiều ảnh */
  icons: string[];
  attrs?: Record<string, string>; desc: string; negotiable?: boolean; priority?: boolean; shipping?: boolean;
  hoursAgo: number; views?: number; status?: 'active' | 'sold' | 'hidden'; district?: string;
}

export const LISTINGS: SeedListing[] = [
  // Điện thoại
  { seller: 'hung', category: 'dien-thoai', title: 'iPhone 14 Pro Max 256GB tím, pin 89%', price: 18_500_000, condition: 'like_new', icons: ['smartphone', 'smartphone', 'tablet-smartphone'], attrs: { 'Hãng': 'Apple', 'Dòng máy': 'iPhone 14 Pro Max', 'Dung lượng': '256GB', 'Màu sắc': 'Tím', 'Bảo hành': 'Còn 3 tháng' }, desc: 'Máy quốc tế VN/A, zin nguyên bản chưa sửa chữa. Pin 89%, Face ID nhạy, màn đẹp không ám. Tặng kèm ốp + cường lực. Bảo hành 1 đổi 1 trong 7 ngày tại shop.', priority: true, shipping: true, hoursAgo: 2, views: 312 },
  { seller: 'khoa', category: 'dien-thoai', title: 'Samsung Galaxy S23 Ultra 512GB đen', price: 15_900_000, condition: 'good', icons: ['smartphone', 'smartphone'], attrs: { 'Hãng': 'Samsung', 'Dòng máy': 'Galaxy S23 Ultra', 'Dung lượng': '512GB', 'Màu sắc': 'Đen' }, desc: 'Dùng kỹ, có 1 vết xước nhỏ ở viền, màn hình không lỗi. Bút S-Pen đầy đủ. Ra đi vì đổi sang iPhone. Có giao lưu nhẹ.', negotiable: true, shipping: true, hoursAgo: 5, views: 128 },
  { seller: 'anh', category: 'dien-thoai', title: 'iPhone 12 128GB xanh dương, máy zin', price: 7_200_000, condition: 'good', icons: ['smartphone'], attrs: { 'Hãng': 'Apple', 'Dòng máy': 'iPhone 12', 'Dung lượng': '128GB', 'Màu sắc': 'Xanh dương' }, desc: 'Máy chính chủ dùng từ mới, pin 81%. Ngoại hình 95%, có sạc zin đi kèm. Giao dịch trực tiếp Quận 7 hoặc ship COD toàn quốc.', shipping: true, hoursAgo: 26, views: 96 },
  { seller: 'hung', category: 'dien-thoai', title: 'iPad Air 5 M1 64GB WiFi xám', price: 9_800_000, condition: 'like_new', icons: ['tablet', 'tablet'], attrs: { 'Hãng': 'Apple', 'Dòng máy': 'iPad Air 5', 'Dung lượng': '64GB', 'Kết nối': 'WiFi' }, desc: 'Máy đẹp 99%, ít dùng, pin 96%. Fullbox, còn bảo hành Apple 4 tháng. Phù hợp học online, vẽ, ghi chú.', priority: true, shipping: true, hoursAgo: 8, views: 204 },
  { seller: 'vy', category: 'dien-thoai', title: 'Xiaomi Redmi Note 13 Pro 8/256GB', price: 4_300_000, condition: 'like_new', icons: ['smartphone'], attrs: { 'Hãng': 'Xiaomi', 'Dung lượng': '256GB', 'RAM': '8GB' }, desc: 'Mua được 3 tháng, còn bảo hành chính hãng. Camera 200MP chụp rất nét, sạc nhanh 67W. Fullbox.', shipping: true, hoursAgo: 49, views: 57 },
  // Laptop
  { seller: 'hung', category: 'laptop', title: 'MacBook Air M2 13" 8/256GB Midnight', price: 17_900_000, condition: 'like_new', icons: ['laptop', 'laptop', 'keyboard'], attrs: { 'Hãng': 'Apple', 'CPU': 'Apple M2', 'RAM': '8GB', 'Ổ cứng': '256GB SSD', 'Màn hình': '13.6 inch' }, desc: 'Sạc 42 lần, ngoại hình như mới, không cấn móp. Máy chạy mượt, pin trâu cả ngày. Kèm sạc zin 30W.', priority: true, shipping: true, hoursAgo: 3, views: 276 },
  { seller: 'khoa', category: 'laptop', title: 'Laptop Dell XPS 13 9310 i7 16GB', price: 13_500_000, condition: 'good', icons: ['laptop', 'laptop'], attrs: { 'Hãng': 'Dell', 'CPU': 'Core i7-1185G7', 'RAM': '16GB', 'Ổ cứng': '512GB SSD' }, desc: 'Máy văn phòng, lập trình rất ổn. Màn 4K cảm ứng, bàn phím còn đẹp. Pin còn khoảng 5 tiếng. Bán vì lên đời.', negotiable: true, hoursAgo: 20, views: 88 },
  { seller: 'son', category: 'laptop', title: 'ASUS TUF Gaming F15 RTX 3050', price: 11_200_000, condition: 'good', icons: ['laptop', 'mouse'], attrs: { 'Hãng': 'ASUS', 'CPU': 'Core i5-11400H', 'GPU': 'RTX 3050 4GB', 'RAM': '16GB' }, desc: 'Chiến game mượt Valorant, LOL, GTA V. Đã vệ sinh, thay keo tản nhiệt. Tặng chuột gaming.', shipping: true, hoursAgo: 70, views: 143 },
  { seller: 'anh', category: 'laptop', title: 'Màn hình LG 27" 4K UltraFine IPS', price: 5_400_000, condition: 'like_new', icons: ['monitor'], attrs: { 'Hãng': 'LG', 'Kích thước': '27 inch', 'Độ phân giải': '4K' }, desc: 'Màn hình đồ hoạ chuẩn màu, không điểm chết. Có cổng USB-C sạc laptop 60W. Còn hộp.', shipping: true, hoursAgo: 30, views: 64 },
  // Xe máy
  { seller: 'tuan', category: 'xe-may', title: 'Honda Vision 2022 trắng, biển 43', price: 28_900_000, condition: 'good', icons: ['motorbike', 'motorbike'], attrs: { 'Hãng': 'Honda', 'Dòng xe': 'Vision', 'Năm đăng ký': '2022', 'Số km đã đi': '8.500 km', 'Biển số': '43 – Đà Nẵng' }, desc: 'Xe chính chủ, một đời chủ, máy móc nguyên zin. Bảo dưỡng định kỳ tại Head. Giấy tờ đầy đủ, hỗ trợ sang tên.', priority: true, hoursAgo: 4, views: 389 },
  { seller: 'tuan', category: 'xe-may', title: 'Yamaha Exciter 155 VVA 2023 xanh GP', price: 42_500_000, condition: 'like_new', icons: ['motorbike', 'motorbike'], attrs: { 'Hãng': 'Yamaha', 'Dòng xe': 'Exciter 155', 'Năm đăng ký': '2023', 'Số km đã đi': '3.200 km' }, desc: 'Xe đi lướt, như mới. Còn bảo hành hãng. Tặng kèm mũ bảo hiểm. Bao test thoải mái.', negotiable: true, hoursAgo: 28, views: 211 },
  { seller: 'vy', category: 'xe-may', title: 'Honda Air Blade 125 2020 đen nhám', price: 31_000_000, condition: 'good', icons: ['motorbike'], attrs: { 'Hãng': 'Honda', 'Dòng xe': 'Air Blade 125', 'Năm đăng ký': '2020' }, desc: 'Xe nữ đi, giữ gìn kỹ, máy êm. Bán để mua xe điện. Biển số TP.HCM, giấy tờ chính chủ.', hoursAgo: 55, views: 120 },
  { seller: 'khoa', category: 'xe-may', title: 'Xe điện VinFast Evo200 Lite', price: 14_500_000, condition: 'like_new', icons: ['motorbike'], attrs: { 'Hãng': 'VinFast', 'Quãng đường/lần sạc': '200 km' }, desc: 'Xe mua 8 tháng, pin thuê bao. Không cần bằng lái, phù hợp học sinh – sinh viên. Đi êm, tiết kiệm.', hoursAgo: 96, views: 77 },
  // Ô tô
  { seller: 'tuan', category: 'o-to', title: 'Toyota Vios 1.5G 2019 bạc, odo 6 vạn', price: 415_000_000, condition: 'good', icons: ['car', 'car-front'], attrs: { 'Hãng': 'Toyota', 'Dòng xe': 'Vios 1.5G', 'Năm sản xuất': '2019', 'Hộp số': 'Tự động', 'Số km': '60.000 km', 'Nhiên liệu': 'Xăng' }, desc: 'Xe gia đình, không kinh doanh dịch vụ, không đâm đụng ngập nước. Bảo dưỡng chính hãng đầy đủ, lốp mới thay.', negotiable: true, priority: true, hoursAgo: 10, views: 534 },
  { seller: 'hung', category: 'o-to', title: 'Mazda CX-5 2.0 Premium 2021 trắng', price: 735_000_000, condition: 'good', icons: ['car', 'car-front'], attrs: { 'Hãng': 'Mazda', 'Dòng xe': 'CX-5 2.0 Premium', 'Năm sản xuất': '2021', 'Hộp số': 'Tự động', 'Số km': '35.000 km' }, desc: 'Một chủ từ đầu, nội thất da còn mới, cam 360. Có hỗ trợ ngân hàng 70%.', negotiable: true, hoursAgo: 75, views: 401 },
  // Bất động sản
  { seller: 'vy', category: 'bat-dong-san', title: 'Cho thuê phòng trọ 25m² gần ĐH Quốc gia', price: 3_200_000, condition: 'good', icons: ['house', 'bed-double', 'key-round'], attrs: { 'Loại hình': 'Phòng trọ', 'Diện tích': '25 m²', 'Nội thất': 'Đầy đủ', 'Giờ giấc': 'Tự do' }, desc: 'Phòng có gác, máy lạnh, nóng lạnh, kệ bếp. Giờ giấc tự do, có bảo vệ, chỗ để xe rộng. Điện 3.8k/số, nước 100k/người.', hoursAgo: 6, views: 233 },
  { seller: 'anh', category: 'bat-dong-san', title: 'Sang nhượng căn hộ studio 35m² Q7 full nội thất', price: 7_500_000, condition: 'like_new', icons: ['building-2', 'bed-double', 'sofa'], attrs: { 'Loại hình': 'Căn hộ dịch vụ', 'Diện tích': '35 m²', 'Nội thất': 'Đầy đủ' }, desc: 'Giá thuê/tháng, hợp đồng còn 8 tháng. View hồ bơi, có ban công, gần Lotte Mart Q7. Có thể dọn vào ngay.', negotiable: true, priority: true, hoursAgo: 14, views: 198 },
  { seller: 'son', category: 'bat-dong-san', title: 'Phòng trọ mới xây 20m² Lê Chân, có ban công', price: 2_500_000, condition: 'new', icons: ['house', 'key-round'], attrs: { 'Loại hình': 'Phòng trọ', 'Diện tích': '20 m²' }, desc: 'Phòng mới 100%, khép kín, cửa vân tay. Gần chợ, trường học. Ưu tiên người đi làm, sinh viên.', hoursAgo: 120, views: 61 },
  // Điện tử
  { seller: 'khoa', category: 'dien-tu', title: 'Máy ảnh Sony A7 III kèm lens 28-70', price: 23_500_000, condition: 'good', icons: ['camera', 'aperture'], attrs: { 'Hãng': 'Sony', 'Shot count': '18.000', 'Ống kính': 'FE 28-70mm' }, desc: 'Máy chụp 18k shot, cảm biến sạch, không mốc rễ. Kèm 2 pin, sạc, thẻ 64GB và balo. Phù hợp chụp sự kiện, du lịch.', priority: true, shipping: true, hoursAgo: 7, views: 167 },
  { seller: 'mai', category: 'dien-tu', title: 'Tai nghe Sony WH-1000XM5 đen, fullbox', price: 5_200_000, condition: 'like_new', icons: ['headphones'], attrs: { 'Hãng': 'Sony', 'Kết nối': 'Bluetooth 5.2', 'Chống ồn': 'Có' }, desc: 'Mua ở Sony Store, dùng 2 tháng. Chống ồn đỉnh, pin 30 giờ. Còn bảo hành 10 tháng.', shipping: true, hoursAgo: 18, views: 92 },
  { seller: 'son', category: 'dien-tu', title: 'PS5 Slim bản đĩa + 2 tay cầm + 3 game', price: 11_000_000, condition: 'like_new', icons: ['gamepad-2', 'disc-3'], attrs: { 'Hãng': 'Sony', 'Phiên bản': 'Standard (ổ đĩa)', 'Phụ kiện': '2 tay DualSense' }, desc: 'Máy hệ Asia, ít chơi. Tặng kèm FC 25, Spider-Man 2, It Takes Two. Có bảo hành.', negotiable: true, shipping: true, hoursAgo: 40, views: 185 },
  { seller: 'duc', category: 'dien-tu', title: 'Smart TV Samsung 55" 4K Crystal UHD', price: 6_800_000, condition: 'good', icons: ['tv', 'tv-minimal'], attrs: { 'Hãng': 'Samsung', 'Kích thước': '55 inch', 'Độ phân giải': '4K' }, desc: 'TV dùng 2 năm, hình ảnh đẹp, không sọc. Có remote thông minh. Hỗ trợ giao và lắp đặt khu vực Bình Dương.', hoursAgo: 60, views: 74 },
  { seller: 'anh', category: 'dien-tu', title: 'Loa Marshall Emberton II đen', price: 2_900_000, condition: 'like_new', icons: ['speaker'], attrs: { 'Hãng': 'Marshall', 'Chống nước': 'IP67' }, desc: 'Loa nghe rất hay, pin 30 giờ. Mới dùng vài lần đi cắm trại. Fullbox.', shipping: true, hoursAgo: 33, views: 58 },
  // Nội thất
  { seller: 'anh', category: 'noi-that', title: 'Sofa da 3 chỗ màu be, kèm gối', price: 3_200_000, condition: 'good', icons: ['sofa', 'sofa'], attrs: { 'Chất liệu': 'Da PU', 'Kích thước': '2m x 0,85m' }, desc: 'Sofa êm, khung gỗ chắc chắn, da mềm dễ lau chùi. Dọn nhà nên pass lại. Khách tự vận chuyển, hỗ trợ khiêng xuống.', negotiable: true, hoursAgo: 1, views: 142 },
  { seller: 'mai', category: 'noi-that', title: 'Bàn làm việc gỗ sồi 1m2 + ghế công thái học', price: 2_400_000, condition: 'good', icons: ['lamp-desk', 'armchair'], attrs: { 'Chất liệu': 'Gỗ sồi', 'Kích thước': '120 x 60 cm' }, desc: 'Bộ bàn ghế WFH, ghế có tựa đầu, chỉnh độ cao. Bàn mặt gỗ thật, không cong vênh.', hoursAgo: 46, views: 83 },
  { seller: 'lan', category: 'noi-that', title: 'Giường gỗ 1m6 kèm nệm Kim Cương', price: 4_500_000, condition: 'good', icons: ['bed-double'], attrs: { 'Kích thước': '1m6 x 2m', 'Chất liệu': 'Gỗ xoan đào' }, desc: 'Giường chắc, nệm cao su 10cm còn đàn hồi tốt. Chuyển nhà nên bán gấp.', negotiable: true, hoursAgo: 85, views: 66 },
  { seller: 'duc', category: 'noi-that', title: 'Nồi chiên không dầu Philips 6.2L', price: 1_350_000, condition: 'like_new', icons: ['cooking-pot'], attrs: { 'Hãng': 'Philips', 'Dung tích': '6.2 lít' }, desc: 'Dùng 5 lần, còn hộp và phiếu bảo hành 22 tháng. Được tặng nên bán lại.', shipping: true, hoursAgo: 12, views: 49 },
  // Điện lạnh
  { seller: 'duc', category: 'dien-lanh', title: 'Tủ lạnh Panasonic Inverter 322L', price: 5_900_000, condition: 'good', icons: ['refrigerator'], attrs: { 'Hãng': 'Panasonic', 'Dung tích': '322 lít', 'Inverter': 'Có' }, desc: 'Tủ chạy êm, lạnh sâu, tiết kiệm điện. Đã vệ sinh sạch sẽ. Bao vận chuyển và lắp đặt trong 10km.', priority: true, hoursAgo: 9, views: 156 },
  { seller: 'duc', category: 'dien-lanh', title: 'Máy giặt LG Inverter 9kg cửa ngang', price: 4_200_000, condition: 'good', icons: ['washing-machine'], attrs: { 'Hãng': 'LG', 'Khối lượng giặt': '9 kg' }, desc: 'Giặt êm, vắt khô tốt, có giặt hơi nước. Bảo hành 3 tháng tại cửa hàng.', hoursAgo: 52, views: 98 },
  { seller: 'lan', category: 'dien-lanh', title: 'Máy lạnh Daikin 1HP Inverter', price: 4_800_000, condition: 'good', icons: ['air-vent', 'fan'], attrs: { 'Hãng': 'Daikin', 'Công suất': '1 HP', 'Inverter': 'Có' }, desc: 'Máy lạnh dùng 2 năm, lạnh nhanh, đã vệ sinh bơm gas. Tặng ống đồng 3m.', hoursAgo: 100, views: 71 },
  { seller: 'khoa', category: 'dien-lanh', title: 'Lò vi sóng Sharp 20L có nướng', price: 850_000, condition: 'good', icons: ['microwave'], attrs: { 'Hãng': 'Sharp', 'Dung tích': '20 lít' }, desc: 'Dùng tốt, không lỗi. Thanh lý đồ phòng trọ trước khi về quê.', hoursAgo: 24, views: 35 },
  // Thời trang
  { seller: 'mai', category: 'thoi-trang', title: 'Túi xách Michael Kors da màu be, mới 95%', price: 650_000, condition: 'like_new', icons: ['handbag', 'handbag'], attrs: { 'Thương hiệu': 'Michael Kors', 'Màu sắc': 'Be' }, desc: 'Túi đeo vai, đi 2–3 lần, không trầy. Có dust bag. Freeship nội thành.', shipping: true, priority: true, hoursAgo: 11, views: 121 },
  { seller: 'mai', category: 'thoi-trang', title: 'Giày Nike Air Force 1 trắng size 40', price: 1_150_000, condition: 'good', icons: ['footprints'], attrs: { 'Thương hiệu': 'Nike', 'Size': '40' }, desc: 'Auth 100%, mua ở Nike store, đi khoảng 10 lần, đã vệ sinh. Có box.', shipping: true, hoursAgo: 36, views: 104 },
  { seller: 'vy', category: 'thoi-trang', title: 'Đồng hồ Casio G-Shock điện tử đen', price: 1_900_000, condition: 'like_new', icons: ['watch'], attrs: { 'Thương hiệu': 'Casio', 'Dòng': 'G-Shock' }, desc: 'Chính hãng Anh Khuê, còn bảo hành. Đeo ít, mặt kính không xước.', shipping: true, hoursAgo: 58, views: 66 },
  { seller: 'mai', category: 'thoi-trang', title: 'Áo khoác Uniqlo lông vũ siêu nhẹ size M', price: 450_000, condition: 'good', icons: ['shirt'], attrs: { 'Thương hiệu': 'Uniqlo', 'Size': 'M' }, desc: 'Áo mặc đi Đà Lạt 1 lần, ấm, gấp gọn được. Màu xanh navy.', shipping: true, hoursAgo: 140, views: 40 },
  { seller: 'khoa', category: 'thoi-trang', title: 'Balo laptop Tomtoc 15.6" chống sốc', price: 380_000, condition: 'good', icons: ['backpack'], attrs: { 'Thương hiệu': 'Tomtoc' }, desc: 'Balo đi học, nhiều ngăn, chống nước nhẹ. Còn mới 90%.', shipping: true, hoursAgo: 72, views: 29 },
  // Mẹ & bé
  { seller: 'lan', category: 'me-be', title: 'Xe đẩy em bé Joie gấp gọn, 2 chiều', price: 1_600_000, condition: 'good', icons: ['baby', 'baby'], attrs: { 'Thương hiệu': 'Joie', 'Độ tuổi': '0–3 tuổi' }, desc: 'Xe đẩy nhẹ, gấp 1 tay, có mái che và giỏ để đồ. Bé lớn không dùng nữa nên pass lại.', shipping: true, priority: true, hoursAgo: 15, views: 88 },
  { seller: 'lan', category: 'me-be', title: 'Bộ đồ chơi xếp hình LEGO Duplo 85 chi tiết', price: 550_000, condition: 'like_new', icons: ['toy-brick'], attrs: { 'Thương hiệu': 'LEGO', 'Độ tuổi': '1,5–5 tuổi' }, desc: 'Đầy đủ chi tiết, đã tiệt trùng sạch sẽ. Kèm hộp đựng.', shipping: true, hoursAgo: 44, views: 52 },
  { seller: 'lan', category: 'me-be', title: 'Máy hâm sữa & tiệt trùng bình Fatz', price: 320_000, condition: 'good', icons: ['milk'], attrs: { 'Thương hiệu': 'Fatz Baby' }, desc: 'Dùng tốt, hâm nhanh. Bé cai sữa bình nên bán.', hoursAgo: 160, views: 21 },
  // Thú cưng
  { seller: 'thao', category: 'thu-cung', title: 'Bé Corgi cái 3 tháng, đã tiêm 2 mũi', price: 6_500_000, condition: 'good', icons: ['dog', 'paw-print'], attrs: { 'Giống': 'Corgi', 'Giới tính': 'Cái', 'Độ tuổi': '3 tháng', 'Tiêm phòng': '2 mũi' }, desc: 'Bé khoẻ mạnh, ăn uống tốt, đã tẩy giun. Có sổ tiêm. Ưu tiên người thật sự yêu chó.', priority: true, hoursAgo: 13, views: 302 },
  { seller: 'thao', category: 'thu-cung', title: 'Mèo Anh lông ngắn xám 2 tháng', price: 3_800_000, condition: 'good', icons: ['cat', 'paw-print'], attrs: { 'Giống': 'Anh lông ngắn', 'Giới tính': 'Đực', 'Độ tuổi': '2 tháng' }, desc: 'Mèo nhà đẻ, mắt tròn, mặt bánh bao. Đã biết đi vệ sinh đúng chỗ. Tặng kèm cát và hạt.', hoursAgo: 30, views: 176 },
  { seller: 'thao', category: 'thu-cung', title: 'Lồng chim gỗ và bình nước tự động', price: 250_000, condition: 'fair', icons: ['bird'], attrs: { 'Loại': 'Phụ kiện' }, desc: 'Lồng gỗ còn chắc, có vài vết trầy. Phù hợp chim chào mào, vành khuyên.', hoursAgo: 200, views: 18 },
  // Thể thao
  { seller: 'son', category: 'the-thao', title: 'Xe đạp touring Giant Escape 2 size M', price: 6_200_000, condition: 'good', icons: ['bike', 'bike'], attrs: { 'Thương hiệu': 'Giant', 'Size khung': 'M', 'Bộ đề': 'Shimano 2x9' }, desc: 'Xe đi làm hằng ngày, nhẹ, đạp êm. Đã bảo dưỡng, thay xích và má phanh mới.', shipping: false, priority: true, hoursAgo: 16, views: 134 },
  { seller: 'son', category: 'the-thao', title: 'Cặp tạ tay bọc cao su 5kg', price: 450_000, condition: 'good', icons: ['dumbbell'], attrs: { 'Trọng lượng': '5 kg/tay' }, desc: 'Tạ đúc bọc cao su, không trầy sàn, cầm chắc tay. Tập tại nhà rất tiện.', hoursAgo: 66, views: 47 },
  { seller: 'vy', category: 'the-thao', title: 'Vợt cầu lông Yonex Astrox 88D Pro', price: 2_300_000, condition: 'like_new', icons: ['volleyball'], attrs: { 'Thương hiệu': 'Yonex', 'Trọng lượng': '4U' }, desc: 'Hàng chính hãng, mới đánh vài buổi, đã căng 11kg. Kèm bao vợt.', shipping: true, hoursAgo: 90, views: 39 },
  { seller: 'tuan', category: 'the-thao', title: 'Lều cắm trại 4 người Naturehike', price: 1_200_000, condition: 'good', icons: ['tent', 'mountain-snow'], attrs: { 'Thương hiệu': 'Naturehike', 'Sức chứa': '4 người' }, desc: 'Lều 2 lớp chống mưa tốt, dựng nhanh 5 phút. Đi 3 chuyến, không rách.', hoursAgo: 110, views: 33 },
  // Sách, nhạc cụ, game
  { seller: 'son', category: 'giai-tri', title: 'Đàn guitar acoustic Yamaha F310', price: 1_700_000, condition: 'good', icons: ['guitar', 'guitar'], attrs: { 'Thương hiệu': 'Yamaha', 'Loại': 'Acoustic' }, desc: 'Đàn âm hay, cần thẳng, dây mới thay. Tặng bao đàn, capo, pick. Phù hợp người mới tập.', shipping: true, hoursAgo: 22, views: 81 },
  { seller: 'khoa', category: 'giai-tri', title: 'Combo 20 cuốn sách kỹ năng & kinh tế', price: 600_000, condition: 'good', icons: ['book-open', 'library'], attrs: { 'Thể loại': 'Kỹ năng, kinh tế' }, desc: 'Gồm Đắc Nhân Tâm, Nhà Giả Kim, Tư duy nhanh và chậm, Atomic Habits… Sách còn mới, không ghi chú.', shipping: true, hoursAgo: 38, views: 67 },
  { seller: 'anh', category: 'giai-tri', title: 'Board game Mèo Nổ + Ma Sói bản tiếng Việt', price: 280_000, condition: 'like_new', icons: ['dices'], attrs: { 'Số người chơi': '2–10' }, desc: 'Chơi vài lần với bạn bè, đủ thẻ. Phù hợp đi chơi nhóm, cắm trại.', shipping: true, hoursAgo: 80, views: 30 },
  { seller: 'hung', category: 'giai-tri', title: 'Đàn piano điện Casio CDP-S110 88 phím', price: 7_900_000, condition: 'like_new', icons: ['piano'], attrs: { 'Thương hiệu': 'Casio', 'Số phím': '88 phím nặng' }, desc: 'Đàn mỏng nhẹ, phím nặng như đàn cơ. Kèm chân đàn, pedal. Bảo hành 18 tháng.', shipping: true, hoursAgo: 130, views: 59 },
  // Đã bán (để có đơn hàng & đánh giá)
  { seller: 'hung', category: 'dien-thoai', title: 'AirPods Pro 2 USB-C chính hãng', price: 4_100_000, condition: 'like_new', icons: ['headphones'], attrs: { 'Hãng': 'Apple' }, desc: 'Fullbox, bảo hành Apple 8 tháng.', shipping: true, hoursAgo: 300, views: 220, status: 'sold' },
  { seller: 'tuan', category: 'xe-may', title: 'Honda Wave Alpha 2021 đỏ', price: 15_500_000, condition: 'good', icons: ['motorbike'], attrs: { 'Hãng': 'Honda' }, desc: 'Xe zin, tiết kiệm xăng.', hoursAgo: 500, views: 260, status: 'sold' },
  { seller: 'duc', category: 'dien-lanh', title: 'Quạt điều hoà Kangaroo 45L', price: 1_300_000, condition: 'good', icons: ['fan'], attrs: { 'Hãng': 'Kangaroo' }, desc: 'Mát, êm.', shipping: true, hoursAgo: 400, views: 90, status: 'sold' },
];

/** Hội thoại mẫu: [người mua, chỉ số tin trong LISTINGS, các tin nhắn (b=người mua, s=người bán)] */
export const CONVERSATIONS: { buyer: string; listing: number; messages: [('b' | 's'), string, number][] }[] = [
  { buyer: 'anh', listing: 0, messages: [
    ['b', 'Chào anh, máy còn không ạ?', 180], ['s', 'Còn em nhé, máy zin chưa sửa chữa gì.', 175],
    ['b', 'Pin 89% thật không anh? Em xem trực tiếp ở Cầu Giấy được không?', 170],
    ['s', 'Đúng em, anh có video test pin. Em qua shop chiều nay nhé, 123 Trần Thái Tông.', 160],
    ['b', 'Dạ em ở xa, em mua qua Sang Tay luôn được không anh?', 30], ['s', 'Được em, anh đã bật Mua ngay rồi, em đặt là anh gửi trong ngày.', 25] ] },
  { buyer: 'anh', listing: 9, messages: [
    ['b', 'Xe còn không anh? Xe có bị ngập nước lần nào chưa?', 400], ['s', 'Còn bạn, xe đi làm không ngập lần nào nhé.', 390],
    ['b', '27tr được không anh?', 380] ] },
  { buyer: 'khoa', listing: 23, messages: [
    ['b', 'Chị ơi sofa còn không ạ? Em ở Đống Đa có ship được không chị?', 50], ['s', 'Còn em, chị ở Q7 HCM em ạ, em gửi xe tải được không?', 40] ] },
  { buyer: 'lan', listing: 31, messages: [
    ['b', 'Túi còn không em? Có thêm hình thật không?', 600], ['s', 'Còn chị ơi, em gửi chị thêm hình nha. Túi còn rất mới.', 590], ['b', 'Ok em, chị đặt mua luôn nhé.', 580] ] },
];

/** Đơn hàng mẫu: [người mua, chỉ số tin, trạng thái, đánh giá] */
export const ORDERS: { buyer: string; listing: number; status: 'completed' | 'shipping' | 'paid'; method: 'vnpay' | 'cod' | 'bank'; review?: [number, string]; hoursAgo: number }[] = [
  { buyer: 'anh', listing: 50, status: 'completed', method: 'vnpay', review: [5, 'Hàng đúng mô tả, anh bán nhiệt tình, giao nhanh. 10 điểm!'], hoursAgo: 290 },
  { buyer: 'mai', listing: 51, status: 'completed', method: 'cod', review: [5, 'Xe đẹp, giấy tờ rõ ràng, hỗ trợ sang tên tận tình.'], hoursAgo: 480 },
  { buyer: 'anh', listing: 52, status: 'shipping', method: 'cod', hoursAgo: 390 },
];

/** Đánh giá thêm (không gắn đơn) để hồ sơ người bán sinh động */
export const EXTRA_REVIEWS: [reviewer: string, seller: string, rating: number, comment: string, daysAgo: number][] = [
  ['khoa', 'hung', 5, 'Máy đẹp như hình, shop tư vấn kỹ.', 40],
  ['vy', 'hung', 4, 'Giao hơi chậm nhưng hàng tốt.', 75],
  ['son', 'tuan', 5, 'Anh Tuấn uy tín, xe chạy ngon.', 120],
  ['lan', 'duc', 5, 'Có lắp đặt tận nơi, rất hài lòng.', 30],
  ['anh', 'thao', 5, 'Bé mèo khoẻ, ngoan, chị chủ dễ thương.', 15],
  ['mai', 'anh', 5, 'Bạn bán vui vẻ, đồ đúng mô tả.', 22],
  ['tuan', 'mai', 4, 'Hàng đẹp, đóng gói cẩn thận.', 50],
  ['hung', 'son', 5, 'Đàn hay, bạn tặng thêm phụ kiện.', 18],
];
