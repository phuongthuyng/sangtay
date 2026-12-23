import {
  MAX_SAVED_SEARCHES, savedSearchInputSchema, savedSearchQuery, userReportInputSchema, type MyListingStats, type MyReviews, type Review, type SavedSearch,
} from '@sangtay/shared';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, optionalAuth, requireAuth } from '../lib/auth';
import { assertNotBlocked } from '../lib/blocks';
import { badRequest, forbidden, HttpError, notFound, param, parse } from '../lib/http';
import { notify } from '../lib/notify';
import { activeOnly, getPublicUser, iso, listCards } from '../lib/queries';
import { pendingReviews } from '../lib/reviews';
import { listVouchers } from '../lib/vouchers';

const { blocks: B, savedSearches: S, follows: FO, listings: L, reviews: R, users: U } = schema;
export const usersRouter = Router();
export const meRouter = Router();

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

usersRouter.get('/:id', optionalAuth, async (req, res) => {
  const id = param(req, 'id');
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  res.json(await getPublicUser(id, req.user?.id));
});

usersRouter.post('/:id/follow', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  const viewer = me(req);
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  if (id === viewer.id) throw badRequest('Bạn không thể theo dõi chính mình');
  await getPublicUser(id);
  const added = await db.insert(FO).values({ followerId: viewer.id, sellerId: id }).onConflictDoNothing().returning();
  if (added.length) void notify([id], { type: 'follow', title: 'Bạn có người theo dõi mới', body: `${viewer.name} vừa theo dõi bạn`, link: `/nguoi-ban/${viewer.id}` });
  res.json({ isFollowing: true });
});

/** Chặn thì hai bên cũng thôi theo dõi nhau */
usersRouter.post('/:id/block', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  const userId = me(req).id;
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  if (id === userId) throw badRequest('Bạn không thể chặn chính mình');
  await getPublicUser(id);
  await db.insert(B).values({ blockerId: userId, blockedId: id }).onConflictDoNothing();
  await db.delete(FO).where(or(and(eq(FO.followerId, userId), eq(FO.sellerId, id)), and(eq(FO.followerId, id), eq(FO.sellerId, userId))));
  res.json({ isBlocked: true });
});

usersRouter.delete('/:id/block', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  await db.delete(B).where(and(eq(B.blockerId, me(req).id), eq(B.blockedId, id)));
  res.json({ isBlocked: false });
});

usersRouter.post('/:id/report', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  if (id === me(req).id) throw badRequest('Bạn không thể tố cáo chính mình');
  await getPublicUser(id);
  const input = parse(userReportInputSchema, req.body);
  await db.insert(schema.reports).values({ reportedUserId: id, reporterId: me(req).id, reason: input.reason, detail: input.detail ?? null }).onConflictDoNothing();
  res.status(201).json({ ok: true });
});

usersRouter.get('/:id/phone', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  const [u] = isUuid(id) ? await db.select({ phone: U.phone, show: U.showPhone }).from(U).where(eq(U.id, id)) : [];
  if (!u?.phone || !u.show) throw forbidden('Người bán chọn không hiện số điện thoại');
  await assertNotBlocked(me(req).id, id);
  res.json({ phone: u.phone });
});

usersRouter.delete('/:id/follow', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  await db.delete(FO).where(and(eq(FO.followerId, me(req).id), eq(FO.sellerId, id)));
  res.json({ isFollowing: false });
});

usersRouter.get('/:id/reviews', async (req, res) => {
  const id = param(req, 'id');
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  const rows = await db.select({
    id: R.id, rating: R.rating, comment: R.comment, createdAt: R.createdAt, listingTitle: R.listingTitle,
    reviewerId: U.id, reviewerName: U.name, reviewerAvatar: U.avatarUrl,
  }).from(R).innerJoin(U, eq(U.id, R.reviewerId)).where(eq(R.sellerId, id)).orderBy(desc(R.createdAt)).limit(50);
  const out: Review[] = rows.map((r) => ({
    id: r.id, rating: r.rating, comment: r.comment, createdAt: iso(r.createdAt), listingTitle: r.listingTitle,
    reviewer: { id: r.reviewerId, name: r.reviewerName, avatarUrl: r.reviewerAvatar },
  }));
  res.json(out);
});

/** Quản lý tin của tôi */
meRouter.get('/listings', requireAuth, async (req, res) => {
  const userId = me(req).id;
  const status = typeof req.query.status === 'string' ? req.query.status : 'active';
  const statusCond =
    status === 'expired'
      ? and(eq(L.status, 'active'), sql`${L.expiresAt} <= now()`)
      : status === 'active'
        ? and(eq(L.status, 'active'), sql`${L.expiresAt} > now()`)
        : eq(L.status, status as 'reserved' | 'sold' | 'hidden');
  const items = await listCards({ where: and(eq(L.sellerId, userId), statusCond), orderBy: [desc(L.updatedAt)], limit: 100, viewerId: userId });
  const extras = await db.select({
    id: L.id, expiresAt: L.expiresAt,
    chats: sql<number>`(select count(*)::int from conversations c where c.listing_id = ${L.id})`,
    favs: sql<number>`(select count(*)::int from favorites f where f.listing_id = ${L.id})`,
  }).from(L).where(eq(L.sellerId, userId));
  const ex = new Map(extras.map((e) => [e.id, e]));
  res.json(items.map((i) => ({
    ...i, expiresAt: iso(ex.get(i.id)!.expiresAt), chatCount: Number(ex.get(i.id)!.chats), favoriteCount: Number(ex.get(i.id)!.favs),
  })));
});

meRouter.get('/listings/stats', requireAuth, async (req, res) => {
  const userId = me(req).id;
  const [s] = await db.select({
    active: sql<number>`count(*) filter (where ${L.status} = 'active' and ${L.expiresAt} > now())::int`,
    reserved: sql<number>`count(*) filter (where ${L.status} = 'reserved')::int`,
    expired: sql<number>`count(*) filter (where ${L.status} = 'active' and ${L.expiresAt} <= now())::int`,
    sold: sql<number>`count(*) filter (where ${L.status} = 'sold')::int`,
    hidden: sql<number>`count(*) filter (where ${L.status} = 'hidden')::int`,
    totalViews: sql<number>`coalesce(sum(${L.views}), 0)::int`,
  }).from(L).where(eq(L.sellerId, userId));
  const out: MyListingStats = {
    active: Number(s?.active ?? 0), reserved: Number(s?.reserved ?? 0), expired: Number(s?.expired ?? 0), sold: Number(s?.sold ?? 0),
    hidden: Number(s?.hidden ?? 0), totalViews: Number(s?.totalViews ?? 0),
  };
  res.json(out);
});

meRouter.get('/favorites', requireAuth, async (req, res) => {
  const userId = me(req).id;
  const items = await listCards({
    where: sql`${L.id} in (select listing_id from favorites where user_id = ${userId})`,
    orderBy: [desc(L.createdAt)], limit: 100, viewerId: userId,
  });
  res.json(items);
});


meRouter.get('/reviews', requireAuth, async (req, res) => {
  const userId = me(req).id;
  const cols = {
    id: R.id, rating: R.rating, comment: R.comment, createdAt: R.createdAt, listingTitle: R.listingTitle,
    personId: U.id, personName: U.name, personAvatar: U.avatarUrl,
  };
  const [received, given] = await Promise.all([
    db.select(cols).from(R).innerJoin(U, eq(U.id, R.reviewerId)).where(eq(R.sellerId, userId)).orderBy(desc(R.createdAt)).limit(100),
    db.select(cols).from(R).innerJoin(U, eq(U.id, R.sellerId)).where(eq(R.reviewerId, userId)).orderBy(desc(R.createdAt)).limit(100),
  ]);
  const base = (r: (typeof received)[number]) => ({ id: r.id, rating: r.rating, comment: r.comment, createdAt: iso(r.createdAt), listingTitle: r.listingTitle });
  const person = (r: (typeof received)[number]) => ({ id: r.personId, name: r.personName, avatarUrl: r.personAvatar });
  const self = { id: userId, name: me(req).name, avatarUrl: null };
  const out: MyReviews = {
    received: received.map((r) => ({ ...base(r), reviewer: person(r) })),
    given: given.map((r) => ({ ...base(r), reviewer: self, seller: person(r) })),
  };
  res.json(out);
});

meRouter.get('/saved-searches', requireAuth, async (req, res) => {
  const rows = await db.select().from(S).where(eq(S.userId, me(req).id)).orderBy(desc(S.createdAt));
  const out: SavedSearch[] = rows.map((r) => ({ id: r.id, name: r.name, query: r.query, createdAt: iso(r.createdAt) }));
  res.json(out);
});

meRouter.post('/saved-searches', requireAuth, async (req, res) => {
  const userId = me(req).id;
  const { name, query } = parse(savedSearchInputSchema, req.body);
  const existing = await db.select({ id: S.id, query: S.query }).from(S).where(eq(S.userId, userId));
  const key = JSON.stringify(savedSearchQuery(query));
  if (existing.some((s) => JSON.stringify(savedSearchQuery(s.query)) === key)) throw new HttpError(409, 'Bạn đã lưu tìm kiếm này');
  if (existing.length >= MAX_SAVED_SEARCHES) throw new HttpError(409, `Mỗi tài khoản lưu tối đa ${MAX_SAVED_SEARCHES} tìm kiếm, hãy xoá bớt`);
  await db.insert(S).values({ userId, name, query });
  res.status(201).json({ ok: true });
});

meRouter.delete('/saved-searches/:id', requireAuth, async (req, res) => {
  const id = param(req, 'id');
  if (isUuid(id)) await db.delete(S).where(and(eq(S.id, id), eq(S.userId, me(req).id)));
  res.json({ ok: true });
});

meRouter.get('/reviews/pending', requireAuth, async (req, res) => {
  res.json(await pendingReviews(me(req).id));
});

/** Quản trị viên duyệt dựa trên hồ sơ và lịch sử giao dịch, không thu giấy tờ tuỳ thân */
meRouter.post('/verification', requireAuth, async (req, res) => {
  const [u] = await db.select().from(U).where(eq(U.id, me(req).id));
  if (u!.verified) throw badRequest('Tài khoản đã được xác thực');
  if (!u!.phone || !u!.avatarUrl || !u!.province) throw badRequest('Hãy bổ sung số điện thoại, ảnh đại diện và khu vực trước khi gửi yêu cầu');
  await db.update(U).set({ verificationRequestedAt: new Date() }).where(eq(U.id, u!.id));
  res.json({ ok: true });
});

meRouter.get('/vouchers', requireAuth, async (req, res) => {
  res.json(await listVouchers(me(req).id));
});

/** Tin mới của những người bán đang theo dõi */
meRouter.get('/following/listings', requireAuth, async (req, res) => {
  const userId = me(req).id;
  res.json(await listCards({
    where: and(activeOnly(), sql`${L.sellerId} in (select seller_id from follows where follower_id = ${userId})`),
    orderBy: [desc(L.bumpedAt)], limit: 20, viewerId: userId,
  }));
});
