import type { Server as HttpServer } from 'node:http';
import { eq } from 'drizzle-orm';
import { Server } from 'socket.io';
import { db, schema } from './db';
import { isAllowedOrigin } from './lib/cors';
import { activeUser } from './lib/auth';

const { conversations: C } = schema;

let io: Server | null = null;

/** Người còn lại trong cuộc trò chuyện, null nếu người gửi không thuộc cuộc trò chuyện đó */
export async function partnerIn(conversationId: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) return null;
  const [c] = await db.select({ buyerId: C.buyerId, sellerId: C.sellerId }).from(C).where(eq(C.id, conversationId));
  if (!c || (c.buyerId !== userId && c.sellerId !== userId)) return null;
  return c.buyerId === userId ? c.sellerId : c.buyerId;
}

/**
 * Socket.IO: mỗi user tham gia phòng "user:<id>".
 * Tin nhắn được gửi qua REST (dễ kiểm thử, có lưu DB) rồi phát realtime cho cả hai phía.
 */
export function attachRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: (origin, cb) => cb(null, isAllowedOrigin(origin)) } });
  io.use((socket, next) => {
    const token = (socket.handshake.auth as { token?: string })?.token;
    activeUser(token ?? null).then((user) => {
      socket.data.userId = user.id;
      next();
    }, () => next(new Error('unauthorized')));
  });
  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    void socket.join(`user:${userId}`);
    const partners = new Map<string, string | null>();
    socket.on('typing', (p: { conversationId?: unknown }) => {
      const id = p?.conversationId;
      if (typeof id !== 'string') return;
      void (async () => {
        if (!partners.has(id)) partners.set(id, await partnerIn(id, userId));
        const to = partners.get(id);
        if (to) io?.to(`user:${to}`).emit('typing', { conversationId: id, from: userId });
      })().catch((e) => console.error('typing', e));
    });
  });
  return io;
}

export function emitToUsers(userIds: string[], event: string, payload: unknown) {
  if (!io) return;
  for (const id of new Set(userIds)) io.to(`user:${id}`).emit(event, payload);
}

/** Ngắt mọi kết nối đang mở; thiết bị còn phiên hợp lệ sẽ tự nối lại */
export const disconnectUser = (userId: string) => void io?.in(`user:${userId}`).disconnectSockets(true);
