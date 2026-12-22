import { messageInputSchema, startConversationSchema, type Conversation, type Message } from '@sangtay/shared';
import { and, asc, desc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, requireAuth } from '../lib/auth';
import { badRequest, forbidden, notFound, param, parse } from '../lib/http';
import { iso } from '../lib/queries';
import { notifyNewMessage } from '../lib/notify';
import { emitToUsers } from '../realtime';

const { conversations: C, messages: M, listings: L, users: U } = schema;
export const conversationsRouter = Router();
conversationsRouter.use(requireAuth);

const toMessage = (m: typeof M.$inferSelect): Message => ({
  id: m.id, conversationId: m.conversationId, senderId: m.senderId, body: m.body,
  createdAt: iso(m.createdAt), readAt: m.readAt ? iso(m.readAt) : null,
});

async function listFor(userId: string, onlyId?: string): Promise<Conversation[]> {
  const other = sql<string>`case when ${C.buyerId} = ${userId} then ${C.sellerId} else ${C.buyerId} end`;
  const rows = await db.select({
    id: C.id, buyerId: C.buyerId, updatedAt: C.updatedAt,
    listingId: L.id, listingSlug: L.slug, listingTitle: L.title, listingPrice: L.price, listingStatus: L.status,
    listingImage: sql<string | null>`(select li.url from listing_images li where li.listing_id = ${L.id} order by li.position limit 1)`,
    otherId: U.id, otherName: U.name, otherAvatar: U.avatarUrl, otherActive: U.lastActiveAt,
    lastBody: sql<string | null>`(select m.body from messages m where m.conversation_id = ${C.id} order by m.created_at desc limit 1)`,
    lastAt: sql<string | null>`(select m.created_at from messages m where m.conversation_id = ${C.id} order by m.created_at desc limit 1)`,
    lastSender: sql<string | null>`(select m.sender_id from messages m where m.conversation_id = ${C.id} order by m.created_at desc limit 1)`,
    unread: sql<number>`(select count(*)::int from messages m where m.conversation_id = ${C.id} and m.sender_id <> ${userId} and m.read_at is null)`,
  }).from(C)
    .innerJoin(L, eq(L.id, C.listingId))
    .innerJoin(U, eq(U.id, other))
    .where(and(or(eq(C.buyerId, userId), eq(C.sellerId, userId)), onlyId ? eq(C.id, onlyId) : undefined))
    .orderBy(desc(C.updatedAt));
  return rows.map((r) => ({
    id: r.id,
    role: r.buyerId === userId ? 'buyer' : 'seller',
    listing: { id: r.listingId, slug: r.listingSlug, title: r.listingTitle, price: r.listingPrice, image: r.listingImage, status: r.listingStatus },
    other: { id: r.otherId, name: r.otherName, avatarUrl: r.otherAvatar, lastActiveAt: iso(r.otherActive) },
    lastMessage: r.lastBody && r.lastAt ? { body: r.lastBody, createdAt: iso(r.lastAt), senderId: r.lastSender! } : null,
    unreadCount: Number(r.unread),
    updatedAt: iso(r.updatedAt),
  }));
}

conversationsRouter.get('/', async (req, res) => {
  res.json(await listFor(me(req).id));
});

conversationsRouter.get('/unread-count', async (req, res) => {
  const userId = me(req).id;
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(M).innerJoin(C, eq(C.id, M.conversationId))
    .where(and(or(eq(C.buyerId, userId), eq(C.sellerId, userId)), ne(M.senderId, userId), isNull(M.readAt)));
  res.json({ count: Number(r?.n ?? 0) });
});

/** Mở (hoặc tạo) cuộc trò chuyện về một tin đăng */
conversationsRouter.post('/', async (req, res) => {
  const userId = me(req).id;
  const input = parse(startConversationSchema, req.body);
  const [l] = await db.select().from(L).where(eq(L.id, input.listingId));
  if (!l) throw notFound('Tin đăng không tồn tại');
  if (l.sellerId === userId) throw badRequest('Bạn không thể chat với chính mình');
  let [c] = await db.select().from(C).where(and(eq(C.listingId, l.id), eq(C.buyerId, userId)));
  if (!c) [c] = await db.insert(C).values({ listingId: l.id, buyerId: userId, sellerId: l.sellerId }).returning();
  if (input.message) await sendMessage(c!.id, userId, input.message);
  const [conv] = await listFor(userId, c!.id);
  res.status(201).json(conv);
});

async function loadConv(id: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Cuộc trò chuyện không tồn tại');
  const [c] = await db.select().from(C).where(eq(C.id, id));
  if (!c) throw notFound('Cuộc trò chuyện không tồn tại');
  if (c.buyerId !== userId && c.sellerId !== userId) throw forbidden();
  return c;
}

async function sendMessage(conversationId: string, senderId: string, body: string) {
  const c = await loadConv(conversationId, senderId);
  const [m] = await db.insert(M).values({ conversationId, senderId, body }).returning();
  await db.update(C).set({ updatedAt: new Date() }).where(eq(C.id, conversationId));
  const msg = toMessage(m!);
  emitToUsers([c.buyerId, c.sellerId], 'message:new', msg);
  const [info] = await db.select({ sender: U.name, title: L.title }).from(U).innerJoin(L, eq(L.id, c.listingId)).where(eq(U.id, senderId));
  notifyNewMessage({
    to: c.buyerId === senderId ? c.sellerId : c.buyerId, fromName: info?.sender ?? 'Tin nhắn mới', body, conversationId, listingTitle: info?.title ?? '',
  });
  return msg;
}

conversationsRouter.get('/:id', async (req, res) => {
  const userId = me(req).id;
  await loadConv(param(req, 'id'), userId);
  const [conv] = await listFor(userId, param(req, 'id'));
  res.json(conv);
});

conversationsRouter.get('/:id/messages', async (req, res) => {
  const c = await loadConv(param(req, 'id'), me(req).id);
  const rows = await db.select().from(M).where(eq(M.conversationId, c.id)).orderBy(asc(M.createdAt)).limit(500);
  res.json(rows.map(toMessage));
});

conversationsRouter.post('/:id/messages', async (req, res) => {
  const { body } = parse(messageInputSchema, req.body);
  res.status(201).json(await sendMessage(param(req, 'id'), me(req).id, body));
});

conversationsRouter.post('/:id/read', async (req, res) => {
  const userId = me(req).id;
  const c = await loadConv(param(req, 'id'), userId);
  await db.update(M).set({ readAt: new Date() })
    .where(and(eq(M.conversationId, c.id), ne(M.senderId, userId), isNull(M.readAt)));
  emitToUsers([c.buyerId === userId ? c.sellerId : c.buyerId], 'conversation:read', { conversationId: c.id, by: userId });
  res.json({ ok: true });
});
