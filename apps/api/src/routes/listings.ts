import {
  CATEGORIES, listingInputSchema, listingQuerySchema, listingStatusSchema, removeDiacritics, slugify,
  type ListingDetail, type Paginated, type ListingCard,
} from '@sangtay/shared';
import { and, asc, desc, eq, gte, ilike, inArray, lte, ne, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, optionalAuth, requireAuth } from '../lib/auth';
import { forbidden, notFound, param, parse } from '../lib/http';
import { resolveListingLocation } from '../lib/goong';
import { activeOnly, countListings, distanceSql, getPublicUser, iso, listCards } from '../lib/queries';

const { listings: L, listingImages: LI, favorites: F } = schema;
export const listingsRouter = Router();

const searchTextOf = (title: string, description: string, attrs: Record<string, string>) =>
  removeDiacritics([title, description, ...Object.values(attrs)].join(' ')).toLowerCase();

/** Trang chủ: tin ưu tiên, tin mới, số tin theo danh mục */
listingsRouter.get('/home', optionalAuth, async (req, res) => {
  const viewerId = req.user?.id;
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  const pos = Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat !== undefined ? { lat, lng } : undefined;
  const [priority, latest, counts, nearby] = await Promise.all([
    listCards({ where: and(activeOnly(), eq(L.isPriority, true)), orderBy: [desc(L.createdAt)], limit: 10, viewerId }),
    listCards({ where: activeOnly(), orderBy: [desc(L.createdAt)], limit: 20, viewerId }),
    db.select({ category: L.category, n: sql<number>`count(*)::int` }).from(L).where(activeOnly()).groupBy(L.category),
    // "Tin gần bạn": trong bán kính 30km, gần nhất trước
    pos
      ? listCards({ where: and(activeOnly(), sql`${distanceSql(pos)} <= 30`), orderBy: [sql`${distanceSql(pos)} asc`], limit: 12, viewerId, pos })
      : Promise.resolve(null),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c.category, Number(c.n)]));
  res.json({
    priority,
    latest,
    nearby,
    categories: CATEGORIES.map((c) => ({ ...c, count: countMap[c.slug] ?? 0 })),
  });
});

listingsRouter.get('/', optionalAuth, async (req, res) => {
  const q = parse(listingQuerySchema, req.query);
  const conds: (SQL | undefined)[] = [activeOnly()];
  if (q.q) {
    for (const word of removeDiacritics(q.q).toLowerCase().split(/\s+/).filter(Boolean)) {
      conds.push(ilike(L.searchText, `%${word.replace(/[%_]/g, '')}%`));
    }
  }
  if (q.category) conds.push(eq(L.category, q.category));
  if (q.province) conds.push(eq(L.province, q.province));
  if (q.minPrice != null) conds.push(gte(L.price, q.minPrice));
  if (q.maxPrice != null) conds.push(lte(L.price, q.maxPrice));
  if (q.condition) conds.push(inArray(L.condition, q.condition.split(',')));
  if (q.shipping) conds.push(eq(L.allowShipping, true));
  if (q.sellerId) conds.push(eq(L.sellerId, q.sellerId));
  const pos = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : undefined;
  if (pos && q.radiusKm) conds.push(sql`${distanceSql(pos)} <= ${q.radiusKm}`);
  const where = and(...conds);
  const orderBy =
    q.sort === 'price_asc' ? [asc(L.price)]
      : q.sort === 'price_desc' ? [desc(L.price)]
        : q.sort === 'nearest' && pos ? [sql`${distanceSql(pos)} asc nulls last`, desc(L.createdAt)]
          : [desc(L.createdAt)];
  const [items, total] = await Promise.all([
    listCards({ where, orderBy, limit: q.pageSize, offset: (q.page - 1) * q.pageSize, viewerId: req.user?.id, pos }),
    countListings(where),
  ]);
  const body: Paginated<ListingCard> = { items, total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) };
  res.json(body);
});

async function loadListing(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Tin đăng không tồn tại');
  const [l] = await db.select().from(L).where(eq(L.id, id));
  if (!l) throw notFound('Tin đăng không tồn tại hoặc đã bị xoá');
  return l;
}

listingsRouter.get('/:id', optionalAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const viewerId = req.user?.id;
  if (l.status === 'hidden' && l.sellerId !== viewerId) throw notFound('Tin đăng đã bị ẩn');
  if (viewerId !== l.sellerId) await db.update(L).set({ views: sql`${L.views} + 1` }).where(eq(L.id, l.id));
  const [images, seller, [fav], [stats]] = await Promise.all([
    db.select({ url: LI.url }).from(LI).where(eq(LI.listingId, l.id)).orderBy(asc(LI.position)),
    getPublicUser(l.sellerId),
    viewerId
      ? db.select({ x: sql<number>`1` }).from(F).where(and(eq(F.listingId, l.id), eq(F.userId, viewerId)))
      : Promise.resolve([]),
    db.select({
      favs: sql<number>`(select count(*)::int from favorites f where f.listing_id = ${l.id})`,
      chats: sql<number>`(select count(*)::int from conversations c where c.listing_id = ${l.id})`,
    }).from(sql`(select 1) as one`),
  ]);
  const detail: ListingDetail = {
    id: l.id, slug: l.slug, title: l.title, price: l.price, negotiable: l.negotiable, category: l.category,
    condition: l.condition, province: l.province, district: l.district, status: l.status, isPriority: l.isPriority,
    allowShipping: l.allowShipping, description: l.description, attributes: l.attributes,
    images: images.map((i) => i.url), image: images[0]?.url ?? null, imageCount: images.length,
    views: l.views + (viewerId !== l.sellerId ? 1 : 0), createdAt: iso(l.createdAt), updatedAt: iso(l.updatedAt),
    expiresAt: iso(l.expiresAt), isFavorite: Boolean(fav), favoriteCount: Number(stats?.favs ?? 0),
    chatCount: Number(stats?.chats ?? 0), seller, sellerName: seller.name,
    location: l.lat != null && l.lng != null ? { lat: l.lat, lng: l.lng } : null,
  };
  res.json(detail);
});

listingsRouter.get('/:id/similar', optionalAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const items = await listCards({
    where: and(activeOnly(), eq(L.category, l.category), ne(L.id, l.id)),
    orderBy: [sql`abs(${L.price} - ${l.price})`], limit: 8, viewerId: req.user?.id,
  });
  res.json(items);
});

async function writeImages(listingId: string, images: string[]) {
  await db.delete(LI).where(eq(LI.listingId, listingId));
  if (images.length) await db.insert(LI).values(images.map((url, position) => ({ listingId, url, position })));
}

listingsRouter.post('/', requireAuth, async (req, res) => {
  const user = me(req);
  const input = parse(listingInputSchema, req.body);
  const loc = await resolveListingLocation(input);
  const [created] = await db.insert(L).values({
    sellerId: user.id, title: input.title, slug: slugify(input.title), description: input.description,
    searchText: searchTextOf(input.title, input.description, input.attributes), price: input.price,
    negotiable: input.negotiable, category: input.category, condition: input.condition, province: input.province,
    district: input.district, allowShipping: input.allowShipping, attributes: input.attributes,
    lat: loc?.lat ?? null, lng: loc?.lng ?? null,
  }).returning({ id: L.id, slug: L.slug });
  await writeImages(created!.id, input.images);
  res.status(201).json(created);
});

async function ownListing(req: Parameters<typeof me>[0]) {
  const l = await loadListing(param(req, 'id'));
  if (l.sellerId !== me(req).id) throw forbidden('Đây không phải tin đăng của bạn');
  return l;
}

listingsRouter.put('/:id', requireAuth, async (req, res) => {
  const l = await ownListing(req);
  const input = parse(listingInputSchema, req.body);
  const moved = input.lat != null || input.address || input.district !== l.district || input.province !== l.province;
  const loc = moved ? await resolveListingLocation(input) : { lat: l.lat, lng: l.lng };
  await db.update(L).set({
    title: input.title, slug: slugify(input.title), description: input.description,
    searchText: searchTextOf(input.title, input.description, input.attributes), price: input.price,
    negotiable: input.negotiable, category: input.category, condition: input.condition, province: input.province,
    district: input.district, allowShipping: input.allowShipping, attributes: input.attributes, updatedAt: new Date(),
    lat: loc?.lat ?? null, lng: loc?.lng ?? null,
  }).where(eq(L.id, l.id));
  await writeImages(l.id, input.images);
  res.json({ id: l.id, slug: slugify(input.title) });
});

listingsRouter.patch('/:id/status', requireAuth, async (req, res) => {
  const l = await ownListing(req);
  const { status } = parse(listingStatusSchema, req.body);
  await db.update(L).set({ status, updatedAt: new Date() }).where(eq(L.id, l.id));
  res.json({ ok: true });
});

/** Gia hạn / đẩy tin lên đầu: làm mới ngày đăng và hạn hiển thị 60 ngày */
listingsRouter.post('/:id/renew', requireAuth, async (req, res) => {
  const l = await ownListing(req);
  await db.update(L).set({
    status: l.status === 'sold' ? 'sold' : 'active', createdAt: new Date(), updatedAt: new Date(),
    expiresAt: sql`now() + interval '60 days'`,
  }).where(eq(L.id, l.id));
  res.json({ ok: true });
});

listingsRouter.delete('/:id', requireAuth, async (req, res) => {
  const l = await ownListing(req);
  const [hasOrder] = await db.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.listingId, l.id)).limit(1);
  if (hasOrder) {
    await db.update(L).set({ status: 'hidden' }).where(eq(L.id, l.id));
  } else {
    await db.delete(L).where(eq(L.id, l.id));
  }
  res.json({ ok: true });
});

listingsRouter.post('/:id/favorite', requireAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  await db.insert(F).values({ userId: me(req).id, listingId: l.id }).onConflictDoNothing();
  res.json({ isFavorite: true });
});

listingsRouter.delete('/:id/favorite', requireAuth, async (req, res) => {
  await db.delete(F).where(and(eq(F.userId, me(req).id), eq(F.listingId, param(req, 'id'))));
  res.json({ isFavorite: false });
});

