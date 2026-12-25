import type { Message } from '@sangtay/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from './api';

let socket: Socket | null = null;
let currentToken: string | null = null;

export function getSocket(token: string): Socket {
  if (socket && currentToken === token) return socket;
  socket?.disconnect();
  currentToken = token;
  socket = io(API_URL, { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}

/** Lắng nghe sự kiện realtime toàn cục và làm mới dữ liệu liên quan */
export function useRealtime(token: string | null) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!token) {
      socket?.disconnect();
      socket = null;
      currentToken = null;
      return;
    }
    const s = getSocket(token);
    const onMessage = (m: Message) => {
      qc.setQueryData<Message[]>(['messages', m.conversationId], (old) =>
        old && !old.some((x) => x.id === m.id) ? [...old, m] : old,
      );
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['unread'] });
    };
    // mất mạng hoặc máy ngủ thì sự kiện trong lúc đó bị lỡ, nối lại xong phải tải lại
    const onReconnect = () => {
      for (const key of ['messages', 'conversations', 'unread', 'orders', 'notifications', 'me']) void qc.invalidateQueries({ queryKey: [key] });
    };
    const onOrder = () => void qc.invalidateQueries({ queryKey: ['orders'] });
    const onNotification = () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      void qc.invalidateQueries({ queryKey: ['wallet'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    };
    const onOffer = (p: { conversationId: string }) => {
      void qc.invalidateQueries({ queryKey: ['messages', p.conversationId] });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['listing'] });
    };
    s.io.on('reconnect', onReconnect);
    s.on('message:new', onMessage);
    s.on('notification:new', onNotification);
    s.on('offer:updated', onOffer);
    s.on('conversation:read', () => void qc.invalidateQueries({ queryKey: ['messages'] }));
    s.on('order:new', onOrder);
    s.on('order:updated', onOrder);
    return () => {
      s.io.off('reconnect', onReconnect);
      s.off('message:new', onMessage);
      s.off('notification:new', onNotification);
      s.off('offer:updated', onOffer);
      s.off('order:new', onOrder);
      s.off('order:updated', onOrder);
      s.off('conversation:read');
    };
  }, [token, qc]);
}
