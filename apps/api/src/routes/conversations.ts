import {
  formatDateTime, formatPrice, imageMessageSchema, meetupActionSchema, meetupInputSchema, messageInputSchema, offerInputSchema, offerResponseSchema, OFFER_VALID_HOURS, startConversationSchema, type Conversation,
} from '@sangtay/shared';
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db, schema } from '../db';
import { me, requireAuth } from '../lib/auth';
import { assertNotBlocked } from '../lib/blocks';
import { loadConv, openConversation, sendMessage, toMessage } from '../lib/chat';
import { badRequest, forbidden, HttpError, notFound, param, parse } from '../lib/http';
import { hoursFromNow } from '../lib/orders';
import { iso, isOnSale } from '../lib/queries';
import { notify } from '../lib/notify';
import { emitToUsers } from '../realtime';

const { conversations: C, messages: M, listings: L, users: U } = schema;
export const conversationsRouter = Router();
conversationsRouter.use(requireAuth);

async function listFor(userId: string, onlyId?: string): Promise<Conversation[]> {
  const other = sql<string>`case when ${C.buyerId} = ${userId} then ${C.sellerId} else ${C.buyerId} end`;
  const rows = await db.select({
    id: C.id, buyerId: C.buyerId, updatedAt: C.updatedAt,
    listingId: L.id, listingSlug: L.slug, listingTitle: L.title, listingPrice: L.price, listingStatus: L.status, listingNegotiable: L.negotiable,
    listingImage: sql<string | null>`(select li.url from listing_images li where li.listing_id = ${L.id} order by li.position limit 1)`,
    otherId: U.id, otherName: U.name, otherAvatar: U.avatarUrl, otherActive: U.lastActiveAt, otherVerified: U.verified, otherDeleted: sql<boolean>`${U.deletedAt} is not null`,
    agreedPrice: sql<string | null>`(select least(m.offer_amount, ${L.price}) from messages m where m.conversation_id = ${C.id} and m.offer_status = 'accepted' and m.offer_expires_at > now() order by m.created_at desc limit 1)`,
    lastBody: sql<string | null>`(select m.body from messages m where m.conversation_id = ${C.id} order by m.created_at desc limit 1)`,
    lastAt: sql<string | null>`(select m.created_at from messages m where m.conversation_id = ${C.id} order by m.created_at desc limit 1)`,
    lastSender: sql<string | null>`(select m.sender_id from messages m where m.conversation_id = ${C.id} order by m.created_at desc limit 1)`,
    blockedByMe: sql<boolean>`exists(select 1 from blocks b where b.blocker_id = ${userId} and b.blocked_id = ${U.id})`,
    unread: sql<number>`(select count(*)::int from messages m where m.conversation_id = ${C.id} and m.sender_id <> ${userId} and m.read_at is null)`,
  }).from(C)
    .innerJoin(L, eq(L.id, C.listingId))
    .innerJoin(U, eq(U.id, other))
    .where(and(or(eq(C.buyerId, userId), eq(C.sellerId, userId)), onlyId ? eq(C.id, onlyId) : undefined))
    .orderBy(desc(C.updatedAt));
  return rows.map((r) => ({
    id: r.id,
    role: r.buyerId === userId ? 'buyer' : 'seller',
    listing: { id: r.listingId, slug: r.listingSlug, title: r.listingTitle, price: r.listingPrice, image: r.listingImage, status: r.listingStatus, negotiable: r.listingNegotiable },
    other: { id: r.otherId, name: r.otherName, avatarUrl: r.otherAvatar, lastActiveAt: iso(r.otherActive), verified: r.otherVerified, deleted: r.otherDeleted },
    blockedByMe: r.blockedByMe,
    agreedPrice: r.agreedPrice == null ? null : Number(r.agreedPrice),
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
  await assertNotBlocked(userId, l.sellerId);
  const [existing] = await db.select({ id: C.id }).from(C).where(and(eq(C.listingId, l.id), eq(C.buyerId, userId)));
  if (!existing && !isOnSale(l)) throw new HttpError(409, 'Sản phẩm đã bán hoặc không còn hiển thị');
  const { id } = existing ?? await openConversation({ listingId: l.id, buyerId: userId, sellerId: l.sellerId });
  if (input.message) await sendMessage(id, userId, input.message);
  const [conv] = await listFor(userId, id);
  res.status(201).json(conv);
});

conversationsRouter.get('/:id', async (req, res) => {
  const userId = me(req).id;
  await loadConv(param(req, 'id'), userId);
  const [conv] = await listFor(userId, param(req, 'id'));
  res.json(conv);
});

conversationsRouter.get('/:id/messages', async (req, res) => {
  const c = await loadConv(param(req, 'id'), me(req).id);
  const rows = await db.select().from(M).where(eq(M.conversationId, c.id)).orderBy(desc(M.createdAt)).limit(500);
  res.json(rows.reverse().map(toMessage));
});

conversationsRouter.post('/:id/messages', async (req, res) => {
  const { body } = parse(messageInputSchema, req.body);
  res.status(201).json(await sendMessage(param(req, 'id'), me(req).id, body));
});

conversationsRouter.post('/:id/images', async (req, res) => {
  const { imageUrl } = parse(imageMessageSchema, req.body);
  res.status(201).json(await sendMessage(param(req, 'id'), me(req).id, '[Hình ảnh]', { type: 'image', imageUrl }));
});

/** Trả giá: mỗi cuộc trò chuyện chỉ có một đề nghị đang chờ, đề nghị mới thay cho đề nghị cũ */
conversationsRouter.post('/:id/offers', async (req, res) => {
  const userId = me(req).id;
  const c = await loadConv(param(req, 'id'), userId);
  const { amount } = parse(offerInputSchema, req.body);
  const [l] = await db.select().from(L).where(eq(L.id, c.listingId));
  if (!l || !isOnSale(l)) throw new HttpError(409, 'Sản phẩm đã bán hoặc không còn hiển thị');
  if (!l.negotiable) throw new HttpError(409, 'Người bán không nhận trả giá cho sản phẩm này');
  if (amount > l.price) throw badRequest('Giá đề nghị không được cao hơn giá đăng bán');
  await assertNotBlocked(c.buyerId, c.sellerId);
  await db.update(M).set({ offerStatus: 'replaced' }).where(and(eq(M.conversationId, c.id), eq(M.offerStatus, 'pending')));
  const msg = await sendMessage(c.id, userId, `Trả giá ${formatPrice(amount)}`, { type: 'offer', offerAmount: amount, offerStatus: 'pending' });
  emitToUsers([c.buyerId, c.sellerId], 'offer:updated', { conversationId: c.id });
  void notify([c.buyerId === userId ? c.sellerId : c.buyerId], {
    type: 'offer', title: `${me(req).name} trả giá ${formatPrice(amount)}`, body: l.title, link: `/chat/${c.id}`, data: { conversationId: c.id },
  });
  res.status(201).json(msg);
});

conversationsRouter.post('/:id/offers/:messageId/respond', async (req, res) => {
  const userId = me(req).id;
  const c = await loadConv(param(req, 'id'), userId);
  const { accept } = parse(offerResponseSchema, req.body);
  const [l] = await db.select().from(L).where(eq(L.id, c.listingId));
  if (accept && (!l || !isOnSale(l))) throw new HttpError(409, 'Sản phẩm đã bán hoặc không còn hiển thị');
  const messageId = param(req, 'messageId');
  if (!/^[0-9a-f-]{36}$/i.test(messageId)) throw notFound('Đề nghị không tồn tại');
  // điều kiện nằm trong UPDATE để hai lần bấm cùng lúc chỉ có một lần được tính
  const [m] = await db.update(M).set({ offerStatus: accept ? 'accepted' : 'declined', offerExpiresAt: accept ? hoursFromNow(OFFER_VALID_HOURS) : null })
    .where(and(eq(M.id, messageId), eq(M.conversationId, c.id), eq(M.offerStatus, 'pending'), ne(M.senderId, userId))).returning();
  if (!m) throw new HttpError(409, 'Đề nghị này không còn hiệu lực');
  emitToUsers([c.buyerId, c.sellerId], 'offer:updated', { conversationId: c.id });
  void notify([m.senderId], {
    type: 'offer', title: `${me(req).name} ${accept ? 'đồng ý' : 'từ chối'} giá ${formatPrice(m.offerAmount)}`,
    body: l?.title ?? '', link: `/chat/${c.id}`, data: { conversationId: c.id },
  });
  res.json(toMessage(m));
});

/** Hẹn gặp xem hàng: như trả giá, đề nghị mới thay cho lịch hẹn trước đó */
conversationsRouter.post('/:id/meetups', async (req, res) => {
  const user = me(req);
  const c = await loadConv(param(req, 'id'), user.id);
  const input = parse(meetupInputSchema, req.body);
  const [l] = await db.select().from(L).where(eq(L.id, c.listingId));
  if (!l || !(isOnSale(l) || l.status === 'reserved')) throw new HttpError(409, 'Sản phẩm đã bán hoặc không còn hiển thị');
  await assertNotBlocked(c.buyerId, c.sellerId);
  await db.update(M).set({ meetupStatus: 'replaced' }).where(and(eq(M.conversationId, c.id), inArray(M.meetupStatus, ['pending', 'accepted'])));
  const at = new Date(input.at);
  const msg = await sendMessage(c.id, user.id, `Hẹn xem hàng ${formatDateTime(at)} tại ${input.place}`, { type: 'meetup', meetupAt: at, meetupPlace: input.place, meetupStatus: 'pending' });
  emitToUsers([c.buyerId, c.sellerId], 'offer:updated', { conversationId: c.id });
  void notify([c.buyerId === user.id ? c.sellerId : c.buyerId], {
    type: 'meetup', title: `${user.name} hẹn xem hàng ${formatDateTime(at)}`, body: `${l.title} · ${input.place}`, link: `/chat/${c.id}`, data: { conversationId: c.id },
  });
  res.status(201).json(msg);
});

const MEETUP_DONE = { accept: 'đồng ý lịch hẹn', decline: 'từ chối lịch hẹn', cancel: 'huỷ lịch hẹn' } as const;

conversationsRouter.post('/:id/meetups/:messageId', async (req, res) => {
  const user = me(req);
  const c = await loadConv(param(req, 'id'), user.id);
  const { action } = parse(meetupActionSchema, req.body);
  const messageId = param(req, 'messageId');
  if (!/^[0-9a-f-]{36}$/i.test(messageId)) throw notFound('Lịch hẹn không tồn tại');
  // người nhận trả lời khi còn chờ; huỷ thì người đề nghị rút lại được ngay, còn khi đã chốt thì cả hai bên đều huỷ được
  const allowed = action === 'cancel'
    ? or(eq(M.meetupStatus, 'accepted'), and(eq(M.meetupStatus, 'pending'), eq(M.senderId, user.id)))
    : and(eq(M.meetupStatus, 'pending'), ne(M.senderId, user.id));
  const [m] = await db.update(M).set({ meetupStatus: action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'cancelled' })
    .where(and(eq(M.id, messageId), eq(M.conversationId, c.id), allowed, gt(M.meetupAt, new Date()))).returning();
  if (!m) throw new HttpError(409, 'Lịch hẹn này không còn hiệu lực');
  emitToUsers([c.buyerId, c.sellerId], 'offer:updated', { conversationId: c.id });
  void notify([c.buyerId === user.id ? c.sellerId : c.buyerId], {
    type: 'meetup', title: `${user.name} ${MEETUP_DONE[action]}`, body: `${formatDateTime(m.meetupAt!)} · ${m.meetupPlace}`, link: `/chat/${c.id}`, data: { conversationId: c.id },
  });
  res.json(toMessage(m));
});

conversationsRouter.post('/:id/read', async (req, res) => {
  const userId = me(req).id;
  const c = await loadConv(param(req, 'id'), userId);
  await db.update(M).set({ readAt: new Date() })
    .where(and(eq(M.conversationId, c.id), ne(M.senderId, userId), isNull(M.readAt)));
  emitToUsers([c.buyerId === userId ? c.sellerId : c.buyerId], 'conversation:read', { conversationId: c.id, by: userId });
  res.json({ ok: true });
});
