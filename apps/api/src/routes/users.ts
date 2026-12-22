import type { MyListingStats, Review } from '@sangtay/shared';
import { and, desc, eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, requireAuth } from '../lib/auth';
import { notFound, param } from '../lib/http';
import { getPublicUser, iso, listCards } from '../lib/queries';

const { listings: L, reviews: R, users: U } = schema;
export const usersRouter = Router();
export const meRouter = Router();

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

usersRouter.get('/:id', async (req, res) => {
  const id = param(req, 'id');
  if (!isUuid(id)) throw notFound('Không tìm thấy người dùng');
  res.json(await getPublicUser(id));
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
        : eq(L.status, status as 'sold' | 'hidden');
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
    expired: sql<number>`count(*) filter (where ${L.status} = 'active' and ${L.expiresAt} <= now())::int`,
    sold: sql<number>`count(*) filter (where ${L.status} = 'sold')::int`,
    hidden: sql<number>`count(*) filter (where ${L.status} = 'hidden')::int`,
    totalViews: sql<number>`coalesce(sum(${L.views}), 0)::int`,
  }).from(L).where(eq(L.sellerId, userId));
  const out: MyListingStats = {
    active: Number(s?.active ?? 0), expired: Number(s?.expired ?? 0), sold: Number(s?.sold ?? 0),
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

