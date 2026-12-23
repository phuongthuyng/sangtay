import type { AppNotification } from '@sangtay/shared';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, requireAuth } from '../lib/auth';
import { notFound, param } from '../lib/http';
import { iso } from '../lib/queries';

const { notifications: N } = schema;
export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req, res) => {
  const rows = await db.select().from(N).where(eq(N.userId, me(req).id)).orderBy(desc(N.createdAt)).limit(50);
  const out: AppNotification[] = rows.map((n) => ({
    id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, createdAt: iso(n.createdAt), readAt: n.readAt ? iso(n.readAt) : null,
  }));
  res.json(out);
});

notificationsRouter.get('/unread-count', async (req, res) => {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(N).where(and(eq(N.userId, me(req).id), isNull(N.readAt)));
  res.json({ count: Number(r?.n ?? 0) });
});

notificationsRouter.post('/read', async (req, res) => {
  await db.update(N).set({ readAt: new Date() }).where(and(eq(N.userId, me(req).id), isNull(N.readAt)));
  res.json({ ok: true });
});

notificationsRouter.post('/:id/read', async (req, res) => {
  const id = param(req, 'id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Thông báo không tồn tại');
  await db.update(N).set({ readAt: new Date() }).where(and(eq(N.id, id), eq(N.userId, me(req).id), isNull(N.readAt)));
  res.json({ ok: true });
});
