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
  joinedAt: string;
  lastActiveAt: string;
  ratingAvg: number;
  ratingCount: number;
  activeListingCount: number;
  soldCount: number;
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
  /** Có khi người xem gửi kèm vị trí */
  distanceKm?: number | null;
}

export interface ListingDetail extends ListingCard {
  description: string;
  images: string[];
  attributes: Record<string, string>;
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

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface Conversation {
  id: string;
  listing: Pick<ListingCard, 'id' | 'slug' | 'title' | 'price' | 'image' | 'status'>;
  other: Pick<PublicUser, 'id' | 'name' | 'avatarUrl' | 'lastActiveAt'>;
  role: 'buyer' | 'seller';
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
  total: number;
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
