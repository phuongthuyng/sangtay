export type ListingStatus = 'active' | 'sold' | 'hidden' | 'expired';
export type OrderStatus = 'pending_payment' | 'paid' | 'shipping' | 'completed' | 'cancelled';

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
  joinedAt: string;
  hasPassword: boolean;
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

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'text' | 'image' | 'offer';
  /** Luôn có nội dung chữ, kể cả tin ảnh và trả giá, để hiện ở danh sách và thông báo */
  body: string;
  imageUrl: string | null;
  offerAmount: number | null;
  offerStatus: OfferStatus | null;
  createdAt: string;
  readAt: string | null;
}

export interface Conversation {
  id: string;
  listing: Pick<ListingCard, 'id' | 'slug' | 'title' | 'price' | 'image' | 'status' | 'negotiable'>;
  other: Pick<PublicUser, 'id' | 'name' | 'avatarUrl' | 'lastActiveAt' | 'verified'>;
  role: 'buyer' | 'seller';
  agreedPrice: number | null;
  lastMessage: Pick<Message, 'body' | 'createdAt' | 'senderId'> | null;
  unreadCount: number;
  updatedAt: string;
}

export interface Order {
  id: string;
  code: string;
  status: OrderStatus;
  /** wallet: đơn cũ trả bằng ví demo */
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

export interface AppNotification {
  id: string;
  type: 'order' | 'offer' | 'review' | 'follow' | 'price_drop' | 'new_listing';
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
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
};

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  active: 'Đang hiển thị',
  sold: 'Đã bán',
  hidden: 'Đã ẩn',
  expired: 'Hết hạn',
};
