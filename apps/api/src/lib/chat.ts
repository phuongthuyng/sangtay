import type { Message } from '@sangtay/shared';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '../db';
import { emitToUsers } from '../realtime';
import { assertNotBlocked } from './blocks';
import { assertNotDeleted } from './deleteAccount';
import { forbidden, notFound } from './http';
import { notifyNewMessage } from './notify';
import { iso } from './queries';

const { conversations: C, messages: M, listings: L, users: U } = schema;

export const toMessage = (m: typeof M.$inferSelect): Message => ({
  id: m.id, conversationId: m.conversationId, senderId: m.senderId, type: m.type, body: m.body,
  imageUrl: m.imageUrl, offerAmount: m.offerAmount, offerStatus: m.offerStatus,
  meetup: m.meetupAt && m.meetupStatus ? { at: iso(m.meetupAt), place: m.meetupPlace ?? '', status: m.meetupStatus } : null,
  createdAt: iso(m.createdAt), readAt: m.readAt ? iso(m.readAt) : null,
});

/** Mỗi người mua có đúng một cuộc trò chuyện cho mỗi tin */
export async function openConversation(p: { listingId: string; buyerId: string; sellerId: string }) {
  const [created] = await db.insert(C).values(p).onConflictDoNothing().returning({ id: C.id });
  if (created) return { id: created.id, created: true };
  const [c] = await db.select({ id: C.id }).from(C).where(and(eq(C.listingId, p.listingId), eq(C.buyerId, p.buyerId)));
  return { id: c!.id, created: false };
}

export async function loadConv(id: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Cuộc trò chuyện không tồn tại');
  const [c] = await db.select().from(C).where(eq(C.id, id));
  if (!c) throw notFound('Cuộc trò chuyện không tồn tại');
  if (c.buyerId !== userId && c.sellerId !== userId) throw forbidden();
  return c;
}

type Extra = Pick<typeof M.$inferInsert, 'type' | 'imageUrl' | 'offerAmount' | 'offerStatus' | 'meetupAt' | 'meetupPlace' | 'meetupStatus'>;

export async function sendMessage(conversationId: string, senderId: string, body: string, extra: Extra = {}) {
  const c = await loadConv(conversationId, senderId);
  await assertNotBlocked(c.buyerId, c.sellerId);
  await assertNotDeleted(c.buyerId, c.sellerId);
  const [m] = await db.insert(M).values({ conversationId, senderId, body, ...extra }).returning();
  await db.update(C).set({ updatedAt: new Date() }).where(eq(C.id, conversationId));
  const msg = toMessage(m!);
  emitToUsers([c.buyerId, c.sellerId], 'message:new', msg);
  const [info] = await db.select({ sender: U.name, title: L.title }).from(U).innerJoin(L, eq(L.id, c.listingId)).where(eq(U.id, senderId));
  notifyNewMessage({
    to: c.buyerId === senderId ? c.sellerId : c.buyerId, fromName: info?.sender ?? 'Tin nhắn mới', body, conversationId, listingTitle: info?.title ?? '',
  });
  return msg;
}
