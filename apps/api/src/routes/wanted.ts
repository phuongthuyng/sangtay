import { formatPrice, WANTED_DAYS, wantedInputSchema, wantedOfferSchema, wantedQuerySchema, type Paginated, type WantedPost } from '@sangtay/shared';
import { and, desc, eq, gt, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, optionalAuth, requireAuth } from '../lib/auth';
import { assertNotBlocked } from '../lib/blocks';
import { openConversation, sendMessage } from '../lib/chat';
import { badRequest, forbidden, HttpError, notFound, param, parse } from '../lib/http';
import { notify } from '../lib/notify';
import { hoursFromNow } from '../lib/orders';
import { iso, isOnSale } from '../lib/queries';

const { wantedPosts: W, listings: L, users: U } = schema;
export const wantedRouter = Router();

wantedRouter.get('/', optionalAuth, async (req, res) => {
  const q = parse(wantedQuerySchema, req.query);
  if (q.mine && !req.user) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  const where = and(
    q.mine ? eq(W.userId, req.user!.id) : and(eq(W.status, 'open'), gt(W.expiresAt, new Date())),
    q.category ? eq(W.category, q.category) : undefined,
    q.province ? eq(W.province, q.province) : undefined,
  );
  const [rows, [count]] = await Promise.all([
    db.select({ w: W, user: { id: U.id, name: U.name, avatarUrl: U.avatarUrl, verified: U.verified } }).from(W).innerJoin(U, eq(U.id, W.userId))
      .where(where).orderBy(desc(W.createdAt)).limit(q.pageSize).offset((q.page - 1) * q.pageSize),
    db.select({ n: sql<number>`count(*)::int` }).from(W).where(where),
  ]);
  const total = count!.n;
  const body: Paginated<WantedPost> = {
    items: rows.map(({ w, user }) => ({
      id: w.id, title: w.title, description: w.description, category: w.category, maxPrice: w.maxPrice, province: w.province, district: w.district,
      status: w.expiresAt <= new Date() ? 'closed' : w.status, offerCount: w.offerCount, createdAt: iso(w.createdAt), user,
    })),
    total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
  };
  res.json(body);
});

wantedRouter.post('/', requireAuth, async (req, res) => {
  const input = parse(wantedInputSchema, req.body);
  const [w] = await db.insert(W).values({
    ...input, maxPrice: input.maxPrice ?? null, description: input.description || null, district: input.district || null,
    userId: me(req).id, expiresAt: hoursFromNow(WANTED_DAYS * 24),
  }).returning({ id: W.id });
  res.status(201).json(w);
});

async function loadPost(req: Parameters<typeof me>[0]) {
  const id = param(req, 'id');
  const [w] = /^[0-9a-f-]{36}$/i.test(id) ? await db.select().from(W).where(eq(W.id, id)) : [];
  if (!w) throw notFound('Tin cần mua không tồn tại');
  return w;
}

wantedRouter.post('/:id/close', requireAuth, async (req, res) => {
  const w = await loadPost(req);
  if (w.userId !== me(req).id) throw forbidden();
  await db.update(W).set({ status: 'closed' }).where(eq(W.id, w.id));
  res.json({ ok: true });
});

wantedRouter.delete('/:id', requireAuth, async (req, res) => {
  const w = await loadPost(req);
  if (w.userId !== me(req).id) throw forbidden();
  await db.delete(W).where(eq(W.id, w.id));
  res.json({ ok: true });
});

/** Người bán chào một tin đang bán của mình; hai bên trao đổi tiếp trong chat của tin đó */
wantedRouter.post('/:id/offers', requireAuth, async (req, res) => {
  const w = await loadPost(req);
  const seller = me(req);
  const { listingId, message } = parse(wantedOfferSchema, req.body);
  if (w.userId === seller.id) throw badRequest('Đây là tin cần mua của bạn');
  if (w.status !== 'open' || w.expiresAt <= new Date()) throw new HttpError(409, 'Người này không còn cần mua nữa');
  const [l] = await db.select().from(L).where(eq(L.id, listingId));
  if (!l || l.sellerId !== seller.id) throw forbidden('Đây không phải tin đăng của bạn');
  if (!isOnSale(l)) throw new HttpError(409, 'Chỉ chào được tin đang hiển thị');
  await assertNotBlocked(seller.id, w.userId);
  const { id, created } = await openConversation({ listingId: l.id, buyerId: w.userId, sellerId: seller.id });
  if (!created) throw new HttpError(409, 'Bạn đã trò chuyện với người này về tin đó, hãy nhắn tiếp trong Tin nhắn');
  await sendMessage(id, seller.id, message || `Chào bạn, mình có “${l.title}” giá ${formatPrice(l.price)}, đúng món bạn đang tìm.`);
  await db.update(W).set({ offerCount: sql`${W.offerCount} + 1` }).where(eq(W.id, w.id));
  void notify([w.userId], { type: 'wanted', title: `${seller.name} có món bạn cần`, body: `${l.title} · ${formatPrice(l.price)}`, link: `/chat/${id}` });
  res.status(201).json({ id });
});
