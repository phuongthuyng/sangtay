import type { ShipmentStatus, ShippingService } from './shipping';
import type { Category } from './categories';

export type ListingStatus = 'active' | 'reserved' | 'sold' | 'hidden' | 'expired';
export type OrderStatus = 'pending_payment' | 'paid' | 'shipping' | 'disputed' | 'completed' | 'cancelled';

export interface PublicUser {
  id: string;
  name: string;
  avatarUrl: string | null;
  province: string | null;
  district: string | null;
  bio: string | null;
  verified: boolean;
  isShop: boolean;
  joinedAt: string;
  lastActiveAt: string;
  ratingAvg: number;
  ratingCount: number;
  activeListingCount: number;
  soldCount: number;
  followerCount: number;
  isFollowing: boolean;
  /** Người đang xem đã chặn người này */
  isBlocked: boolean;
  /** Người đã đăng nhập xem được số đầy đủ */
  showPhone: boolean;
  /** % cuộc trò chuyện người bán có trả lời; null khi chưa có ai nhắn */
  responseRate: number | null;
  /** Đã che bớt, ví dụ "0909 •••• 56" */
  phoneMasked: string;
}

export interface Me {
  id: string;
  name: string;
  /** null với tài khoản đăng nhập bằng Google chưa bổ sung SĐT */
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  province: string | null;
  district: string | null;
  bio: string | null;
  verified: boolean;
  isShop: boolean;
  walletBalance: number;
  role: 'user' | 'admin';
  showPhone: boolean;
  verificationPending: boolean;
  joinedAt: string;
  hasPassword: boolean;
  /** Tài khoản dùng thử: không đổi mật khẩu hay xoá được */
  isDemo: boolean;
  googleLinked: boolean;
}

export interface ListingCard {
  id: string;
  slug: string;
  title: string;
  price: number;
  negotiable: boolean;
  category: string;
  condition: string;
  province: string;
  district: string;
  status: ListingStatus;
  isPriority: boolean;
  allowShipping: boolean;
  image: string | null;
  imageCount: number;
  createdAt: string;
  /** Lần đăng hoặc đẩy tin gần nhất */
  bumpedAt: string;
  /** Giá trước khi giảm */
  oldPrice: number | null;
  views: number;
  isFavorite?: boolean;
  sellerName?: string;
  sellerVerified?: boolean;
  sellerIsShop?: boolean;
  /** Vài thông số chính để hiện trên thẻ dạng danh sách */
  attributes?: Record<string, string>;
  /** Có khi người xem gửi kèm vị trí */
  distanceKm?: number | null;
}

export interface ListingDetail extends ListingCard {
  description: string;
  images: string[];
  attributes: Record<string, string>;
  /** Giá người bán đã đồng ý với người đang xem (qua trả giá trong chat) */
  agreedPrice: number | null;
  updatedAt: string;
  expiresAt: string;
  favoriteCount: number;
  chatCount: number;
  seller: PublicUser;
  /** Vị trí gần đúng (đã làm tròn ~200m) */
  location: { lat: number; lng: number } | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'replaced';

/** `cancelled`: một trong hai bên huỷ sau khi đã hẹn, hoặc người đề nghị rút lại */
export type MeetupStatus = 'pending' | 'accepted' | 'declined' | 'replaced' | 'cancelled';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'text' | 'image' | 'offer' | 'meetup';
  /** Luôn có nội dung chữ, kể cả tin ảnh và trả giá, để hiện ở danh sách và thông báo */
  body: string;
  imageUrl: string | null;
  offerAmount: number | null;
  offerStatus: OfferStatus | null;
  meetup: { at: string; place: string; status: MeetupStatus } | null;
  createdAt: string;
  readAt: string | null;
}

export interface Conversation {
  id: string;
  listing: Pick<ListingCard, 'id' | 'slug' | 'title' | 'price' | 'image' | 'status' | 'negotiable'>;
  other: Pick<PublicUser, 'id' | 'name' | 'avatarUrl' | 'lastActiveAt' | 'verified'> & { deleted: boolean };
  role: 'buyer' | 'seller';
  /** Người đang xem đã chặn đối phương */
  blockedByMe: boolean;
  agreedPrice: number | null;
  lastMessage: Pick<Message, 'body' | 'createdAt' | 'senderId'> | null;
  unreadCount: number;
  updatedAt: string;
}

export interface Order {
  id: string;
  code: string;
  status: OrderStatus;
  paymentMethod: 'wallet' | 'vnpay' | 'bank' | 'cod';
  paidAt: string | null;
  /** Mã giao dịch của cổng thanh toán (VNPay) */
  paymentRef: string | null;
  amount: number;
  shippingFee: number;
  serviceFee: number;
  discount: number;
  voucherCode: string | null;
  deliveryMethod: 'shipping' | 'meetup';
  total: number;
  /** Người mua đã đánh giá đơn này */
  reviewed: boolean;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  note: string | null;
  createdAt: string;
  role: 'buyer' | 'seller';
  listing: Pick<ListingCard, 'id' | 'slug' | 'title' | 'image' | 'price'>;
  counterpart: Pick<PublicUser, 'id' | 'name' | 'avatarUrl'>;
  carrier: string | null;
  trackingCode: string | null;
  shippingService: ShippingService | null;
  /** Ngày giao dự kiến theo hành trình vận đơn */
  etaAt: string | null;
  /** Chặng mới nhất của vận đơn; null khi người bán tự gửi */
  shipmentStatus: ShipmentStatus | null;
  cancelReason: string | null;
  /** Đến giờ này hệ thống tự xử lý bước tiếp theo: huỷ đơn, hoàn tất hoặc hoàn tiền */
  deadlineAt: string | null;
  dispute: OrderDispute | null;
  /** Chỉ có khi xem chi tiết một đơn */
  events?: OrderEvent[];
  shipment?: ShipmentEvent[];
}

export interface ShipmentEvent { status: ShipmentStatus; place: string; at: string }

export interface OrderDispute {
  reason: string;
  detail: string;
  images: string[];
  sellerReply: string | null;
  /** open: chờ người bán trả lời; escalated: chờ quản trị viên quyết định */
  status: 'open' | 'escalated' | 'refunded' | 'released';
  createdAt: string;
}

export interface OrderEvent {
  type: 'created' | 'paid' | 'shipped' | 'completed' | 'cancelled' | 'disputed' | 'dispute_rejected' | 'refunded';
  /** null: hệ thống tự thực hiện */
  by: 'buyer' | 'seller' | 'admin' | null;
  note: string | null;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  type: 'opening' | 'payout' | 'refund' | 'purchase' | 'withdrawal' | 'withdrawal_returned' | 'promotion';
  /** Dương: tiền vào, âm: tiền ra */
  amount: number;
  balanceAfter: number;
  note: string;
  orderId: string | null;
  createdAt: string;
}

export interface Withdrawal {
  id: string;
  amount: number;
  bankName: string;
  accountNo: string;
  accountName: string;
  status: 'pending' | 'paid' | 'rejected';
  createdAt: string;
}

export interface Wallet {
  balance: number;
  /** Tiền hàng của các đơn đang bán, về ví khi đơn hoàn tất */
  held: number;
  transactions: WalletTransaction[];
  withdrawals: Withdrawal[];
}

export interface BankTransferInfo {
  bankId: string;
  accountNo: string;
  accountName: string;
  amount: number;
  /** Nội dung chuyển khoản bắt buộc — dùng để đối soát tự động */
  content: string;
  /** Ảnh mã VietQR (img.vietqr.io) */
  qrUrl: string;
}

export interface AppFeatures {
  vnpay: boolean;
  vietqr: boolean;
  google: boolean;
  email: boolean;
  goong: boolean;
  /** Cho phép nút "Giả lập đã thanh toán" khi chưa cấu hình cổng thanh toán */
  demoPayments: boolean;
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: Pick<PublicUser, 'id' | 'name' | 'avatarUrl'>;
  listingTitle: string | null;
}

export interface MyReviews {
  received: Review[];
  given: (Review & { seller: Pick<PublicUser, 'id' | 'name' | 'avatarUrl'> })[];
}

/** Giao dịch đã xong nhưng người xem chưa đánh giá đối phương */
export interface PendingReview {
  kind: 'order' | 'listing';
  id: string;
  title: string;
  image: string | null;
  person: Pick<PublicUser, 'id' | 'name' | 'avatarUrl'>;
}

type Person = Pick<PublicUser, 'id' | 'name' | 'avatarUrl'>;

export interface AdminReport {
  id: string;
  reason: string;
  detail: string | null;
  createdAt: string;
  reporter: Person;
  reported: Person & { reportCount: number };
  listing: Pick<ListingCard, 'id' | 'slug' | 'title' | 'image' | 'status'> | null;
}

export interface AdminDispute extends OrderDispute {
  orderId: string;
  code: string;
  title: string;
  image: string | null;
  total: number;
  trackingCode: string | null;
  buyer: Person;
  seller: Person;
}

export interface AdminWithdrawal extends Withdrawal {
  user: Person;
}

export interface AdminVerification {
  user: Person;
  phone: string | null;
  email: string | null;
  joinedAt: string;
  requestedAt: string;
  soldCount: number;
  ratingAvg: number;
  reportCount: number;
}

export interface AdminQueue {
  stats: { users: number; activeListings: number; openOrders: number; heldAmount: number };
  reports: AdminReport[];
  disputes: AdminDispute[];
  withdrawals: AdminWithdrawal[];
  verifications: AdminVerification[];
}

export interface HomeSeller extends Person {
  verified: boolean;
  isShop: boolean;
  province: string | null;
  ratingAvg: number;
  ratingCount: number;
  activeListingCount: number;
  images: string[];
}

export interface HomeData {
  priority: ListingCard[];
  latest: ListingCard[];
  /** Tin đang giảm giá, giảm nhiều nhất trước */
  deals: ListingCard[];
  /** null khi chưa biết vị trí người xem */
  nearby: ListingCard[] | null;
  sellers: HomeSeller[];
  categories: (Category & { count: number })[];
}

/** Câu hỏi công khai dưới tin đăng */
export interface ListingQuestion {
  id: string;
  body: string;
  answer: string | null;
  createdAt: string;
  answeredAt: string | null;
  asker: Person;
}

/** Bộ lọc tìm kiếm được lưu; có tin mới khớp thì báo */
export interface SavedSearch {
  id: string;
  name: string;
  query: Record<string, string>;
  createdAt: string;
}

/** Tin cần mua: người mua đăng nhu cầu, người bán chào hàng */
export interface WantedPost {
  id: string;
  title: string;
  description: string | null;
  category: string;
  maxPrice: number | null;
  province: string;
  district: string | null;
  status: 'open' | 'closed';
  offerCount: number;
  createdAt: string;
  user: Person & { verified: boolean };
}

export interface AppNotification {
  id: string;
  type: 'order' | 'offer' | 'review' | 'follow' | 'price_drop' | 'new_listing' | 'wallet' | 'listing' | 'account' | 'saved_search' | 'question' | 'wanted' | 'meetup';
  title: string;
  body: string;
  /** Đường dẫn trên web */
  link: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface Voucher {
  code: string;
  description: string;
  type: 'shipping' | 'fixed' | 'percent';
  value: number;
  maxDiscount: number | null;
  minOrder: number;
  expiresAt: string | null;
  /** Người đang đăng nhập đã dùng mã này */
  used: boolean;
}

export interface SearchFacets {
  brands: { name: string; count: number }[];
  categories: Record<string, number>;
  personal: number;
  shop: number;
  maxPrice: number;
}

export interface PriceSuggestion {
  count: number;
  low: number;
  median: number;
  high: number;
}

export interface MyListingStats {
  active: number;
  reserved: number;
  sold: number;
  hidden: number;
  expired: number;
  totalViews: number;
}

export interface ApiErrorBody {
  error: string;
  details?: Record<string, string>;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán – chờ giao',
  shipping: 'Đang giao hàng',
  disputed: 'Đang khiếu nại',
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
};

/** COD chưa thu tiền và hẹn gặp không có vận chuyển nên cần nhãn riêng */
export function orderStatusLabel(o: Pick<Order, 'status' | 'paymentMethod' | 'deliveryMethod'>): string {
  if (o.status === 'paid' && o.paymentMethod === 'cod') return o.deliveryMethod === 'meetup' ? 'Đã xác nhận – chờ gặp' : 'Đã xác nhận – chờ giao';
  if (o.status === 'paid' && o.deliveryMethod === 'meetup') return 'Đã thanh toán – chờ gặp';
  if (o.status === 'shipping' && o.deliveryMethod === 'meetup') return 'Đã giao – chờ xác nhận';
  return ORDER_STATUS_LABEL[o.status];
}

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  active: 'Đang hiển thị',
  reserved: 'Đang giao dịch',
  sold: 'Đã bán',
  hidden: 'Đã ẩn',
  expired: 'Hết hạn',
};
