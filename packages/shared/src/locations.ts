/** Tỉnh/thành và quận/huyện phổ biến (rút gọn cho bản demo) */
export const PROVINCES: { name: string; districts: string[] }[] = [
  { name: 'TP.HCM', districts: ['Quận 1', 'Quận 3', 'Quận 5', 'Quận 7', 'Quận 10', 'Bình Thạnh', 'Phú Nhuận', 'Gò Vấp', 'Tân Bình', 'TP. Thủ Đức'] },
  { name: 'Hà Nội', districts: ['Ba Đình', 'Hoàn Kiếm', 'Đống Đa', 'Cầu Giấy', 'Hai Bà Trưng', 'Thanh Xuân', 'Tây Hồ', 'Nam Từ Liêm', 'Long Biên'] },
  { name: 'Đà Nẵng', districts: ['Hải Châu', 'Thanh Khê', 'Sơn Trà', 'Ngũ Hành Sơn', 'Liên Chiểu'] },
  { name: 'Cần Thơ', districts: ['Ninh Kiều', 'Cái Răng', 'Bình Thủy'] },
  { name: 'Hải Phòng', districts: ['Lê Chân', 'Ngô Quyền', 'Hồng Bàng'] },
  { name: 'Bình Dương', districts: ['Thủ Dầu Một', 'Dĩ An', 'Thuận An'] },
  { name: 'Đồng Nai', districts: ['Biên Hòa', 'Long Khánh'] },
  { name: 'Khánh Hòa', districts: ['Nha Trang', 'Cam Ranh'] },
];
export const PROVINCE_NAMES = PROVINCES.map((p) => p.name);
