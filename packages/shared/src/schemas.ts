import { z } from 'zod';
import { CATEGORIES, CONDITIONS, SORTS } from './categories';
import { SHIPPING_PROVINCES } from './shipping';

const phoneVN = z.string().trim().regex(/^(0|\+84)(3|5|7|8|9)\d{8}$/, 'Số điện thoại không hợp lệ');
const imageUrl = z.string().min(1).max(500).refine((u) => /^(https:\/\/|\/uploads\/)/.test(u), 'Ảnh không hợp lệ');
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
  name: z.string().trim().min(2, 'Tên tối thiểu 2 ký tự').max(60, 'Tên tối đa 60 ký tự').optional(),
  bio: z.string().trim().max(300, 'Giới thiệu tối đa 300 ký tự').optional(),
  province: z.string().max(60).optional(),
  district: z.string().max(60).optional(),
  avatarUrl: imageUrl.optional(),
  phone: phoneVN.optional(),
  isShop: z.boolean().optional(),
  showPhone: z.boolean().optional(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const listingInputSchema = z.object({
  title: z.string().trim().min(8, 'Tiêu đề tối thiểu 8 ký tự').max(100, 'Tiêu đề tối đa 100 ký tự'),
  description: z.string().trim().min(20, 'Mô tả tối thiểu 20 ký tự').max(3000),
  price: z.coerce.number().int().min(0, 'Giá không hợp lệ').max(100_000_000_000),
  negotiable: z.boolean().default(false),
  category: z.enum(categorySlugs, 'Chọn danh mục'),
  condition: z.enum(conditionValues, 'Chọn tình trạng'),
  province: z.string().min(1, 'Chọn tỉnh/thành').max(60),
  district: z.string().min(1, 'Chọn quận/huyện').max(60),
  allowShipping: z.boolean().default(false),
  attributes: z.record(z.string().max(60), z.string().max(200)).refine((a) => Object.keys(a).length <= 30, 'Quá nhiều thông số').default({}),
  images: z.array(imageUrl).min(1, 'Thêm ít nhất 1 ảnh').max(12, 'Tối đa 12 ảnh'),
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
  /** Chỉ tin đang giảm giá */
  discount: z.coerce.boolean().optional(),
  sellerId: z.uuid().optional(),
  /** Vị trí người xem → tính khoảng cách, lọc "gần bạn" */
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(1).max(500).optional(),
  /** Mặc định: phù hợp nhất khi có từ khoá, mới nhất khi không */
  sort: z.enum(sortValues).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export type ListingQuery = z.infer<typeof listingQuerySchema>;

export const MAX_SAVED_SEARCHES = 20;
const savedSearchKeys = ['q', 'category', 'province', 'district', 'brand', 'warranty', 'verified', 'sellerType', 'minPrice', 'maxPrice', 'condition', 'shipping', 'discount'] as const;
/** Bỏ trang, thứ tự và vị trí: chỉ giữ những gì mô tả món đồ cần tìm */
export const savedSearchQuery = (params: Record<string, string>) =>
  Object.fromEntries(savedSearchKeys.flatMap((k) => (params[k] ? [[k, params[k]]] : [])));
export const savedSearchInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  query: z.record(z.string(), z.string().max(200)).transform(savedSearchQuery).refine((q) => Object.keys(q).length > 0, 'Hãy nhập từ khoá hoặc chọn bộ lọc trước khi lưu'),
});

export const questionInputSchema = z.object({ body: z.string().trim().min(5, 'Câu hỏi quá ngắn').max(300) });
export const answerInputSchema = z.object({ answer: z.string().trim().min(1, 'Nhập câu trả lời').max(500) });

export const WANTED_DAYS = 30;
export const wantedInputSchema = z.object({
  title: z.string().trim().min(5, 'Mô tả món cần mua ít nhất 5 ký tự').max(80),
  description: z.string().trim().max(500).optional(),
  category: z.enum(categorySlugs, 'Chọn danh mục'),
  maxPrice: z.coerce.number().int().min(1_000).max(100_000_000_000).nullish(),
  province: z.string().min(1, 'Chọn khu vực'),
  district: z.string().optional(),
});
export type WantedInput = z.infer<typeof wantedInputSchema>;
export const wantedQuerySchema = z.object({
  category: z.string().optional(),
  province: z.string().optional(),
  mine: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export const wantedOfferSchema = z.object({ listingId: z.uuid('Chọn tin muốn chào'), message: z.string().trim().max(500).optional() });

export const listingStatusSchema = z.object({
  status: z.enum(['active', 'sold', 'hidden']),
  /** Khi đánh dấu đã bán: người mua, chọn trong số người đã chat về tin này */
  buyerId: z.uuid().optional(),
});

/** Mỗi tin được đẩy lên đầu miễn phí một lần trong khoảng này */
export const BUMP_COOLDOWN_HOURS = 72;
export const nextBumpAt = (l: { bumpedAt: string | Date }) => new Date(new Date(l.bumpedAt).getTime() + BUMP_COOLDOWN_HOURS * 3_600_000);

export const PROMOTION = { price: 15_000, days: 7 } as const;

/** Giá chốt trong chat được giữ cho người mua trong khoảng này */
export const OFFER_VALID_HOURS = 72;

export const messageInputSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export const imageMessageSchema = z.object({
  imageUrl,
});

export const offerInputSchema = z.object({
  amount: z.coerce.number().int().min(1_000, 'Giá đề nghị tối thiểu 1.000 đ').max(100_000_000_000),
});

export const offerResponseSchema = z.object({ accept: z.boolean() });

export const MEETUP_MAX_DAYS = 30;

export const meetupInputSchema = z.object({
  at: z.iso.datetime({ offset: true, error: 'Chọn ngày giờ hẹn' })
    .refine((v) => new Date(v).getTime() > Date.now(), 'Giờ hẹn phải ở sau hiện tại')
    .refine((v) => new Date(v).getTime() < Date.now() + MEETUP_MAX_DAYS * 864e5, `Chỉ hẹn được trong ${MEETUP_MAX_DAYS} ngày tới`),
  place: z.string().trim().min(5, 'Nhập địa điểm cụ thể hơn').max(200),
});

export const meetupActionSchema = z.object({ action: z.enum(['accept', 'decline', 'cancel']) });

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

export const USER_REPORT_REASONS = [
  { value: 'scam', label: 'Lừa đảo, chiếm đoạt tiền' },
  { value: 'harassment', label: 'Quấy rối, xúc phạm' },
  { value: 'spam', label: 'Spam, quảng cáo' },
  { value: 'no_show', label: 'Hẹn rồi không đến' },
  { value: 'other', label: 'Lý do khác' },
] as const;

export const userReportInputSchema = z.object({
  reason: z.enum(USER_REPORT_REASONS.map((r) => r.value) as [string, ...string[]], 'Chọn lý do'),
  detail: z.string().trim().max(500).optional(),
});

export const adminReportSchema = z.object({ action: z.enum(['dismiss', 'remove', 'ban']) });
export const adminDisputeSchema = z.object({ refund: z.boolean(), note: z.string().trim().min(5, 'Ghi lý do quyết định').max(500) });
export const adminApprovalSchema = z.object({ approve: z.boolean() });

export const startConversationSchema = z.object({
  listingId: z.uuid('Tin đăng không tồn tại'),
  message: z.string().trim().max(2000).optional(),
});

export const PAYMENT_METHODS = [
  { value: 'vnpay', label: 'VNPay', hint: 'Thẻ ATM, Visa/Master, QR ngân hàng — Sang Tay giữ tiền đến khi bạn nhận hàng' },
  { value: 'bank', label: 'Chuyển khoản VietQR', hint: 'Quét mã QR bằng app ngân hàng bất kỳ' },
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)', hint: 'Trả tiền mặt cho shipper' },
  { value: 'wallet', label: 'Ví Sang Tay', hint: 'Trừ thẳng vào số dư ví' },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value'];

export const orderInputSchema = z.object({
  listingId: z.uuid('Tin đăng không tồn tại'),
  paymentMethod: z.enum(['vnpay', 'bank', 'cod', 'wallet'], 'Chọn phương thức thanh toán'),
  shippingName: z.string().trim().min(2, 'Nhập họ tên người nhận').max(80),
  shippingPhone: phoneVN,
  shippingAddress: z.string().trim().min(8, 'Nhập địa chỉ nhận hàng').max(250),
  shippingProvince: z.enum(SHIPPING_PROVINCES as [string, ...string[]], 'Chọn tỉnh/thành').optional(),
  shippingService: z.enum(['standard', 'express']).optional(),
  note: z.string().trim().max(300).optional(),
  deliveryMethod: z.enum(['shipping', 'meetup']).optional(),
  voucherCode: z.string().trim().toUpperCase().max(30).optional(),
}).refine((o) => o.deliveryMethod === 'meetup' || o.shippingProvince, { path: ['shippingProvince'], message: 'Chọn tỉnh/thành' });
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

export const deleteAccountSchema = z.object({
  /** Bỏ trống với tài khoản chỉ đăng nhập bằng Google */
  password: z.string().max(100).optional(),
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

/** Phí bảo vệ người mua. COD không có vì Sang Tay không giữ tiền của đơn đó */
export const serviceFee = (amount: number, method?: PaymentMethod) =>
  method === 'cod' ? 0 : Math.min(Math.round(amount * 0.01 / 1000) * 1000, 50_000);

/** Thời hạn của từng bước, tính bằng giờ. Quá hạn thì hệ thống tự xử lý để không bên nào bị treo tiền */
export const ORDER_DEADLINE_HOURS = {
  pay: 0.5,
  ship: 72,
  meet: 168,
  /** Từ lúc gửi hàng đến lúc tự hoàn tất, khi người bán tự gửi */
  confirm: 168,
  /** Từ lúc giao thành công đến lúc tự hoàn tất, khi có hành trình vận đơn */
  confirmDelivered: 72,
  confirmMeetup: 72,
  /** Người bán trả lời khiếu nại */
  disputeReply: 72,
} as const;

export const CARRIERS = ['Giao Hàng Nhanh', 'Giao Hàng Tiết Kiệm', 'Viettel Post', 'J&T Express', 'SPX Express', 'VNPost', 'Tự giao'] as const;

export const shipInputSchema = z.object({
  /** Để Sang Tay tạo vận đơn và cho đơn vị vận chuyển đến lấy hàng */
  platform: z.boolean().optional(),
  carrier: z.enum(CARRIERS).optional(),
  trackingCode: z.string().trim().max(40).optional(),
});

export const testPaymentSchema = z.object({ otp: z.string().trim().max(10).optional() });

export const cancelInputSchema = z.object({ reason: z.string().trim().max(200).optional() });

export const DISPUTE_REASONS = [
  { value: 'not_received', label: 'Chưa nhận được hàng' },
  { value: 'not_as_described', label: 'Hàng không đúng mô tả' },
  { value: 'damaged', label: 'Hàng hỏng, thiếu phụ kiện' },
  { value: 'fake', label: 'Hàng giả, hàng nhái' },
] as const;

export const disputeInputSchema = z.object({
  reason: z.enum(DISPUTE_REASONS.map((r) => r.value) as [string, ...string[]], 'Chọn lý do'),
  detail: z.string().trim().min(10, 'Mô tả vấn đề tối thiểu 10 ký tự').max(1000),
  images: z.array(imageUrl).max(6, 'Tối đa 6 ảnh').default([]),
});

export const disputeReplySchema = z.object({
  accept: z.boolean(),
  reply: z.string().trim().max(1000).optional(),
}).refine((d) => d.accept || (d.reply?.length ?? 0) >= 10, { path: ['reply'], message: 'Nêu lý do từ chối tối thiểu 10 ký tự' });

export const MIN_WITHDRAWAL = 50_000;

export const withdrawalInputSchema = z.object({
  amount: z.coerce.number().int().min(MIN_WITHDRAWAL, 'Rút tối thiểu 50.000 đ'),
  bankName: z.string().trim().min(2, 'Nhập tên ngân hàng').max(60),
  accountNo: z.string().trim().regex(/^\d{6,20}$/, 'Số tài khoản gồm 6–20 chữ số'),
  accountName: z.string().trim().min(2, 'Nhập tên chủ tài khoản').max(80),
});

export interface VoucherRule { type: 'shipping' | 'fixed' | 'percent'; value: number; maxDiscount: number | null; minOrder: number }

/** Số tiền được giảm; bằng 0 khi đơn chưa đủ điều kiện */
export function voucherDiscount(v: VoucherRule, amount: number, shippingFee: number): number {
  if (amount < v.minOrder) return 0;
  if (v.type === 'shipping') return Math.min(v.value, shippingFee);
  const raw = v.type === 'fixed' ? v.value : Math.round((amount * v.value) / 100 / 1000) * 1000;
  return Math.min(raw, v.maxDiscount ?? raw, amount);
}
