import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { isAllowedOrigin } from './lib/cors';
import { verifyToken } from './lib/auth';

let io: Server | null = null;

/**
 * Socket.IO: mỗi user tham gia phòng "user:<id>".
 * Tin nhắn được gửi qua REST (dễ kiểm thử, có lưu DB) rồi phát realtime cho cả hai phía.
 */
export function attachRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: (origin, cb) => cb(null, isAllowedOrigin(origin)) } });
  io.use((socket, next) => {
    const token = (socket.handshake.auth as { token?: string })?.token;
    const user = token ? verifyToken(token) : null;
    if (!user) return next(new Error('unauthorized'));
    socket.data.userId = user.id;
    next();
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
