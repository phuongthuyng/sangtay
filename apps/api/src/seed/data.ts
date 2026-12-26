/**
 * Dữ liệu mẫu cho bản demo — người bán, tin đăng, hội thoại, đơn hàng, đánh giá.
 * Ảnh sản phẩm là ảnh chụp thật có giấy phép mở (seed-assets/listings, nguồn trong seed-assets/CREDITS.txt).
 */
export interface SeedUser {
  key: string; name: string; phone: string; email?: string; province: string; district: string;
  bio?: string; verified?: boolean; isShop?: boolean; joinedDaysAgo: number;
}

export const DEMO_PASSWORD = 'sangtay123';

export const USERS: SeedUser[] = [
  { key: 'anh', name: 'Nguyễn Minh Anh', phone: '0909000001', email: 'demo@sangtay.vn', province: 'TP.HCM', district: 'Quận 7', bio: 'Tài khoản demo — dọn nhà nên pass lại đồ còn tốt.', verified: true, joinedDaysAgo: 420 },
  { key: 'hung', name: 'Trần Quốc Hùng', phone: '0912000002', province: 'Hà Nội', district: 'Cầu Giấy', bio: 'Chuyên đồ công nghệ cũ chính hãng, bảo hành 1 đổi 1 trong 7 ngày.', verified: true, isShop: true, joinedDaysAgo: 980 },
  { key: 'lan', name: 'Lê Thị Lan', phone: '0938000003', province: 'TP.HCM', district: 'Bình Thạnh', bio: 'Mẹ bỉm sữa thanh lý đồ cho bé.', verified: true, joinedDaysAgo: 365 },
  { key: 'tuan', name: 'Phạm Anh Tuấn', phone: '0987000004', province: 'Đà Nẵng', district: 'Hải Châu', bio: 'Mua bán xe máy, ô tô cũ uy tín tại Đà Nẵng.', verified: true, isShop: true, joinedDaysAgo: 1500 },
  { key: 'mai', name: 'Võ Ngọc Mai', phone: '0905000005', province: 'TP.HCM', district: 'Quận 3', bio: 'Thời trang si tuyển, đồ hiệu pass lại giá mềm.', joinedDaysAgo: 210 },
  { key: 'khoa', name: 'Đặng Minh Khoa', phone: '0977000006', province: 'Hà Nội', district: 'Đống Đa', bio: 'Sinh viên năm cuối, thanh lý đồ trước khi về quê.', joinedDaysAgo: 60 },
  { key: 'thao', name: 'Bùi Phương Thảo', phone: '0868000007', province: 'Cần Thơ', district: 'Ninh Kiều', bio: 'Yêu chó mèo, tìm nhà mới cho các bé.', verified: true, joinedDaysAgo: 700 },
  { key: 'duc', name: 'Hoàng Văn Đức', phone: '0353000008', province: 'Bình Dương', district: 'Thủ Dầu Một', bio: 'Đồ điện lạnh cũ, bao lắp đặt khu vực Bình Dương – Thủ Đức.', isShop: true, joinedDaysAgo: 1100 },
  { key: 'vy', name: 'Ngô Tường Vy', phone: '0767000009', province: 'TP.HCM', district: 'TP. Thủ Đức', joinedDaysAgo: 30 },
  { key: 'son', name: 'Lý Thanh Sơn', phone: '0899000010', province: 'Hải Phòng', district: 'Lê Chân', bio: 'Đam mê thể thao, xe đạp, guitar.', joinedDaysAgo: 540 },
];

export interface SeedListing {
  seller: string; category: string; title: string; price: number; condition: 'new' | 'like_new' | 'good' | 'fair';
  attrs?: Record<string, string>; desc: string; negotiable?: boolean; oldPrice?: number; priority?: boolean; shipping?: boolean;
  hoursAgo: number; views?: number; status?: 'active' | 'sold' | 'hidden'; district?: string;
}

export const LISTINGS: SeedListing[] = [
  // Điện thoại
  { seller: 'hung', category: 'dien-thoai', title: 'iPhone 14 Pro Max 256GB tím, pin 89%', price: 18_500_000, condition: 'like_new', attrs: { 'Hãng': 'Apple', 'Dòng máy': 'iPhone 14 Pro Max', 'Dung lượng': '256GB', 'Màu sắc': 'Tím', 'Bảo hành': 'Còn 3 tháng' }, desc: 'Máy quốc tế VN/A, zin nguyên bản chưa sửa chữa. Pin 89%, Face ID nhạy, màn đẹp không ám. Tặng kèm ốp + cường lực. Bảo hành 1 đổi 1 trong 7 ngày tại shop.', priority: true, shipping: true, hoursAgo: 2, views: 312 },
  { seller: 'khoa', category: 'dien-thoai', title: 'Samsung Galaxy S23 Ultra 512GB đen', price: 15_900_000, condition: 'good', attrs: { 'Hãng': 'Samsung', 'Dòng máy': 'Galaxy S23 Ultra', 'Dung lượng': '512GB', 'Màu sắc': 'Đen' }, desc: 'Dùng kỹ, có 1 vết xước nhỏ ở viền, màn hình không lỗi. Bút S-Pen đầy đủ. Ra đi vì đổi sang iPhone. Có giao lưu nhẹ.', negotiable: true, shipping: true, hoursAgo: 5, views: 128 },
  { seller: 'anh', category: 'dien-thoai', title: 'iPhone 12 Pro 128GB xanh dương, fullbox', price: 8_900_000, condition: 'good', attrs: { 'Hãng': 'Apple', 'Dòng máy': 'iPhone 12 Pro', 'Dung lượng': '128GB', 'Màu sắc': 'Xanh dương' }, desc: 'Máy chính chủ dùng từ mới, pin 81%. Ngoại hình 95%, còn đủ hộp và cáp zin. Giao dịch trực tiếp Quận 7 hoặc ship COD toàn quốc.', shipping: true, hoursAgo: 26, views: 96 },
  { seller: 'hung', category: 'dien-thoai', title: 'iPad Air 4 64GB WiFi xám, kèm bút', price: 7_900_000, condition: 'like_new', attrs: { 'Hãng': 'Apple', 'Dòng máy': 'iPad Air 4', 'Dung lượng': '64GB', 'Kết nối': 'WiFi', 'Bảo hành': 'Còn 4 tháng tại shop' }, desc: 'Máy đẹp 99%, ít dùng, pin 91%. Kèm bút cảm ứng, còn bảo hành shop 4 tháng. Phù hợp học online, vẽ, ghi chú.', priority: true, shipping: true, hoursAgo: 8, views: 204 },
  { seller: 'vy', category: 'dien-thoai', title: 'Xiaomi 12 8/256GB xám', price: 6_300_000, condition: 'like_new', attrs: { 'Hãng': 'Xiaomi', 'Dòng máy': 'Xiaomi 12', 'Dung lượng': '256GB', 'RAM': '8GB', 'Màu sắc': 'Xám', 'Bảo hành': 'Còn 5 tháng' }, desc: 'Máy dùng kỹ, còn bảo hành 5 tháng. Màn AMOLED 120Hz đẹp, camera 50MP chụp nét, sạc nhanh 67W. Fullbox.', shipping: true, hoursAgo: 49, views: 57 },
  // Laptop
  { seller: 'hung', category: 'laptop', title: 'MacBook Air M2 13" 8/256GB Midnight', price: 17_900_000, condition: 'like_new', attrs: { 'Hãng': 'Apple', 'CPU': 'Apple M2', 'RAM': '8GB', 'Ổ cứng': '256GB SSD', 'Màn hình': '13.6 inch' }, desc: 'Sạc 42 lần, ngoại hình như mới, không cấn móp. Máy chạy mượt, pin trâu cả ngày. Kèm sạc zin 30W.', priority: true, shipping: true, hoursAgo: 3, views: 276 },
  { seller: 'khoa', category: 'laptop', title: 'Laptop Dell XPS 13 9310 i7 16GB', price: 13_500_000, condition: 'good', attrs: { 'Hãng': 'Dell', 'CPU': 'Core i7-1185G7', 'RAM': '16GB', 'Ổ cứng': '512GB SSD' }, desc: 'Máy văn phòng, lập trình rất ổn. Màn 4K cảm ứng, bàn phím còn đẹp. Pin còn khoảng 5 tiếng. Bán vì lên đời.', negotiable: true, hoursAgo: 20, views: 88 },
  { seller: 'son', category: 'laptop', title: 'ASUS TUF Gaming F15 RTX 3050', price: 11_200_000, condition: 'good', attrs: { 'Hãng': 'ASUS', 'CPU': 'Core i5-11400H', 'GPU': 'RTX 3050 4GB', 'RAM': '16GB' }, desc: 'Chiến game mượt Valorant, LOL, GTA V. Đã vệ sinh, thay keo tản nhiệt. Tặng chuột gaming.', shipping: true, hoursAgo: 70, views: 143 },
  { seller: 'anh', category: 'laptop', title: 'Màn hình LG 27" 4K UltraFine IPS', price: 5_400_000, condition: 'like_new', attrs: { 'Hãng': 'LG', 'Kích thước': '27 inch', 'Độ phân giải': '4K' }, desc: 'Màn hình đồ hoạ chuẩn màu, không điểm chết. Có cổng USB-C sạc laptop 60W. Còn hộp.', shipping: true, hoursAgo: 30, views: 64 },
  // Xe máy
  { seller: 'tuan', category: 'xe-may', title: 'Honda PCX 160 2022 đen, biển 43', price: 63_000_000, condition: 'good', attrs: { 'Hãng': 'Honda', 'Dòng xe': 'PCX 160', 'Năm đăng ký': '2022', 'Số km đã đi': '8.500 km', 'Biển số': '43 – Đà Nẵng' }, desc: 'Xe chính chủ, một đời chủ, máy móc nguyên zin. Bảo dưỡng định kỳ tại Head. Giấy tờ đầy đủ, hỗ trợ sang tên.', priority: true, hoursAgo: 4, views: 389 },
  { seller: 'tuan', category: 'xe-may', title: 'Yamaha MT-15 2021 đen xám', price: 46_500_000, oldPrice: 49_000_000, condition: 'like_new', attrs: { 'Hãng': 'Yamaha', 'Dòng xe': 'MT-15', 'Năm đăng ký': '2021', 'Số km đã đi': '9.200 km' }, desc: 'Xe chạy êm, máy zin, dàn áo còn đẹp. Vừa thay nhớt và lốp sau. Tặng kèm mũ bảo hiểm. Bao test thoải mái.', negotiable: true, hoursAgo: 28, views: 211 },
  { seller: 'vy', category: 'xe-may', title: 'Vespa GTS 125 đỏ, có thùng sau', price: 58_000_000, condition: 'good', attrs: { 'Hãng': 'Vespa', 'Dòng xe': 'GTS 125', 'Năm đăng ký': '2018', 'Số km đã đi': '21.000 km' }, desc: 'Xe nữ đi, giữ gìn kỹ, máy êm. Kèm thùng sau đồng màu xe. Bán để mua xe điện. Biển số TP.HCM, giấy tờ chính chủ.', hoursAgo: 55, views: 120 },
  { seller: 'khoa', category: 'xe-may', title: 'Xe máy điện Silence S01 xanh lá', price: 39_000_000, condition: 'like_new', attrs: { 'Hãng': 'Silence', 'Dòng xe': 'S01', 'Quãng đường/lần sạc': '120 km' }, desc: 'Xe mua 8 tháng, pin tháo rời kéo được như vali. Đi êm, tăng tốc tốt, sạc tại nhà bằng ổ điện thường.', hoursAgo: 96, views: 77 },
  // Ô tô
  { seller: 'tuan', category: 'o-to', title: 'Toyota Corolla Altis 1.8G 2021 trắng', price: 615_000_000, condition: 'good', attrs: { 'Hãng': 'Toyota', 'Dòng xe': 'Corolla Altis 1.8G', 'Năm sản xuất': '2021', 'Hộp số': 'Tự động', 'Số km': '42.000 km', 'Nhiên liệu': 'Xăng' }, desc: 'Xe gia đình, không kinh doanh dịch vụ, không đâm đụng ngập nước. Bảo dưỡng chính hãng đầy đủ, lốp mới thay.', negotiable: true, priority: true, hoursAgo: 10, views: 534 },
  { seller: 'hung', category: 'o-to', title: 'Mazda CX-5 2.0 Premium 2021 đen', price: 735_000_000, condition: 'good', attrs: { 'Hãng': 'Mazda', 'Dòng xe': 'CX-5 2.0 Premium', 'Năm sản xuất': '2021', 'Hộp số': 'Tự động', 'Số km': '35.000 km' }, desc: 'Một chủ từ đầu, nội thất da còn mới, cam 360. Có hỗ trợ ngân hàng 70%.', negotiable: true, hoursAgo: 75, views: 401 },
  // Bất động sản
  { seller: 'vy', category: 'bat-dong-san', title: 'Cho thuê phòng trọ 25m² gần ĐH Quốc gia', price: 3_200_000, condition: 'good', attrs: { 'Loại hình': 'Phòng trọ', 'Diện tích': '25 m²', 'Nội thất': 'Đầy đủ', 'Giờ giấc': 'Tự do' }, desc: 'Phòng có gác, máy lạnh, nóng lạnh, kệ bếp. Giờ giấc tự do, có bảo vệ, chỗ để xe rộng. Điện 3.8k/số, nước 100k/người.', hoursAgo: 6, views: 233 },
  { seller: 'anh', category: 'bat-dong-san', title: 'Sang nhượng căn hộ studio 35m² Q7 full nội thất', price: 7_500_000, condition: 'like_new', attrs: { 'Loại hình': 'Căn hộ dịch vụ', 'Diện tích': '35 m²', 'Nội thất': 'Đầy đủ' }, desc: 'Giá thuê/tháng, hợp đồng còn 8 tháng. View hồ bơi, có ban công, gần Lotte Mart Q7. Có thể dọn vào ngay.', negotiable: true, priority: true, hoursAgo: 14, views: 198 },
  { seller: 'son', category: 'bat-dong-san', title: 'Phòng trọ mới xây 20m² Lê Chân, có ban công', price: 2_500_000, condition: 'new', attrs: { 'Loại hình': 'Phòng trọ', 'Diện tích': '20 m²' }, desc: 'Phòng mới 100%, khép kín, cửa vân tay. Gần chợ, trường học. Ưu tiên người đi làm, sinh viên.', hoursAgo: 120, views: 61 },
  // Điện tử
  { seller: 'khoa', category: 'dien-tu', title: 'Máy ảnh Sony A7 III kèm lens 28-70', price: 23_500_000, condition: 'good', attrs: { 'Hãng': 'Sony', 'Shot count': '18.000', 'Ống kính': 'FE 28-70mm' }, desc: 'Máy chụp 18k shot, cảm biến sạch, không mốc rễ. Kèm 2 pin, sạc, thẻ 64GB và balo. Phù hợp chụp sự kiện, du lịch.', priority: true, shipping: true, hoursAgo: 7, views: 167 },
  { seller: 'mai', category: 'dien-tu', title: 'Tai nghe Sony WH-1000XM5 đen, fullbox', price: 5_200_000, oldPrice: 5_900_000, condition: 'like_new', attrs: { 'Hãng': 'Sony', 'Kết nối': 'Bluetooth 5.2', 'Chống ồn': 'Có', 'Bảo hành': 'Còn 10 tháng' }, desc: 'Mua ở Sony Store, dùng 2 tháng. Chống ồn đỉnh, pin 30 giờ. Còn bảo hành 10 tháng.', shipping: true, hoursAgo: 18, views: 92 },
  { seller: 'son', category: 'dien-tu', title: 'PS5 Slim bản đĩa + 2 tay cầm + 3 game', price: 11_000_000, condition: 'like_new', attrs: { 'Hãng': 'Sony', 'Phiên bản': 'Standard (ổ đĩa)', 'Phụ kiện': '2 tay DualSense', 'Bảo hành': 'Còn 6 tháng' }, desc: 'Máy hệ Asia, ít chơi. Tặng kèm FC 25, Spider-Man 2, It Takes Two. Còn bảo hành 6 tháng.', negotiable: true, shipping: true, hoursAgo: 40, views: 185 },
  { seller: 'duc', category: 'dien-tu', title: 'Smart TV Samsung 55" 4K Crystal UHD', price: 6_800_000, condition: 'good', attrs: { 'Hãng': 'Samsung', 'Kích thước': '55 inch', 'Độ phân giải': '4K' }, desc: 'TV dùng 2 năm, hình ảnh đẹp, không sọc. Có remote thông minh. Hỗ trợ giao và lắp đặt khu vực Bình Dương.', hoursAgo: 60, views: 74 },
  { seller: 'anh', category: 'dien-tu', title: 'Loa Marshall Willen đen', price: 1_950_000, condition: 'like_new', attrs: { 'Hãng': 'Marshall', 'Chống nước': 'IP67' }, desc: 'Loa nhỏ gọn, nghe rất hay, pin 15 giờ. Mới dùng vài lần đi cắm trại. Fullbox.', shipping: true, hoursAgo: 33, views: 58 },
  // Nội thất
  { seller: 'anh', category: 'noi-that', title: 'Sofa da 3 chỗ màu be, kèm gối', price: 3_200_000, oldPrice: 4_000_000, condition: 'good', attrs: { 'Chất liệu': 'Da PU', 'Kích thước': '2m x 0,85m' }, desc: 'Sofa êm, khung gỗ chắc chắn, da mềm dễ lau chùi. Dọn nhà nên pass lại. Khách tự vận chuyển, hỗ trợ khiêng xuống.', negotiable: true, hoursAgo: 1, views: 142 },
  { seller: 'mai', category: 'noi-that', title: 'Bàn làm việc gỗ sồi 1m2 + ghế công thái học', price: 2_400_000, condition: 'good', attrs: { 'Chất liệu': 'Gỗ sồi', 'Kích thước': '120 x 60 cm' }, desc: 'Bộ bàn ghế WFH, ghế có tựa đầu, chỉnh độ cao. Bàn mặt gỗ thật, không cong vênh.', hoursAgo: 46, views: 83 },
  { seller: 'lan', category: 'noi-that', title: 'Giường gỗ 1m6 kèm nệm và tab đầu giường', price: 4_500_000, condition: 'good', attrs: { 'Kích thước': '1m6 x 2m', 'Chất liệu': 'Gỗ xoan đào' }, desc: 'Giường chắc, nệm cao su 10cm còn đàn hồi tốt. Chuyển nhà nên bán gấp.', negotiable: true, hoursAgo: 85, views: 66 },
  { seller: 'duc', category: 'noi-that', title: 'Nồi chiên không dầu Philips 6.2L', price: 1_350_000, condition: 'like_new', attrs: { 'Hãng': 'Philips', 'Dung tích': '6.2 lít', 'Bảo hành': 'Còn 22 tháng' }, desc: 'Dùng 5 lần, còn hộp và phiếu bảo hành 22 tháng. Được tặng nên bán lại.', shipping: true, hoursAgo: 12, views: 49 },
  // Điện lạnh
  { seller: 'duc', category: 'dien-lanh', title: 'Tủ lạnh side by side Inverter 580L, lấy nước ngoài', price: 11_900_000, condition: 'good', attrs: { 'Kiểu tủ': 'Side by side', 'Dung tích': '580 lít', 'Inverter': 'Có' }, desc: 'Tủ mặt inox xám, lấy nước ngoài, chạy êm, lạnh sâu. Đã vệ sinh sạch sẽ. Bao vận chuyển và lắp đặt trong 10km.', priority: true, hoursAgo: 9, views: 156 },
  { seller: 'duc', category: 'dien-lanh', title: 'Máy giặt cửa ngang Inverter 8kg trắng', price: 3_600_000, oldPrice: 4_200_000, condition: 'good', attrs: { 'Khối lượng giặt': '8 kg', 'Inverter': 'Có', 'Bảo hành': '3 tháng tại cửa hàng' }, desc: 'Giặt êm, vắt khô tốt, lồng giặt sạch. Bảo hành 3 tháng tại cửa hàng, giao và lắp đặt tận nơi.', hoursAgo: 52, views: 98 },
  { seller: 'lan', category: 'dien-lanh', title: 'Máy lạnh Horizon 1HP', price: 3_200_000, condition: 'good', attrs: { 'Hãng': 'Horizon', 'Công suất': '1 HP' }, desc: 'Máy lạnh dùng 2 năm, lạnh nhanh, đã vệ sinh bơm gas. Tặng ống đồng 3m.', hoursAgo: 100, views: 71 },
  { seller: 'khoa', category: 'dien-lanh', title: 'Lò vi sóng Sharp Carousel 20L', price: 850_000, condition: 'good', attrs: { 'Hãng': 'Sharp', 'Dung tích': '20 lít' }, desc: 'Dùng tốt, không lỗi. Thanh lý đồ phòng trọ trước khi về quê.', hoursAgo: 24, views: 35 },
  // Thời trang
  { seller: 'mai', category: 'thoi-trang', title: 'Túi xách Michael Kors da màu be, mới 95%', price: 650_000, oldPrice: 850_000, condition: 'like_new', attrs: { 'Thương hiệu': 'Michael Kors', 'Màu sắc': 'Be' }, desc: 'Túi đeo vai, đi 2–3 lần, không trầy. Có dust bag. Freeship nội thành.', shipping: true, priority: true, hoursAgo: 11, views: 121 },
  { seller: 'mai', category: 'thoi-trang', title: 'Giày Nike Air Force 1 trắng size 40', price: 1_150_000, condition: 'good', attrs: { 'Thương hiệu': 'Nike', 'Size': '40' }, desc: 'Auth 100%, mua ở Nike store, đi khoảng 10 lần, đã vệ sinh. Có box.', shipping: true, hoursAgo: 36, views: 104 },
  { seller: 'vy', category: 'thoi-trang', title: 'Đồng hồ Casio G-Shock điện tử đen', price: 1_900_000, condition: 'like_new', attrs: { 'Thương hiệu': 'Casio', 'Dòng': 'G-Shock', 'Bảo hành': 'Còn 8 tháng' }, desc: 'Chính hãng Anh Khuê, còn bảo hành. Đeo ít, mặt kính không xước.', shipping: true, hoursAgo: 58, views: 66 },
  { seller: 'mai', category: 'thoi-trang', title: 'Áo khoác bomber cam đất size M', price: 280_000, condition: 'good', attrs: { 'Size': 'M', 'Màu sắc': 'Cam đất' }, desc: 'Áo mặc đi Đà Lạt 1 lần, vải dày vừa, khoá kéo trơn. Đã giặt sạch.', shipping: true, hoursAgo: 140, views: 40 },
  { seller: 'khoa', category: 'thoi-trang', title: 'Balo laptop Tomtoc 15.6" chống sốc', price: 380_000, condition: 'good', attrs: { 'Thương hiệu': 'Tomtoc' }, desc: 'Balo đi học, nhiều ngăn, chống nước nhẹ. Còn mới 90%.', shipping: true, hoursAgo: 72, views: 29 },
  // Mẹ & bé
  { seller: 'lan', category: 'me-be', title: 'Xe đẩy em bé gấp gọn, mái che đỏ', price: 950_000, condition: 'good', attrs: { 'Độ tuổi': '6 tháng – 3 tuổi' }, desc: 'Xe đẩy nhẹ, gấp 1 tay, có mái che và giỏ để đồ. Bé lớn không dùng nữa nên pass lại.', shipping: true, priority: true, hoursAgo: 15, views: 88 },
  { seller: 'lan', category: 'me-be', title: 'Bộ đồ chơi xếp hình LEGO Duplo 85 chi tiết', price: 550_000, condition: 'like_new', attrs: { 'Thương hiệu': 'LEGO', 'Độ tuổi': '1,5–5 tuổi' }, desc: 'Đầy đủ chi tiết, đã tiệt trùng sạch sẽ. Kèm hộp đựng.', shipping: true, hoursAgo: 44, views: 52 },
  { seller: 'lan', category: 'me-be', title: 'Cũi em bé gỗ trắng kèm nệm', price: 1_200_000, condition: 'good', attrs: { 'Chất liệu': 'Gỗ sơn trắng', 'Độ tuổi': '0–3 tuổi' }, desc: 'Cũi chắc chắn, có bánh xe, chỉnh được độ cao. Kèm nệm và ga. Bé lớn ngủ giường riêng nên bán.', hoursAgo: 160, views: 21 },
  // Thú cưng
  { seller: 'thao', category: 'thu-cung', title: 'Bé Corgi cái 3 tháng, đã tiêm 2 mũi', price: 6_500_000, condition: 'good', attrs: { 'Giống': 'Corgi', 'Giới tính': 'Cái', 'Độ tuổi': '3 tháng', 'Tiêm phòng': '2 mũi' }, desc: 'Bé khoẻ mạnh, ăn uống tốt, đã tẩy giun. Có sổ tiêm. Ưu tiên người thật sự yêu chó.', priority: true, hoursAgo: 13, views: 302 },
  { seller: 'thao', category: 'thu-cung', title: 'Mèo Anh lông ngắn xám 2 tháng', price: 3_800_000, condition: 'good', attrs: { 'Giống': 'Anh lông ngắn', 'Giới tính': 'Đực', 'Độ tuổi': '2 tháng' }, desc: 'Mèo nhà đẻ, mắt tròn, mặt bánh bao. Đã biết đi vệ sinh đúng chỗ. Tặng kèm cát và hạt.', hoursAgo: 30, views: 176 },
  { seller: 'thao', category: 'thu-cung', title: 'Lồng chim gỗ tròn treo hiên', price: 250_000, condition: 'fair', attrs: { 'Loại': 'Phụ kiện' }, desc: 'Lồng gỗ còn chắc, có vài vết trầy, đủ móc treo. Phù hợp chim chào mào, vành khuyên.', hoursAgo: 200, views: 18 },
  // Thể thao
  { seller: 'son', category: 'the-thao', title: 'Xe đạp địa hình Giant xanh dương size M', price: 6_200_000, oldPrice: 7_000_000, condition: 'good', attrs: { 'Thương hiệu': 'Giant', 'Size khung': 'M', 'Phanh': 'Đĩa' }, desc: 'Xe đi làm và leo dốc cuối tuần, phuộc trước nhún êm, phanh đĩa ăn. Đã bảo dưỡng, thay xích và má phanh mới.', shipping: false, priority: true, hoursAgo: 16, views: 134 },
  { seller: 'son', category: 'the-thao', title: 'Cặp tạ tay bọc cao su 5kg', price: 450_000, condition: 'good', attrs: { 'Trọng lượng': '5 kg/tay' }, desc: 'Tạ đúc bọc cao su, không trầy sàn, cầm chắc tay. Tập tại nhà rất tiện.', hoursAgo: 66, views: 47 },
  { seller: 'vy', category: 'the-thao', title: 'Bộ vợt tennis Prince và Yonex', price: 1_700_000, condition: 'like_new', attrs: { 'Thương hiệu': 'Yonex, Prince' }, desc: 'Vợt chính hãng, đã căng cước, khung không nứt. Bán cả bộ vì chuyển sang chơi cầu lông. Kèm bao vợt.', shipping: true, hoursAgo: 90, views: 39 },
  { seller: 'tuan', category: 'the-thao', title: 'Lều cắm trại 4 người Naturehike', price: 1_200_000, oldPrice: 1_500_000, condition: 'good', attrs: { 'Thương hiệu': 'Naturehike', 'Sức chứa': '4 người' }, desc: 'Lều 2 lớp chống mưa tốt, dựng nhanh 5 phút. Đi 3 chuyến, không rách.', hoursAgo: 110, views: 33 },
  // Sách, nhạc cụ, game
  { seller: 'son', category: 'giai-tri', title: 'Đàn guitar acoustic Yamaha', price: 1_700_000, condition: 'good', attrs: { 'Thương hiệu': 'Yamaha', 'Loại': 'Acoustic' }, desc: 'Đàn âm hay, cần thẳng, dây mới thay. Tặng bao đàn, capo, pick. Phù hợp người mới tập.', shipping: true, hoursAgo: 22, views: 81 },
  { seller: 'khoa', category: 'giai-tri', title: 'Combo 20 cuốn sách kỹ năng & kinh tế', price: 600_000, condition: 'good', attrs: { 'Thể loại': 'Kỹ năng, kinh tế' }, desc: 'Gồm Đắc Nhân Tâm, Nhà Giả Kim, Tư duy nhanh và chậm, Atomic Habits… Sách còn mới, không ghi chú.', shipping: true, hoursAgo: 38, views: 67 },
  { seller: 'anh', category: 'giai-tri', title: 'Combo board game Codenames, Pandemic, Red Rising', price: 890_000, condition: 'like_new', attrs: { 'Thể loại': 'Board game', 'Số người chơi': '2–8' }, desc: 'Ba hộp bản tiếng Anh, chơi vài lần với bạn bè, đủ thẻ và quân. Phù hợp đi chơi nhóm, cắm trại.', shipping: true, hoursAgo: 80, views: 30 },
  { seller: 'hung', category: 'giai-tri', title: 'Đàn piano điện 88 phím', price: 7_900_000, oldPrice: 8_900_000, condition: 'like_new', attrs: { 'Loại': 'Piano điện', 'Số phím': '88 phím nặng', 'Bảo hành': 'Còn 18 tháng' }, desc: 'Đàn mỏng nhẹ, phím nặng như đàn cơ. Kèm chân đàn, pedal. Còn bảo hành 18 tháng.', shipping: true, hoursAgo: 130, views: 59 },
  // Đã bán (để có đơn hàng & đánh giá)
  { seller: 'hung', category: 'dien-thoai', title: 'AirPods Pro chính hãng, fullbox', price: 4_100_000, condition: 'like_new', attrs: { 'Hãng': 'Apple' }, desc: 'Fullbox, bảo hành Apple 8 tháng.', shipping: true, hoursAgo: 300, views: 220, status: 'sold' },
  { seller: 'tuan', category: 'xe-may', title: 'Honda Future 125 đen, máy zin', price: 15_500_000, condition: 'good', attrs: { 'Hãng': 'Honda' }, desc: 'Xe zin, tiết kiệm xăng.', hoursAgo: 500, views: 260, status: 'sold' },
  { seller: 'duc', category: 'dien-lanh', title: 'Quạt đứng inox công nghiệp', price: 1_300_000, condition: 'good', attrs: { 'Loại': 'Quạt đứng' }, desc: 'Quạt thân inox, gió mạnh, ba tốc độ, chỉnh được độ cao.', shipping: true, hoursAgo: 400, views: 90, status: 'sold' },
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
    ['b', '60tr được không anh?', 380] ] },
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

/** [người hỏi, tiêu đề tin, câu hỏi, trả lời, giờ trước] */
export const QUESTIONS: [string, string, string, string | null, number][] = [
  ['vy', 'Giường gỗ 1m6 kèm nệm và tab đầu giường', 'Giường tháo rời chở bằng xe ba gác được không chị?', 'Được em, khung bắt ốc nên tháo ra gọn. Chị có sẵn đồ nghề.', 20],
  ['tuan', 'Giường gỗ 1m6 kèm nệm và tab đầu giường', 'Tab đầu giường có ngăn kéo không ạ?', null, 9],
  ['son', 'Máy ảnh Sony A7 III kèm lens 28-70', 'Máy bao nhiêu shot rồi bạn?', 'Khoảng 18.000 shot, bạn qua xem mình mở phần mềm đếm cho coi.', 5],
  ['anh', 'Máy ảnh Sony A7 III kèm lens 28-70', 'Máy còn bảo hành không ạ?', null, 3],
  ['mai', 'Xe đẩy em bé gấp gọn, mái che đỏ', 'Xe này gấp lại có bỏ vừa cốp xe tay ga không chị?', 'Để ngang trên sàn xe được em, bỏ cốp thì không vừa.', 12],
  ['khoa', 'Đàn guitar acoustic Yamaha', 'Cần đàn có bị cong không bạn?', 'Cần thẳng, mình vừa thay dây tháng trước.', 14],
];

/** [người đăng, tiêu đề, mô tả, danh mục, ngân sách, giờ trước] */
export const WANTED: [string, string, string, string, number | null, number][] = [
  ['vy', 'Cần mua laptop học đồ hoạ, RAM 16GB', 'Mình học năm nhất ngành thiết kế, cần máy chạy được Photoshop và Illustrator. Ưu tiên còn bảo hành.', 'laptop', 14_000_000, 6],
  ['lan', 'Tìm ghế ăn dặm cho bé còn sạch', 'Loại có khay tháo rời, gấp gọn được càng tốt.', 'me-be', 500_000, 11],
  ['khoa', 'Cần tủ lạnh mini cho phòng trọ', 'Dung tích 90 lít trở xuống, chạy êm. Mình tự qua chở.', 'dien-lanh', 1_500_000, 18],
  ['son', 'Tìm xe đạp đường trường size 52', 'Đã qua sử dụng cũng được, khung nhôm, groupset Shimano.', 'the-thao', 8_000_000, 27],
  ['anh', 'Cần mua kệ sách gỗ 5 tầng', 'Cao khoảng 1m8, màu gỗ sáng cho hợp với bàn làm việc.', 'noi-that', 900_000, 33],
  ['mai', 'Tìm máy ảnh film cho người mới', 'Máy cơ, đo sáng còn hoạt động. Có kèm lens càng tốt.', 'dien-tu', 3_000_000, 45],
  ['thao', 'Cần chuồng mèo 2 tầng', 'Mình nuôi 2 bé, cần chuồng cao có khay vệ sinh.', 'thu-cung', 700_000, 52],
];

export interface PastSale {
  seller: string; buyer: string; title: string; desc: string; price: number; daysAgo: number;
  /** Tin đang bán cùng loại của người bán này, dùng chung ảnh */
  photoOf: string;
  ask: string; answer: string; rating: number; comment: string;
}

/** Giao dịch đã hoàn tất từ trước, tạo số đã bán, tỉ lệ phản hồi và đánh giá cho hồ sơ người bán */
export const PAST_SALES: PastSale[] = [
  { seller: 'hung', buyer: 'son', photoOf: 'iPhone 14 Pro Max 256GB tím, pin 89%', title: 'iPhone 14 Pro Max 128GB tím, pin 92%', desc: 'Máy quốc tế, zin áp suất, đủ hộp cáp.', price: 17_200_000, daysAgo: 24, ask: 'Máy bản quốc tế hay lock vậy anh?', answer: 'Quốc tế em nhé, em kiểm tra IMEI thoải mái.', rating: 5, comment: 'Máy đúng tình trạng, pin đúng 92% như shop nói.' },
  { seller: 'hung', buyer: 'thao', photoOf: 'MacBook Air M2 13" 8/256GB Midnight', title: 'MacBook Air M2 16/512GB Midnight', desc: 'Sạc 64 lần, còn bảo hành Apple 3 tháng.', price: 22_500_000, daysAgo: 47, ask: 'Máy có bị trầy cạnh không ạ?', answer: 'Có một vết xước nhỏ gần cổng sạc, anh gửi hình cho em.', rating: 5, comment: 'Shop nói rõ chỗ trầy trước khi bán, máy chạy tốt.' },
  { seller: 'hung', buyer: 'mai', photoOf: 'iPad Air 4 64GB WiFi xám, kèm bút', title: 'iPad Air 4 256GB WiFi xám', desc: 'Màn hình đẹp, không ám ố.', price: 9_300_000, daysAgo: 61, ask: 'Có kèm bao da không anh?', answer: 'Có em, anh tặng bao da và dán màn.', rating: 4, comment: 'Máy tốt, hộp hơi móp do vận chuyển.' },
  { seller: 'tuan', buyer: 'duc', photoOf: 'Honda PCX 160 2022 đen, biển 43', title: 'Honda PCX 160 2021 đen, 14.000 km', desc: 'Xe chính chủ, vừa thay lốp sau.', price: 58_000_000, daysAgo: 38, ask: 'Xe sang tên được liền không anh?', answer: 'Được bạn, mình ra công chứng trong ngày.', rating: 5, comment: 'Giấy tờ rõ ràng, sang tên trong một buổi.' },
  { seller: 'tuan', buyer: 'vy', photoOf: 'Lều cắm trại 4 người Naturehike', title: 'Lều Naturehike 2 người, ít dùng', desc: 'Dùng ba chuyến, không rách.', price: 850_000, daysAgo: 19, ask: 'Lều có chống mưa tốt không anh?', answer: 'Mưa vừa thì ổn em, anh gửi kèm tấm lót sàn.', rating: 5, comment: 'Lều sạch, đủ cọc và dây, gói rất gọn.' },
  { seller: 'khoa', buyer: 'hung', photoOf: 'Laptop Dell XPS 13 9310 i7 16GB', title: 'Dell XPS 13 9310 i5 8GB', desc: 'Máy đi học, pin còn khoảng 6 tiếng.', price: 10_800_000, daysAgo: 12, ask: 'Pin chai bao nhiêu phần trăm em?', answer: 'Còn 84% anh, em chụp báo cáo pin gửi anh rồi.', rating: 5, comment: 'Bạn bán trung thực, gửi đủ báo cáo pin và ổ cứng.' },
  { seller: 'khoa', buyer: 'lan', photoOf: 'Combo 20 cuốn sách kỹ năng & kinh tế', title: 'Combo 12 cuốn sách kinh tế', desc: 'Sách còn mới, vài cuốn có gạch bút chì.', price: 360_000, daysAgo: 27, ask: 'Sách có bị ố vàng không em?', answer: 'Không chị, em để trong tủ kính.', rating: 4, comment: 'Sách ổn so với giá, có hai cuốn gạch chân hơi nhiều.' },
  { seller: 'khoa', buyer: 'anh', photoOf: 'Balo laptop Tomtoc 15.6" chống sốc', title: 'Balo laptop Tomtoc 14"', desc: 'Khoá kéo còn trơn, không rách.', price: 320_000, daysAgo: 33, ask: 'Balo vừa máy 15 inch không bạn?', answer: 'Không vừa đâu bạn, tối đa 14 inch thôi.', rating: 5, comment: 'Tư vấn kỹ, hàng đúng hình.' },
  { seller: 'mai', buyer: 'thao', photoOf: 'Túi xách Michael Kors da màu be, mới 95%', title: 'Túi đeo chéo Michael Kors màu be', desc: 'Da mềm, khoá còn sáng.', price: 720_000, daysAgo: 16, ask: 'Có hoá đơn không chị?', answer: 'Mình còn túi vải và thẻ, hoá đơn thì thất lạc rồi.', rating: 5, comment: 'Túi đẹp hơn trong ảnh, gói cẩn thận.' },
  { seller: 'mai', buyer: 'vy', photoOf: 'Giày Nike Air Force 1 trắng size 40', title: 'Giày Nike Air Force 1 trắng size 38', desc: 'Đi vài lần, đế còn dày.', price: 980_000, daysAgo: 44, ask: 'Size này form rộng hay ôm vậy chị?', answer: 'Hơi rộng em, chân bè thì đi vừa đẹp.', rating: 4, comment: 'Giày thật, mũi có nếp gấp nhẹ như mô tả.' },
  { seller: 'duc', buyer: 'khoa', photoOf: 'Máy giặt cửa ngang Inverter 8kg trắng', title: 'Máy giặt cửa ngang 9kg, bao lắp đặt', desc: 'Vắt êm, bảo hành 3 tháng.', price: 4_100_000, daysAgo: 21, ask: 'Anh có chở ra Thủ Đức không?', answer: 'Có em, anh giao và lắp luôn trong ngày.', rating: 5, comment: 'Giao tận phòng, lắp xong chạy thử rồi mới về.' },
  { seller: 'duc', buyer: 'son', photoOf: 'Smart TV Samsung 55" 4K Crystal UHD', title: 'Smart TV Samsung 50" 4K', desc: 'Màn không sọc, kèm remote.', price: 5_600_000, daysAgo: 52, ask: 'TV có điểm chết nào không anh?', answer: 'Không em, anh quay video nền trắng nền đen cho em xem.', rating: 4, comment: 'Hình đẹp, thiếu ốc treo tường nhưng anh gửi bù sau.' },
  { seller: 'lan', buyer: 'mai', photoOf: 'Xe đẩy em bé gấp gọn, mái che đỏ', title: 'Xe đẩy em bé hai chiều, mái che đỏ', desc: 'Đã giặt nệm, bánh còn tốt.', price: 1_100_000, daysAgo: 29, ask: 'Xe đẩy nặng không chị?', answer: 'Khoảng 7 kg em, chị xách một tay được.', rating: 5, comment: 'Xe sạch, chị chủ còn tặng thêm màn chống muỗi.' },
  { seller: 'lan', buyer: 'tuan', photoOf: 'Bộ đồ chơi xếp hình LEGO Duplo 85 chi tiết', title: 'LEGO Duplo 60 chi tiết', desc: 'Đủ chi tiết, đã rửa sạch.', price: 390_000, daysAgo: 57, ask: 'Có thiếu miếng nào không chị?', answer: 'Đủ hết em, chị đếm lại theo sách rồi.', rating: 5, comment: 'Đủ chi tiết, bé nhà mình rất thích.' },
  { seller: 'son', buyer: 'hung', photoOf: 'Cặp tạ tay bọc cao su 5kg', title: 'Cặp tạ tay bọc cao su 7,5kg', desc: 'Cao su không bong, tay cầm nhám.', price: 620_000, daysAgo: 14, ask: 'Ship ra Hà Nội phí bao nhiêu em?', answer: 'Mình tính phí chung của sàn thôi anh.', rating: 5, comment: 'Đóng gói chắc, tạ còn rất mới.' },
  { seller: 'son', buyer: 'anh', photoOf: 'Đàn guitar acoustic Yamaha', title: 'Guitar Yamaha acoustic kèm bao đàn', desc: 'Action thấp, dễ bấm cho người mới.', price: 1_550_000, daysAgo: 41, ask: 'Đàn hợp cho người mới tập không bạn?', answer: 'Hợp đó bạn, mình hạ action rồi nên bấm nhẹ.', rating: 5, comment: 'Đàn dễ bấm, âm ấm, có tặng capo.' },
  { seller: 'vy', buyer: 'khoa', photoOf: 'Đồng hồ Casio G-Shock điện tử đen', title: 'Casio G-Shock DW-5600 đen', desc: 'Pin mới thay, dây không nứt.', price: 1_250_000, daysAgo: 9, ask: 'Đồng hồ còn thẻ bảo hành không chị?', answer: 'Còn em, thẻ và hộp đủ.', rating: 5, comment: 'Hàng chính hãng, tra được mã bảo hành.' },
  { seller: 'vy', buyer: 'son', photoOf: 'Bộ vợt tennis Prince và Yonex', title: 'Vợt tennis Yonex 300g', desc: 'Khung nguyên, cước căng 24kg.', price: 1_150_000, daysAgo: 23, ask: 'Vợt có nứt khung chỗ nào không bạn?', answer: 'Không bạn, mình chụp kỹ vành vợt gửi bạn rồi.', rating: 4, comment: 'Vợt tốt, cán quấn hơi mòn nên phải thay.' },
  { seller: 'thao', buyer: 'lan', photoOf: 'Lồng chim gỗ tròn treo hiên', title: 'Lồng chim gỗ tròn cỡ nhỏ', desc: 'Lồng cũ nhưng nan chắc.', price: 180_000, daysAgo: 35, ask: 'Lồng cao bao nhiêu vậy em?', answer: 'Khoảng 45 cm chị, tính cả móc treo.', rating: 5, comment: 'Lồng chắc chắn, đúng kích thước.' },
  { seller: 'anh', buyer: 'duc', photoOf: 'Loa Marshall Willen đen', title: 'Loa Marshall Emberton đen', desc: 'Loa nghe trong phòng, pin tốt.', price: 2_400_000, daysAgo: 18, ask: 'Pin nghe được mấy tiếng bạn?', answer: 'Khoảng 18 tiếng ở mức âm lượng vừa bạn nhé.', rating: 5, comment: 'Loa hay, bạn bán trả lời nhanh.' },
  { seller: 'anh', buyer: 'vy', photoOf: 'Màn hình LG 27" 4K UltraFine IPS', title: 'Màn hình LG 24" IPS Full HD', desc: 'Không điểm chết, kèm cáp HDMI.', price: 2_100_000, daysAgo: 49, ask: 'Màn có hở sáng không bạn?', answer: 'Hở nhẹ góc phải, nhìn nền đen mới thấy.', rating: 4, comment: 'Đúng như bạn bán nói, dùng làm việc rất ổn.' },
];
