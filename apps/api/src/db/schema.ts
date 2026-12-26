import { sql } from 'drizzle-orm';
import {
  bigint, boolean, doublePrecision, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  /** null với tài khoản tạo bằng Google */
  phone: text('phone').unique(),
  email: text('email').unique(),
  /** null khi chỉ đăng nhập bằng Google */
  passwordHash: text('password_hash'),
  googleId: text('google_id').unique(),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  province: text('province'),
  district: text('district'),
  verified: boolean('verified').notNull().default(false),
  /** Cửa hàng (bán chuyên) hay cá nhân */
  isShop: boolean('is_shop').notNull().default(false),
  /** Số dư ví Sang Tay (VNĐ). Chỉ thay đổi qua lib/wallet để luôn khớp với wallet_transactions */
  walletBalance: bigint('wallet_balance', { mode: 'number' }).notNull().default(0),
  role: text('role', { enum: ['user', 'admin'] }).notNull().default('user'),
  bannedAt: timestamp('banned_at', { withTimezone: true }),
  verificationRequestedAt: timestamp('verification_requested_at', { withTimezone: true }),
  /** Cho người đã đăng nhập xem số điện thoại */
  showPhone: boolean('show_phone').notNull().default(false),
  /** Tăng lên thì mọi phiên đăng nhập cũ hết hiệu lực */
  tokenVersion: integer('token_version').notNull().default(0),
  /** Tài khoản dùng thử có mật khẩu công khai: không cho đổi thông tin đăng nhập hay xoá */
  isDemo: boolean('is_demo').notNull().default(false),
  /** Đã xoá: thông tin cá nhân bị gỡ, chỉ giữ dòng này để đơn hàng và đánh giá không mất đầu mối */
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: createdAt(),
  lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
});

export const listings = pgTable('listings', {
  id: uuid('id').primaryKey().defaultRandom(),
  sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  slug: text('slug').notNull(),
  description: text('description').notNull(),
  /** Văn bản không dấu, chữ thường — phục vụ tìm kiếm "iphone 14 pro" khớp "iPhone 14 Pro" và "dien thoai" khớp "điện thoại" */
  searchText: text('search_text').notNull(),
  price: bigint('price', { mode: 'number' }).notNull(),
  negotiable: boolean('negotiable').notNull().default(false),
  category: text('category').notNull(),
  condition: text('condition').notNull(),
  province: text('province').notNull(),
  district: text('district').notNull(),
  /** Toạ độ gần đúng của tin đăng (Goong geocode / GPS / tâm quận) */
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  status: text('status', { enum: ['active', 'reserved', 'sold', 'hidden', 'expired'] }).notNull().default('active'),
  isPriority: boolean('is_priority').notNull().default(false),
  /** Quản trị viên đã gỡ: người bán không tự mở lại được */
  removedReason: text('removed_reason'),
  /** null với tin ưu tiên không thời hạn */
  priorityUntil: timestamp('priority_until', { withTimezone: true }),
  /** Giá trước khi giảm, hiện dạng gạch ngang */
  oldPrice: bigint('old_price', { mode: 'number' }),
  /** Mức giá hiện tại có từ khi nào */
  priceSince: timestamp('price_since', { withTimezone: true }).notNull().defaultNow(),
  /** Người mua mà người bán chọn khi đánh dấu đã bán (giao dịch trực tiếp, không qua đơn hàng) */
  soldToId: uuid('sold_to_id').references(() => users.id, { onDelete: 'set null' }),
  /** Lần đăng hoặc đẩy tin gần nhất, dùng để xếp "Mới nhất" */
  bumpedAt: timestamp('bumped_at', { withTimezone: true }).notNull().defaultNow(),
  allowShipping: boolean('allow_shipping').notNull().default(false),
  attributes: jsonb('attributes').$type<Record<string, string>>().notNull().default({}),
  views: integer('views').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull().default(sql`now() + interval '60 days'`),
}, (t) => [
  index('listings_status_bumped_idx').on(t.status, t.bumpedAt),
  index('listings_category_idx').on(t.category),
  index('listings_seller_idx').on(t.sellerId),
  index('listings_price_idx').on(t.price),
  index('listings_geo_idx').on(t.lat, t.lng),
]);

export const listingImages = pgTable('listing_images', {
  id: uuid('id').primaryKey().defaultRandom(),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  position: smallint('position').notNull().default(0),
}, (t) => [index('listing_images_listing_idx').on(t.listingId, t.position)]);

export const favorites = pgTable('favorites', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.listingId] })]);

export const savedSearches = pgTable('saved_searches', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  query: jsonb('query').$type<Record<string, string>>().notNull(),
  createdAt: createdAt(),
}, (t) => [index('saved_searches_user_idx').on(t.userId)]);

export const questions = pgTable('questions', {
  id: uuid('id').primaryKey().defaultRandom(),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
  askerId: uuid('asker_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  answer: text('answer'),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index('questions_listing_idx').on(t.listingId)]);

export const wantedPosts = pgTable('wanted_posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  category: text('category').notNull(),
  maxPrice: bigint('max_price', { mode: 'number' }),
  province: text('province').notNull(),
  district: text('district'),
  status: text('status', { enum: ['open', 'closed'] }).notNull().default('open'),
  offerCount: integer('offer_count').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index('wanted_posts_status_created_idx').on(t.status, t.createdAt)]);

export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
  buyerId: uuid('buyer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('conversations_listing_buyer_uq').on(t.listingId, t.buyerId),
  index('conversations_buyer_idx').on(t.buyerId),
  index('conversations_seller_idx').on(t.sellerId),
]);

export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  conversationId: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: uuid('sender_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['text', 'image', 'offer', 'meetup'] }).notNull().default('text'),
  body: text('body').notNull(),
  imageUrl: text('image_url'),
  offerAmount: bigint('offer_amount', { mode: 'number' }),
  offerStatus: text('offer_status', { enum: ['pending', 'accepted', 'declined', 'replaced'] }),
  /** Giá đã đồng ý chỉ giữ đến lúc này */
  offerExpiresAt: timestamp('offer_expires_at', { withTimezone: true }),
  meetupAt: timestamp('meetup_at', { withTimezone: true }),
  meetupPlace: text('meetup_place'),
  meetupStatus: text('meetup_status', { enum: ['pending', 'accepted', 'declined', 'replaced', 'cancelled'] }),
  createdAt: createdAt(),
  readAt: timestamp('read_at', { withTimezone: true }),
}, (t) => [index('messages_conversation_idx').on(t.conversationId, t.createdAt)]);

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'restrict' }),
  buyerId: uuid('buyer_id').notNull().references(() => users.id),
  sellerId: uuid('seller_id').notNull().references(() => users.id),
  status: text('status', { enum: ['pending_payment', 'paid', 'shipping', 'disputed', 'completed', 'cancelled'] }).notNull(),
  paymentMethod: text('payment_method', { enum: ['wallet', 'vnpay', 'bank', 'cod'] }).notNull(),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  shippingFee: bigint('shipping_fee', { mode: 'number' }).notNull(),
  serviceFee: bigint('service_fee', { mode: 'number' }).notNull(),
  discount: bigint('discount', { mode: 'number' }).notNull().default(0),
  voucherCode: text('voucher_code'),
  deliveryMethod: text('delivery_method', { enum: ['shipping', 'meetup'] }).notNull().default('shipping'),
  total: bigint('total', { mode: 'number' }).notNull(),
  shippingName: text('shipping_name').notNull(),
  shippingPhone: text('shipping_phone').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  note: text('note'),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  /** Mã giao dịch VNPay / mã tham chiếu ngân hàng */
  paymentRef: text('payment_ref'),
  /** Tên và ảnh lúc đặt: người bán có thể sửa tin sau đó */
  listingTitle: text('listing_title').notNull(),
  listingImage: text('listing_image'),
  carrier: text('carrier'),
  trackingCode: text('tracking_code'),
  shippingService: text('shipping_service', { enum: ['standard', 'express'] }),
  etaAt: timestamp('eta_at', { withTimezone: true }),
  cancelReason: text('cancel_reason'),
  deadlineAt: timestamp('deadline_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('orders_buyer_idx').on(t.buyerId), index('orders_seller_idx').on(t.sellerId), index('orders_deadline_idx').on(t.deadlineAt)]);

export const orderEvents = pgTable('order_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['created', 'paid', 'shipped', 'completed', 'cancelled', 'disputed', 'dispute_rejected', 'refunded'] }).notNull(),
  actor: text('actor', { enum: ['buyer', 'seller', 'admin'] }),
  note: text('note'),
  createdAt: createdAt(),
}, (t) => [index('order_events_order_idx').on(t.orderId, t.createdAt)]);

/** Hành trình vận đơn. Các chặng được lên lịch khi tạo vận đơn, chặng nào đến giờ thì mới hiển thị */
export const shipmentEvents = pgTable('shipment_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  status: text('status', { enum: ['created', 'picked_up', 'arrived', 'in_transit', 'out_for_delivery', 'delivered', 'returned'] }).notNull(),
  place: text('place').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull(),
  notified: boolean('notified').notNull().default(false),
}, (t) => [index('shipment_events_order_idx').on(t.orderId, t.at), index('shipment_events_due_idx').on(t.at).where(sql`not notified`)]);

export const disputes = pgTable('disputes', {
  orderId: uuid('order_id').primaryKey().references(() => orders.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  detail: text('detail').notNull(),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  sellerReply: text('seller_reply'),
  status: text('status', { enum: ['open', 'escalated', 'refunded', 'released'] }).notNull().default('open'),
  createdAt: createdAt(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
});

export const walletTransactions = pgTable('wallet_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['opening', 'payout', 'refund', 'purchase', 'withdrawal', 'withdrawal_returned', 'promotion'] }).notNull(),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  balanceAfter: bigint('balance_after', { mode: 'number' }).notNull(),
  note: text('note').notNull(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, (t) => [index('wallet_transactions_user_idx').on(t.userId, t.createdAt)]);

export const withdrawals = pgTable('withdrawals', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  bankName: text('bank_name').notNull(),
  accountNo: text('account_no').notNull(),
  accountName: text('account_name').notNull(),
  status: text('status', { enum: ['pending', 'paid', 'rejected'] }).notNull().default('pending'),
  createdAt: createdAt(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
}, (t) => [index('withdrawals_user_idx').on(t.userId)]);

export const reviews = pgTable('reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  /** Giao dịch trực tiếp: đánh giá gắn với tin đăng thay cho đơn hàng */
  listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'set null' }),
  reviewerId: uuid('reviewer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** Người được đánh giá; có thể là người mua khi người bán đánh giá lại */
  sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  listingTitle: text('listing_title'),
  rating: smallint('rating').notNull(),
  comment: text('comment'),
  createdAt: createdAt(),
}, (t) => [
  index('reviews_seller_idx').on(t.sellerId),
  uniqueIndex('reviews_order_reviewer_uq').on(t.orderId, t.reviewerId),
  uniqueIndex('reviews_listing_reviewer_uq').on(t.listingId, t.reviewerId),
]);

/** Yêu cầu đặt lại mật khẩu — chỉ lưu hash của token gửi qua email */
export const passwordResets = pgTable('password_resets', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: createdAt(),
});

/** Nhật ký callback thanh toán (VNPay IPN, webhook chuyển khoản) để đối soát */
export const paymentEvents = pgTable('payment_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  provider: text('provider', { enum: ['vnpay', 'bank'] }).notNull(),
  ref: text('ref'),
  amount: bigint('amount', { mode: 'number' }),
  status: text('status').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
}, (t) => [index('payment_events_order_idx').on(t.orderId), uniqueIndex('payment_events_provider_ref_uq').on(t.provider, t.ref)]);

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['order', 'offer', 'review', 'follow', 'price_drop', 'new_listing', 'wallet', 'listing', 'account', 'saved_search', 'question', 'wanted', 'meetup'] }).notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  link: text('link'),
  createdAt: createdAt(),
  readAt: timestamp('read_at', { withTimezone: true }),
}, (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)]);

export const follows = pgTable('follows', {
  followerId: uuid('follower_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.followerId, t.sellerId] }), index('follows_seller_idx').on(t.sellerId)]);

/** Mỗi người dùng mỗi mã một lần (đếm theo đơn chưa huỷ) */
export const vouchers = pgTable('vouchers', {
  code: text('code').primaryKey(),
  description: text('description').notNull(),
  type: text('type', { enum: ['shipping', 'fixed', 'percent'] }).notNull(),
  value: bigint('value', { mode: 'number' }).notNull(),
  maxDiscount: bigint('max_discount', { mode: 'number' }),
  minOrder: bigint('min_order', { mode: 'number' }).notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Tố cáo một tin đăng hoặc một người dùng */
  listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'cascade' }),
  reportedUserId: uuid('reported_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  reporterId: uuid('reporter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  detail: text('detail'),
  resolution: text('resolution', { enum: ['dismissed', 'removed', 'banned'] }),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex('reports_listing_reporter_uq').on(t.listingId, t.reporterId),
  uniqueIndex('reports_user_reporter_uq').on(t.reportedUserId, t.reporterId).where(sql`${t.listingId} is null`),
]);

export const blocks = pgTable('blocks', {
  blockerId: uuid('blocker_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  blockedId: uuid('blocked_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })]);
