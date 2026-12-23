import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { isAllowedOrigin } from './lib/cors';
import { activeUser } from './lib/auth';

let io: Server | null = null;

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
    socket.on('typing', (p: { conversationId: string; to: string }) => {
      if (p?.to) io?.to(`user:${p.to}`).emit('typing', { conversationId: p.conversationId, from: userId });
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
