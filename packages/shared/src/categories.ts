export interface Category {
  slug: string;
  name: string;
  /** Tên icon Lucide (kebab-case), dùng chung cho web (lucide-react) và mobile (lucide-react-native) */
  icon: string;
  /** Cặp màu gradient cho ảnh minh hoạ khi tin chưa có ảnh */
  tint: [string, string];
}

export const CATEGORIES: Category[] = [
  { slug: 'dien-thoai', name: 'Điện thoại', icon: 'smartphone', tint: ['#e8edff', '#c9d4ff'] },
  { slug: 'laptop', name: 'Laptop & Máy tính', icon: 'laptop', tint: ['#ece9ff', '#d4cdfd'] },
  { slug: 'xe-may', name: 'Xe máy', icon: 'motorbike', tint: ['#fff0e6', '#ffd6bd'] },
  { slug: 'o-to', name: 'Ô tô', icon: 'car', tint: ['#e6f6ef', '#c2ead8'] },
  { slug: 'bat-dong-san', name: 'Phòng trọ & Nhà', icon: 'house', tint: ['#e7f3fb', '#c6e2f5'] },
  { slug: 'dien-tu', name: 'Điện tử & Máy ảnh', icon: 'camera', tint: ['#eef0f4', '#d5dae4'] },
  { slug: 'noi-that', name: 'Nội thất & Gia dụng', icon: 'sofa', tint: ['#f6efe4', '#ead9bf'] },
  { slug: 'dien-lanh', name: 'Điện lạnh', icon: 'refrigerator', tint: ['#e6f7fa', '#c3e9f1'] },
  { slug: 'thoi-trang', name: 'Thời trang', icon: 'shirt', tint: ['#fdeef3', '#f8d0de'] },
  { slug: 'me-be', name: 'Mẹ & Bé', icon: 'baby', tint: ['#fff6e0', '#fde5a8'] },
  { slug: 'thu-cung', name: 'Thú cưng', icon: 'paw-print', tint: ['#f1f7e6', '#dbeac0'] },
  { slug: 'the-thao', name: 'Thể thao & Xe đạp', icon: 'dumbbell', tint: ['#e9f5f2', '#c8e7df'] },
  { slug: 'giai-tri', name: 'Sách, Nhạc cụ & Game', icon: 'gamepad-2', tint: ['#f3ecfb', '#e0cff5'] },
];

export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);

export const CONDITIONS = [
  { value: 'new', label: 'Mới 100%' },
  { value: 'like_new', label: 'Như mới (99%)' },
  { value: 'good', label: 'Đã dùng – còn tốt' },
  { value: 'fair', label: 'Đã dùng – có trầy xước' },
] as const;
export type Condition = (typeof CONDITIONS)[number]['value'];
export const conditionLabel = (v: string) => CONDITIONS.find((c) => c.value === v)?.label ?? v;

export const SORTS = [
  { value: 'newest', label: 'Tin mới nhất' },
  { value: 'popular', label: 'Xem nhiều nhất' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
  { value: 'nearest', label: 'Gần tôi nhất' },
] as const;
export type SortValue = (typeof SORTS)[number]['value'];

/** Thông số gợi ý khi đăng tin theo từng danh mục */
export const CATEGORY_FIELDS: Record<string, string[]> = {
  'dien-thoai': ['Hãng', 'Dòng máy', 'Dung lượng', 'Màu sắc', 'Bảo hành'],
  laptop: ['Hãng', 'CPU', 'RAM', 'Ổ cứng', 'Màn hình'],
  'xe-may': ['Hãng', 'Dòng xe', 'Năm đăng ký', 'Số km đã đi', 'Biển số'],
  'o-to': ['Hãng', 'Dòng xe', 'Năm sản xuất', 'Hộp số', 'Số km', 'Nhiên liệu'],
  'bat-dong-san': ['Loại hình', 'Diện tích', 'Nội thất', 'Giờ giấc'],
  'dien-tu': ['Hãng', 'Model', 'Bảo hành'],
  'noi-that': ['Chất liệu', 'Kích thước', 'Hãng'],
  'dien-lanh': ['Hãng', 'Dung tích / Công suất', 'Inverter'],
  'thoi-trang': ['Thương hiệu', 'Size', 'Màu sắc'],
  'me-be': ['Thương hiệu', 'Độ tuổi'],
  'thu-cung': ['Giống', 'Giới tính', 'Độ tuổi', 'Tiêm phòng'],
  'the-thao': ['Thương hiệu', 'Kích thước / Trọng lượng'],
  'giai-tri': ['Thể loại', 'Thương hiệu'],
};

/** Tên thông số chứa thương hiệu, tuỳ danh mục */
export const BRAND_FIELDS = ['Hãng', 'Thương hiệu'];
export const WARRANTY_FIELD = 'Bảo hành';
