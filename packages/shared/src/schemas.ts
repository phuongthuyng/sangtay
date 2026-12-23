import { z } from 'zod';
import { CATEGORIES, CONDITIONS, SORTS } from './categories';

const phoneVN = z.string().trim().regex(/^(0|\+84)(3|5|7|8|9)\d{8}$/, 'Số điện thoại không hợp lệ');
const categorySlugs = CATEGORIES.map((c) => c.slug) as [string, ...string[]];
const conditionValues = CONDITIONS.map((c) => c.value) as [string, ...string[]];
const sortValues = SORTS.map((s) => s.value) as [string, ...string[]];

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Tên tối thiểu 2 ký tự').max(60),
  phone: phoneVN,
  email: z.email('Email không hợp lệ').optional().or(z.literal('').transform(() => undefined)),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(100),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  /** Số điện thoại hoặc email */
  identifier: z.string().trim().min(3, 'Nhập số điện thoại hoặc email'),
  password: z.string().min(1, 'Nhập mật khẩu'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(300).optional(),
  province: z.string().optional(),
  district: z.string().optional(),
  avatarUrl: z.string().optional(),
  phone: phoneVN.optional(),
  isShop: z.boolean().optional(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const listingInputSchema = z.object({
  title: z.string().trim().min(8, 'Tiêu đề tối thiểu 8 ký tự').max(100, 'Tiêu đề tối đa 100 ký tự'),
  description: z.string().trim().min(20, 'Mô tả tối thiểu 20 ký tự').max(3000),
  price: z.coerce.number().int().min(0, 'Giá không hợp lệ').max(100_000_000_000),
  negotiable: z.boolean().default(false),
  category: z.enum(categorySlugs, 'Chọn danh mục'),
  condition: z.enum(conditionValues, 'Chọn tình trạng'),
  province: z.string().min(1, 'Chọn tỉnh/thành'),
  district: z.string().min(1, 'Chọn quận/huyện'),
  allowShipping: z.boolean().default(false),
  attributes: z.record(z.string(), z.string()).default({}),
  images: z.array(z.string()).min(1, 'Thêm ít nhất 1 ảnh').max(12, 'Tối đa 12 ảnh'),
  /** Vị trí gần đúng (ghim trên bản đồ hoặc GPS). Bỏ trống → lấy theo quận/huyện */
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  /** Địa chỉ gợi ý (phường, đường) — chỉ dùng để tìm toạ độ, không hiển thị công khai */
  address: z.string().trim().max(200).optional(),
});
export type ListingInput = z.infer<typeof listingInputSchema>;

export const listingQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().optional(),
  province: z.string().optional(),
  district: z.string().optional(),
  brand: z.string().optional(),
  /** Chỉ tin còn bảo hành */
  warranty: z.coerce.boolean().optional(),
  /** Chỉ người bán đã xác thực */
  verified: z.coerce.boolean().optional(),
  sellerType: z.enum(['personal', 'shop']).optional(),
  /** Danh sách id, cách nhau bằng dấu phẩy (tin vừa xem) */
  ids: z.string().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  condition: z.string().optional(),
  shipping: z.coerce.boolean().optional(),
  sellerId: z.string().optional(),
  /** Vị trí người xem → tính khoảng cách, lọc "gần bạn" */
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(1).max(500).optional(),
  sort: z.enum(sortValues).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export type ListingQuery = z.infer<typeof listingQuerySchema>;

export const listingStatusSchema = z.object({ status: z.enum(['active', 'sold', 'hidden']) });

export const messageInputSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export const imageMessageSchema = z.object({
  imageUrl: z.string().min(1).max(500).refine((u) => /^(https:\/\/|\/uploads\/)/.test(u), 'Ảnh không hợp lệ'),
});

export const offerInputSchema = z.object({
  amount: z.coerce.number().int().min(1_000, 'Giá đề nghị tối thiểu 1.000 đ').max(100_000_000_000),
});

export const offerResponseSchema = z.object({ accept: z.boolean() });

export const REPORT_REASONS = [
  { value: 'fake', label: 'Hàng giả, hàng nhái' },
  { value: 'scam', label: 'Có dấu hiệu lừa đảo' },
  { value: 'wrong_info', label: 'Thông tin hoặc hình ảnh sai' },
  { value: 'sold', label: 'Đã bán nhưng chưa gỡ tin' },
  { value: 'banned', label: 'Hàng cấm mua bán' },
  { value: 'other', label: 'Lý do khác' },
] as const;

export const reportInputSchema = z.object({
  reason: z.enum(REPORT_REASONS.map((r) => r.value) as [string, ...string[]], 'Chọn lý do'),
  detail: z.string().trim().max(500).optional(),
});

export const startConversationSchema = z.object({
  listingId: z.string().min(1),
  message: z.string().trim().max(2000).optional(),
});

export const PAYMENT_METHODS = [
  { value: 'vnpay', label: 'VNPay', hint: 'Thẻ ATM, Visa/Master, QR ngân hàng — Sang Tay giữ tiền đến khi bạn nhận hàng' },
  { value: 'bank', label: 'Chuyển khoản VietQR', hint: 'Quét mã QR bằng app ngân hàng bất kỳ' },
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)', hint: 'Trả tiền mặt cho shipper' },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value'];

export const orderInputSchema = z.object({
  listingId: z.string().min(1),
  paymentMethod: z.enum(['vnpay', 'bank', 'cod'], 'Chọn phương thức thanh toán'),
  shippingName: z.string().trim().min(2, 'Nhập họ tên người nhận'),
  shippingPhone: phoneVN,
  shippingAddress: z.string().trim().min(8, 'Nhập địa chỉ nhận hàng'),
  note: z.string().trim().max(300).optional(),
  deliveryMethod: z.enum(['shipping', 'meetup']).optional(),
  voucherCode: z.string().trim().toUpperCase().max(30).optional(),
});
export type OrderInput = z.infer<typeof orderInputSchema>;

export const googleLoginSchema = z.object({ idToken: z.string().min(20, 'Thiếu Google ID token') });

export const forgotPasswordSchema = z.object({ email: z.email('Email không hợp lệ') });

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'Liên kết không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(100),
});

export const pushTokenSchema = z.object({
  token: z.string().regex(/^Expo(nent)?PushToken\[.+\]$/, 'Push token không hợp lệ'),
  platform: z.enum(['ios', 'android', 'web']).default('android'),
});

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export const DELIVERY_METHODS = [
  { value: 'shipping', label: 'Giao hàng tận nơi', hint: 'Người bán gửi hàng đến địa chỉ của bạn' },
  { value: 'meetup', label: 'Hẹn gặp trực tiếp', hint: 'Tự hẹn địa điểm với người bán, miễn phí' },
] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number]['value'];

/** Phí cố định cho bản demo */
export const SHIPPING_FEE = 30_000;
export const serviceFee = (amount: number) => Math.min(Math.round(amount * 0.01 / 1000) * 1000, 50_000);

export interface VoucherRule { type: 'shipping' | 'fixed' | 'percent'; value: number; maxDiscount: number | null; minOrder: number }

/** Số tiền được giảm; bằng 0 khi đơn chưa đủ điều kiện */
export function voucherDiscount(v: VoucherRule, amount: number, shippingFee: number): number {
  if (amount < v.minOrder) return 0;
  if (v.type === 'shipping') return Math.min(v.value, shippingFee);
  const raw = v.type === 'fixed' ? v.value : Math.round((amount * v.value) / 100 / 1000) * 1000;
  return Math.min(raw, v.maxDiscount ?? raw, amount);
}
