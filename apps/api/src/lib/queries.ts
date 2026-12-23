import { maskPhone, type HomeSeller, type ListingCard, type PublicUser } from '@sangtay/shared';
import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db, schema } from '../db';
import { notFound } from './http';

const { listings: L, users: U } = schema;
export const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString());

/** Khoảng cách Haversine (km) từ vị trí người xem tới tin đăng, tính ngay trong SQL */
export const distanceSql = (pos: { lat: number; lng: number }) =>
  sql<number | null>`(6371 * 2 * asin(sqrt(power(sin(radians(${L.lat} - ${pos.lat}) / 2), 2) + cos(radians(${pos.lat})) * cos(radians(${L.lat})) * power(sin(radians(${L.lng} - ${pos.lng}) / 2), 2))))`;

export const cardColumns = (viewerId?: string, pos?: { lat: number; lng: number }) => ({
  id: L.id, slug: L.slug, title: L.title, price: L.price, negotiable: L.negotiable, category: L.category,
  condition: L.condition, province: L.province, district: L.district, status: L.status, isPriority: L.isPriority,
  allowShipping: L.allowShipping, createdAt: L.createdAt, bumpedAt: L.bumpedAt, oldPrice: L.oldPrice, views: L.views, attributes: L.attributes,
  sellerName: U.name, sellerVerified: U.verified, sellerIsShop: U.isShop,
  image: sql<string | null>`(select li.url from listing_images li where li.listing_id = ${L.id} order by li.position limit 1)`,
  imageCount: sql<number>`(select count(*)::int from listing_images li where li.listing_id = ${L.id})`,
  isFavorite: viewerId
    ? sql<boolean>`exists(select 1 from favorites f where f.listing_id = ${L.id} and f.user_id = ${viewerId})`
    : sql<boolean>`false`,
  distanceKm: pos ? distanceSql(pos) : sql<number | null>`null::float`,
});

type CardRow = Awaited<ReturnType<typeof selectCards>>[number];
function selectCards(where: SQL | undefined, orderBy: SQL[], limit: number, offset: number, viewerId?: string, pos?: { lat: number; lng: number }) {
  return db.select(cardColumns(viewerId, pos)).from(L).innerJoin(U, eq(U.id, L.sellerId))
    .where(where).orderBy(...orderBy).limit(limit).offset(offset);
}

export const toCard = (r: CardRow): ListingCard => ({
  ...r,
  imageCount: Number(r.imageCount),
  isFavorite: Boolean(r.isFavorite),
  createdAt: iso(r.createdAt),
  bumpedAt: iso(r.bumpedAt),
  distanceKm: r.distanceKm == null ? null : Math.round(Number(r.distanceKm) * 10) / 10,
});

export async function listCards(opts: { where?: SQL; orderBy: SQL[]; limit: number; offset?: number; viewerId?: string; pos?: { lat: number; lng: number } }) {
  const rows = await selectCards(opts.where, opts.orderBy, opts.limit, opts.offset ?? 0, opts.viewerId, opts.pos);
  return rows.map(toCard);
}

export async function countListings(where?: SQL) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(L).innerJoin(U, eq(U.id, L.sellerId)).where(where);
  return Number(r?.n ?? 0);
}

export async function getPublicUser(id: string, viewerId?: string, opts: { allowDeleted?: boolean } = {}): Promise<PublicUser> {
  const [u] = await db.select().from(U).where(eq(U.id, id));
  if (!u || (u.deletedAt && !opts.allowDeleted)) throw notFound('Không tìm thấy người dùng');
  const [stats] = await db.select({
    ratingAvg: sql<number>`coalesce((select avg(rating)::float from reviews r where r.seller_id = ${id}), 0)`,
    ratingCount: sql<number>`(select count(*)::int from reviews r where r.seller_id = ${id})`,
    active: sql<number>`(select count(*)::int from listings l where l.seller_id = ${id} and l.status = 'active' and l.expires_at > now())`,
    sold: sql<number>`(select count(*)::int from listings l where l.seller_id = ${id} and l.status = 'sold')`,
    followers: sql<number>`(select count(*)::int from follows f where f.seller_id = ${id})`,
    following: viewerId ? sql<boolean>`exists(select 1 from follows f where f.seller_id = ${id} and f.follower_id = ${viewerId})` : sql<boolean>`false`,
    blocked: viewerId ? sql<boolean>`exists(select 1 from blocks b where b.blocker_id = ${viewerId} and b.blocked_id = ${id})` : sql<boolean>`false`,
    asked: sql<number>`(select count(distinct c.id)::int from conversations c join messages m on m.conversation_id = c.id and m.sender_id = c.buyer_id where c.seller_id = ${id})`,
    replied: sql<number>`(select count(distinct c.id)::int from conversations c join messages m on m.conversation_id = c.id and m.sender_id = c.seller_id where c.seller_id = ${id})`,
  }).from(sql`(select 1) as one`);
  const asked = Number(stats?.asked ?? 0);
  return {
    id: u.id, name: u.name, avatarUrl: u.avatarUrl, province: u.province, district: u.district, bio: u.bio,
    verified: u.verified, isShop: u.isShop, joinedAt: iso(u.createdAt), lastActiveAt: iso(u.lastActiveAt),
    ratingAvg: Math.round(Number(stats?.ratingAvg ?? 0) * 10) / 10,
    ratingCount: Number(stats?.ratingCount ?? 0),
    activeListingCount: Number(stats?.active ?? 0),
    soldCount: Number(stats?.sold ?? 0),
    followerCount: Number(stats?.followers ?? 0),
    isFollowing: Boolean(stats?.following),
    isBlocked: Boolean(stats?.blocked),
    showPhone: u.showPhone && Boolean(u.phone),
    responseRate: asked ? Math.min(100, Math.round((Number(stats?.replied ?? 0) / asked) * 100)) : null,
    phoneMasked: u.phone ? maskPhone(u.phone) : 'Chưa cập nhật',
  };
}

export const isOnSale = (l: { status: string; expiresAt: Date }) => l.status === 'active' && l.expiresAt > new Date();
export const activeOnly = () => and(eq(L.status, 'active'), sql`${L.expiresAt} > now()`);

/** Người bán có đánh giá tốt và đang có hàng, cho mục "Người bán uy tín" ở trang chủ */
export async function topSellers(limit = 8): Promise<HomeSeller[]> {
  // truy vấn không join thì cột bị in thiếu tên bảng, trong subquery sẽ trỏ nhầm
  const id = sql.raw('"users"."id"');
  const rating = sql<number>`(select coalesce(round(avg(r.rating), 1), 0)::float from reviews r where r.seller_id = ${id})`;
  const reviews = sql<number>`(select count(*)::int from reviews r where r.seller_id = ${id})`;
  const onSale = sql`l.seller_id = ${id} and l.status = 'active' and l.expires_at > now()`;
  const active = sql<number>`(select count(*)::int from listings l where ${onSale})`;
  const rows = await db.select({
    id: U.id, name: U.name, avatarUrl: U.avatarUrl, verified: U.verified, isShop: U.isShop, province: U.province,
    ratingAvg: rating, ratingCount: reviews, activeListingCount: active,
    images: sql<string[]>`array(select li.url from listings l join listing_images li on li.listing_id = l.id and li.position = 0 where ${onSale} order by l.bumped_at desc limit 3)`,
  }).from(U).where(and(sql`${rating} >= 4`, sql`${active} > 0`)).orderBy(desc(U.verified), desc(reviews), desc(rating)).limit(limit);
  return rows;
}
