import {
  BUMP_COOLDOWN_HOURS, CATEGORIES, formatPrice, listingInputSchema, listingQuerySchema, listingStatusSchema, nextBumpAt,
  answerInputSchema, PROMOTION, questionInputSchema, removeDiacritics, reportInputSchema, reviewInputSchema, slugify,
  type HomeData, type ListingCard, type ListingDetail, type ListingQuestion, type Paginated, type PriceSuggestion, type SearchFacets,
} from '@sangtay/shared';
import { and, asc, desc, eq, ilike, inArray, lte, ne, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, optionalAuth, requireAuth } from '../lib/auth';
import { assertNotBlocked } from '../lib/blocks';
import { badRequest, forbidden, HttpError, notFound, param, parse } from '../lib/http';
import { resolveListingLocation } from '../lib/goong';
import { notify, notifySold } from '../lib/notify';
import { getAgreedPrice } from '../lib/offers';
import { activeOnly, countListings, distanceSql, getPublicUser, iso, isOnSale, listCards, topSellers } from '../lib/queries';
import { brandSql, filterConds, notifySavedSearches, relevanceSql } from '../lib/search';
import { addReview } from '../lib/reviews';
import { moveMoney } from '../lib/wallet';

const { conversations: C, orders: O, listings: L, listingImages: LI, favorites: F, questions: Q, users: U } = schema;
export const listingsRouter = Router();

const searchTextOf = (title: string, description: string, attrs: Record<string, string>) =>
  removeDiacritics([title, description, ...Object.values(attrs)].join(' ')).toLowerCase();

/** Trang chủ: tin ưu tiên, tin mới, số tin theo danh mục */
listingsRouter.get('/home', optionalAuth, async (req, res) => {
  const viewerId = req.user?.id;
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  const pos = Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat !== undefined ? { lat, lng } : undefined;
  const [priority, latest, counts, nearby, deals, sellers] = await Promise.all([
    listCards({ where: and(activeOnly(), eq(L.isPriority, true)), orderBy: [desc(L.bumpedAt)], limit: 10, viewerId }),
    listCards({ where: activeOnly(), orderBy: [desc(L.bumpedAt)], limit: 20, viewerId }),
    db.select({ category: L.category, n: sql<number>`count(*)::int` }).from(L).where(activeOnly()).groupBy(L.category),
    // "Tin gần bạn": trong bán kính 30km, gần nhất trước
    pos
      ? listCards({ where: and(activeOnly(), sql`${distanceSql(pos)} <= 30`), orderBy: [sql`${distanceSql(pos)} asc`], limit: 12, viewerId, pos })
      : Promise.resolve(null),
    listCards({ where: and(activeOnly(), sql`${L.oldPrice} > ${L.price}`), orderBy: [sql`${L.price}::float / ${L.oldPrice}`], limit: 10, viewerId }),
    topSellers(),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c.category, Number(c.n)]));
  const body: HomeData = {
    priority, latest, deals, nearby, sellers,
    categories: CATEGORIES.map((c) => ({ ...c, count: countMap[c.slug] ?? 0 })),
  };
  res.json(body);
});

listingsRouter.get('/', optionalAuth, async (req, res) => {
  const q = parse(listingQuerySchema, req.query);
  const conds = filterConds(q);
  const pos = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : undefined;
  if (pos && q.radiusKm) conds.push(sql`${distanceSql(pos)} <= ${q.radiusKm}`);
  const where = and(...conds);
  const sort = q.sort ?? (q.q ? 'relevance' : 'newest');
  const orderBy =
    sort === 'price_asc' ? [asc(L.price)]
      : sort === 'price_desc' ? [desc(L.price)]
        : sort === 'popular' ? [desc(L.views)]
        : sort === 'relevance' && q.q ? [sql`${relevanceSql(q.q)} desc`, desc(L.bumpedAt)]
        : sort === 'nearest' && pos ? [sql`${distanceSql(pos)} asc nulls last`, desc(L.bumpedAt)]
          : [desc(L.bumpedAt)];
  const [items, total] = await Promise.all([
    listCards({ where, orderBy, limit: q.pageSize, offset: (q.page - 1) * q.pageSize, viewerId: req.user?.id, pos }),
    countListings(where),
  ]);
  const body: Paginated<ListingCard> = { items, total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) };
  res.json(body);
});

/** Số đếm cho cột bộ lọc. Mỗi nhóm bỏ qua lựa chọn của chính nó để vẫn thấy các lựa chọn còn lại */
listingsRouter.get('/facets', async (req, res) => {
  const q = parse(listingQuerySchema, req.query);
  const n = sql<number>`count(*)::int`;
  const [brands, categories, types, [max]] = await Promise.all([
    db.select({ name: sql<string>`${brandSql}`, n }).from(L).innerJoin(U, eq(U.id, L.sellerId))
      .where(and(...filterConds(q, ['brand']), sql`${brandSql} <> ''`)).groupBy(sql`1`).orderBy(desc(n), sql`1`).limit(12),
    db.select({ slug: L.category, n }).from(L).innerJoin(U, eq(U.id, L.sellerId)).where(and(...filterConds(q, ['category', 'brand']))).groupBy(L.category),
    db.select({ isShop: U.isShop, n }).from(L).innerJoin(U, eq(U.id, L.sellerId)).where(and(...filterConds(q, ['sellerType']))).groupBy(U.isShop),
    db.select({ price: sql<string>`coalesce(max(${L.price}), 0)` }).from(L).innerJoin(U, eq(U.id, L.sellerId)).where(and(...filterConds(q, ['minPrice', 'maxPrice']))),
  ]);
  const out: SearchFacets = {
    brands: brands.map((b) => ({ name: b.name, count: Number(b.n) })),
    categories: Object.fromEntries(categories.map((c) => [c.slug, Number(c.n)])),
    personal: Number(types.find((t) => !t.isShop)?.n ?? 0),
    shop: Number(types.find((t) => t.isShop)?.n ?? 0),
    maxPrice: Number(max?.price ?? 0),
  };
  res.json(out);
});

/** Gợi ý khi gõ ô tìm kiếm */
listingsRouter.get('/suggest', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  if (q.length < 2) return void res.json([]);
  const words = removeDiacritics(q).toLowerCase().split(/\s+/).map((w) => w.replace(/[%_]/g, '')).filter(Boolean);
  const rows = await db.select({ id: L.id, slug: L.slug, title: L.title, category: L.category, price: L.price }).from(L)
    .where(and(activeOnly(), ...words.map((w) => ilike(L.slug, `%${w}%`)))).orderBy(desc(L.views)).limit(6);
  res.json(rows);
});

/** Khoảng giá của các tin cùng danh mục có tên gần giống, gợi ý khi đăng bán */
listingsRouter.get('/price-suggestion', async (req, res) => {
  const category = String(req.query.category ?? '');
  const words = removeDiacritics(String(req.query.title ?? '')).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1).slice(0, 8);
  if (!category || !words.length) return void res.json(null);
  // tin càng trùng nhiều từ trong tiêu đề càng giống; cần trùng ít nhất 2 từ (hoặc tất cả nếu tiêu đề ngắn)
  const score = sql<number>`(${sql.join(words.map((w) => sql`(case when ${L.slug} like ${`%${w}%`} then 1 else 0 end)`), sql` + `)})`;
  const rows = await db.select({ price: L.price, score }).from(L)
    .where(and(eq(L.category, category), inArray(L.status, ['active', 'sold']), sql`${score} >= ${Math.min(2, words.length)}`, sql`${L.price} > 0`))
    .orderBy(sql`${score} desc`).limit(20);
  if (!rows.length) return void res.json(null);
  const best = Number(rows[0]!.score);
  const prices = rows.filter((r) => Number(r.score) >= best - 1).map((r) => r.price).sort((a, b) => a - b);
  const mid = prices.length >> 1;
  const out: PriceSuggestion = {
    count: prices.length, low: prices[0]!, high: prices.at(-1)!,
    median: prices.length % 2 ? prices[mid]! : Math.round((prices[mid - 1]! + prices[mid]!) / 2),
  };
  res.json(out);
});

async function loadListing(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Tin đăng không tồn tại');
  const [l] = await db.select().from(L).where(eq(L.id, id));
  if (!l) throw notFound('Tin đăng không tồn tại hoặc đã bị xoá');
  return l;
}

/** Người đã chat hoặc đặt mua vẫn xem được tin sau khi người bán ẩn, để đối chiếu mô tả */
async function hasDealt(listingId: string, userId: string) {
  const [r] = await db.select({
    ok: sql<boolean>`exists(select 1 from conversations c where c.listing_id = ${listingId} and c.buyer_id = ${userId})
      or exists(select 1 from orders o where o.listing_id = ${listingId} and o.buyer_id = ${userId})`,
  }).from(sql`(select 1) as one`);
  return Boolean(r?.ok);
}

listingsRouter.get('/:id', optionalAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const viewerId = req.user?.id;
  if (l.status === 'hidden' && l.sellerId !== viewerId && !(viewerId && await hasDealt(l.id, viewerId))) throw notFound('Tin đăng đã bị ẩn');
  if (viewerId !== l.sellerId) await db.update(L).set({ views: sql`${L.views} + 1` }).where(eq(L.id, l.id));
  const [images, seller, [fav], [stats], agreedPrice] = await Promise.all([
    db.select({ url: LI.url }).from(LI).where(eq(LI.listingId, l.id)).orderBy(asc(LI.position)),
    getPublicUser(l.sellerId, viewerId, { allowDeleted: true }),
    viewerId
      ? db.select({ x: sql<number>`1` }).from(F).where(and(eq(F.listingId, l.id), eq(F.userId, viewerId)))
      : Promise.resolve([]),
    db.select({
      favs: sql<number>`(select count(*)::int from favorites f where f.listing_id = ${l.id})`,
      chats: sql<number>`(select count(*)::int from conversations c where c.listing_id = ${l.id})`,
    }).from(sql`(select 1) as one`),
    viewerId && viewerId !== l.sellerId ? getAgreedPrice(db, l, viewerId) : null,
  ]);
  const detail: ListingDetail = {
    id: l.id, slug: l.slug, title: l.title, price: l.price, negotiable: l.negotiable, category: l.category,
    condition: l.condition, province: l.province, district: l.district, status: l.status, isPriority: l.isPriority,
    allowShipping: l.allowShipping, description: l.description, attributes: l.attributes,
    images: images.map((i) => i.url), image: images[0]?.url ?? null, imageCount: images.length,
    views: l.views + (viewerId !== l.sellerId ? 1 : 0), createdAt: iso(l.createdAt), bumpedAt: iso(l.bumpedAt), oldPrice: l.oldPrice, updatedAt: iso(l.updatedAt),
    expiresAt: iso(l.expiresAt), isFavorite: Boolean(fav), favoriteCount: Number(stats?.favs ?? 0),
    chatCount: Number(stats?.chats ?? 0), seller, sellerName: seller.name, agreedPrice,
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
  const followers = await db.select({ id: schema.follows.followerId }).from(schema.follows).where(eq(schema.follows.sellerId, user.id));
  void notify(followers.map((f) => f.id), {
    type: 'new_listing', title: `${user.name} vừa đăng tin mới`, body: `${input.title} · ${formatPrice(input.price)}`, link: `/tin/${created!.slug}-${created!.id}`,
  });
  void notifySavedSearches(created!.id).catch((e) => console.error('notifySavedSearches', e));
  res.status(201).json(created);
});

async function ownListing(req: Parameters<typeof me>[0]) {
  const l = await loadListing(param(req, 'id'));
  if (l.sellerId !== me(req).id) throw forbidden('Đây không phải tin đăng của bạn');
  return l;
}

const hasOpenOrder = () => new HttpError(409, 'Tin đang có đơn hàng, hãy hoàn tất hoặc huỷ đơn trước');

/** Tin đang được giữ cho một đơn hàng thì không được sửa, mở bán lại hay xoá cho tới khi đơn kết thúc */
async function editableListing(req: Parameters<typeof me>[0]) {
  const l = await ownListing(req);
  if (l.status === 'reserved') throw hasOpenOrder();
  return l;
}

/** Giá cũ phải giữ ít nhất một ngày mới được gạch ngang, tránh nâng giá rồi hạ xuống để tạo khuyến mãi ảo */
function priceChange(l: Pick<typeof L.$inferSelect, 'price' | 'oldPrice' | 'priceSince'>, price: number) {
  if (price === l.price) return {};
  const genuine = Date.now() - l.priceSince.getTime() >= 24 * 3_600_000;
  const oldPrice = price > l.price ? null : genuine ? l.price : l.oldPrice;
  return { oldPrice: oldPrice && oldPrice > price ? oldPrice : null, priceSince: new Date() };
}

listingsRouter.put('/:id', requireAuth, async (req, res) => {
  const l = await editableListing(req);
  const input = parse(listingInputSchema, req.body);
  const moved = input.lat != null || input.address || input.district !== l.district || input.province !== l.province;
  const loc = moved ? await resolveListingLocation(input) : { lat: l.lat, lng: l.lng };
  await db.update(L).set({
    title: input.title, slug: slugify(input.title), description: input.description,
    searchText: searchTextOf(input.title, input.description, input.attributes), price: input.price,
    negotiable: input.negotiable, category: input.category, condition: input.condition, province: input.province,
    district: input.district, allowShipping: input.allowShipping, attributes: input.attributes, updatedAt: new Date(),
    lat: loc?.lat ?? null, lng: loc?.lng ?? null, ...priceChange(l, input.price),
  }).where(eq(L.id, l.id));
  await writeImages(l.id, input.images);
  if (input.price < l.price && l.status === 'active') {
    const saved = await db.select({ id: F.userId }).from(F).where(eq(F.listingId, l.id));
    void notify(saved.map((f) => f.id), {
      type: 'price_drop', title: 'Tin bạn lưu vừa giảm giá', body: `${input.title}: ${formatPrice(l.price)} → ${formatPrice(input.price)}`, link: `/tin/${slugify(input.title)}-${l.id}`,
    });
  }
  res.json({ id: l.id, slug: slugify(input.title) });
});

listingsRouter.patch('/:id/status', requireAuth, async (req, res) => {
  const l = await editableListing(req);
  const { status, buyerId } = parse(listingStatusSchema, req.body);
  if (status === 'active' && l.removedReason) throw new HttpError(403, `Tin đã bị gỡ: ${l.removedReason}`);
  if (status !== 'sold' && l.status === 'sold') {
    const [done] = await db.select({ id: O.id }).from(O).where(and(eq(O.listingId, l.id), eq(O.status, 'completed'))).limit(1);
    if (done) throw new HttpError(409, 'Món này đã bán qua Sang Tay. Hãy đăng tin mới nếu bạn còn hàng');
  }
  if (buyerId) {
    const [chat] = await db.select({ id: C.id }).from(C).where(and(eq(C.listingId, l.id), eq(C.buyerId, buyerId)));
    if (!chat) throw badRequest('Người mua phải là người đã chat với bạn về tin này');
  }
  const [changed] = await db.update(L).set({ status, soldToId: status === 'sold' ? buyerId ?? null : null, updatedAt: new Date() })
    .where(and(eq(L.id, l.id), ne(L.status, 'reserved'))).returning({ id: L.id });
  if (!changed) throw hasOpenOrder();
  if (status === 'sold' && l.status !== 'sold') void notifySold(l.id, buyerId);
  if (status === 'sold' && buyerId) {
    void notify([buyerId], { type: 'review', title: `${me(req).name} xác nhận đã bán hàng cho bạn`, body: `Đánh giá giao dịch "${l.title}"`, link: '/danh-gia' });
  }
  res.json({ ok: true });
});

/** Những người đã chat về tin, để người bán chọn đã bán cho ai */
listingsRouter.get('/:id/buyers', requireAuth, async (req, res) => {
  const l = await ownListing(req);
  res.json(await db.select({ id: U.id, name: U.name, avatarUrl: U.avatarUrl }).from(C).innerJoin(U, eq(U.id, C.buyerId))
    .where(eq(C.listingId, l.id)).orderBy(desc(C.updatedAt)));
});

/** Đẩy tin lên đầu (3 ngày một lần) hoặc gia hạn tin đã hết hạn; đều làm mới hạn hiển thị 60 ngày */
listingsRouter.post('/:id/renew', requireAuth, async (req, res) => {
  const l = await editableListing(req);
  if (l.status !== 'active') throw new HttpError(409, 'Chỉ đẩy được tin đang hiển thị');
  const [ok] = await db.update(L).set({ bumpedAt: new Date(), updatedAt: new Date(), expiresAt: sql`now() + interval '60 days'` })
    .where(and(eq(L.id, l.id), or(lte(L.expiresAt, new Date()), lte(L.bumpedAt, new Date(Date.now() - BUMP_COOLDOWN_HOURS * 3_600_000))))).returning({ id: L.id });
  if (!ok) {
    const hours = Math.ceil((nextBumpAt(l).getTime() - Date.now()) / 3_600_000);
    throw new HttpError(409, `Tin vừa được đẩy, bạn có thể đẩy tiếp sau ${hours > 48 ? `${Math.ceil(hours / 24)} ngày` : `${hours} giờ`}`);
  }
  res.json({ ok: true });
});

/** Mua gói tin ưu tiên bằng ví; mua tiếp khi còn hạn thì cộng dồn ngày */
listingsRouter.post('/:id/promote', requireAuth, async (req, res) => {
  const l = await editableListing(req);
  if (!isOnSale(l)) throw new HttpError(409, 'Chỉ ưu tiên được tin đang hiển thị');
  await db.transaction(async (tx) => {
    await moveMoney(tx, { userId: l.sellerId, type: 'promotion', amount: -PROMOTION.price, note: `Tin ưu tiên ${PROMOTION.days} ngày: "${l.title}"` });
    await tx.update(L).set({
      isPriority: true, bumpedAt: new Date(),
      priorityUntil: sql`greatest(coalesce(${L.priorityUntil}, now()), now()) + make_interval(days => ${PROMOTION.days}::int)`,
    }).where(eq(L.id, l.id));
  });
  res.json({ ok: true });
});

listingsRouter.delete('/:id', requireAuth, async (req, res) => {
  const l = await editableListing(req);
  const [hasOrder] = await db.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.listingId, l.id)).limit(1);
  if (hasOrder) {
    const [hidden] = await db.update(L).set({ status: 'hidden' }).where(and(eq(L.id, l.id), ne(L.status, 'reserved'))).returning({ id: L.id });
    if (!hidden) throw hasOpenOrder();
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
  const l = await loadListing(param(req, 'id'));
  await db.delete(F).where(and(eq(F.userId, me(req).id), eq(F.listingId, l.id)));
  res.json({ isFavorite: false });
});

listingsRouter.post('/:id/review', requireAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const userId = me(req).id;
  if (l.status !== 'sold' || !l.soldToId || (userId !== l.soldToId && userId !== l.sellerId)) throw forbidden('Chỉ người mua và người bán của tin này được đánh giá');
  await addReview({
    reviewerId: userId, revieweeId: userId === l.sellerId ? l.soldToId : l.sellerId, listingId: l.id, title: l.title, ...parse(reviewInputSchema, req.body),
  });
  res.status(201).json({ ok: true });
});

listingsRouter.post('/:id/report', requireAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const input = parse(reportInputSchema, req.body);
  await db.insert(schema.reports).values({ listingId: l.id, reportedUserId: l.sellerId, reporterId: me(req).id, reason: input.reason, detail: input.detail ?? null }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

listingsRouter.get('/:id/questions', async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const rows = await db.select({ q: Q, asker: { id: U.id, name: U.name, avatarUrl: U.avatarUrl } }).from(Q).innerJoin(U, eq(U.id, Q.askerId))
    .where(eq(Q.listingId, l.id)).orderBy(desc(Q.createdAt)).limit(50);
  const out: ListingQuestion[] = rows.map(({ q, asker }) => ({
    id: q.id, body: q.body, answer: q.answer, createdAt: iso(q.createdAt), answeredAt: q.answeredAt && iso(q.answeredAt), asker,
  }));
  res.json(out);
});

listingsRouter.post('/:id/questions', requireAuth, async (req, res) => {
  const l = await loadListing(param(req, 'id'));
  const user = me(req);
  const { body } = parse(questionInputSchema, req.body);
  if (l.sellerId === user.id) throw badRequest('Đây là tin của bạn');
  if (!isOnSale(l)) throw new HttpError(409, 'Sản phẩm đã bán hoặc không còn hiển thị');
  await assertNotBlocked(user.id, l.sellerId);
  await db.insert(Q).values({ listingId: l.id, askerId: user.id, body });
  void notify([l.sellerId], { type: 'question', title: `${user.name} hỏi về "${l.title}"`, body, link: `/tin/${l.slug}-${l.id}#hoi-dap` });
  res.status(201).json({ ok: true });
});

async function loadQuestion(req: Parameters<typeof me>[0]) {
  const l = await loadListing(param(req, 'id'));
  const qid = param(req, 'questionId');
  const [q] = /^[0-9a-f-]{36}$/i.test(qid) ? await db.select().from(Q).where(and(eq(Q.id, qid), eq(Q.listingId, l.id))) : [];
  if (!q) throw notFound('Câu hỏi không tồn tại');
  return { l, q };
}

listingsRouter.post('/:id/questions/:questionId/answer', requireAuth, async (req, res) => {
  const { l, q } = await loadQuestion(req);
  if (l.sellerId !== me(req).id) throw forbidden('Chỉ người bán trả lời được câu hỏi này');
  const { answer } = parse(answerInputSchema, req.body);
  await db.update(Q).set({ answer, answeredAt: new Date() }).where(eq(Q.id, q.id));
  void notify([q.askerId], { type: 'question', title: 'Người bán đã trả lời câu hỏi của bạn', body: answer, link: `/tin/${l.slug}-${l.id}#hoi-dap` });
  res.json({ ok: true });
});

listingsRouter.delete('/:id/questions/:questionId', requireAuth, async (req, res) => {
  const { l, q } = await loadQuestion(req);
  if (q.askerId !== me(req).id && l.sellerId !== me(req).id) throw forbidden();
  await db.delete(Q).where(eq(Q.id, q.id));
  res.json({ ok: true });
});
