import type { AppNotification } from '@sangtay/shared';
import { eq, inArray } from 'drizzle-orm';
import { db, schema } from '../db';
import { env } from '../env';
import { emitToUsers } from '../realtime';
import { mailTemplates, sendMail } from './mail';
import { sendPush } from './push';

/**
 * Một chỗ duy nhất phát thông báo cho mọi sự kiện: Socket.IO (đang mở app/web) + push (app mobile) + email (đơn hàng).
 * Không chờ: lỗi gửi thông báo không được làm hỏng request chính.
 */
const { users: U, orders: O, listings: L } = schema;

/** Lưu vào trung tâm thông báo, báo realtime cho web/app đang mở và gửi push */
export async function notify(userIds: string[], n: { type: AppNotification['type']; title: string; body: string; link: string; data?: Record<string, string> }) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  try {
    await db.insert(schema.notifications).values(ids.map((userId) => ({ userId, type: n.type, title: n.title, body: n.body, link: n.link })));
    emitToUsers(ids, 'notification:new', { type: n.type });
    void sendPush(ids, { title: n.title, body: n.body, data: { type: n.type, ...n.data } });
  } catch (e) {
    console.error('notify lỗi', e);
  }
}

export function notifyNewMessage(p: { to: string; fromName: string; body: string; conversationId: string; listingTitle: string }) {
  void sendPush([p.to], {
    title: p.fromName,
    body: p.body.length > 120 ? `${p.body.slice(0, 117)}…` : p.body,
    data: { type: 'message', conversationId: p.conversationId, listingTitle: p.listingTitle },
  });
}

type OrderEvent = 'new' | 'paid' | 'shipped' | 'completed' | 'cancelled';

const COPY: Record<OrderEvent, { to: 'buyer' | 'seller' | 'both'; headline: string; detail: (title: string) => string }> = {
  new: { to: 'seller', headline: 'Bạn có đơn hàng mới', detail: (t) => `Có người vừa đặt mua "${t}" qua Sang Tay. Hãy chuẩn bị hàng và xác nhận gửi khi đơn đã được thanh toán.` },
  paid: { to: 'both', headline: 'Đơn hàng đã được thanh toán', detail: (t) => `Sang Tay đã nhận tiền cho "${t}" và giữ hộ đến khi người mua xác nhận đã nhận hàng.` },
  shipped: { to: 'buyer', headline: 'Người bán đã gửi hàng', detail: (t) => `"${t}" đang trên đường tới bạn. Hãy kiểm tra hàng rồi bấm "Đã nhận hàng" để hoàn tất.` },
  completed: { to: 'seller', headline: 'Đơn hàng hoàn tất', detail: (t) => `Người mua đã xác nhận nhận "${t}". Tiền hàng đã được cộng vào ví Sang Tay của bạn.` },
  cancelled: { to: 'both', headline: 'Đơn hàng đã bị huỷ', detail: (t) => `Đơn mua "${t}" đã bị huỷ. Nếu đã thanh toán, tiền được hoàn vào ví Sang Tay của người mua.` },
};

export async function notifyOrder(orderId: string, event: OrderEvent, actorId?: string) {
  try {
    const [o] = await db.select({ o: O, title: L.title }).from(O).innerJoin(L, eq(L.id, O.listingId)).where(eq(O.id, orderId));
    if (!o) return;
    const copy = COPY[event];
    let targets = copy.to === 'buyer' ? [o.o.buyerId] : copy.to === 'seller' ? [o.o.sellerId] : [o.o.buyerId, o.o.sellerId];
    if (actorId && copy.to === 'both') targets = targets.filter((id) => id !== actorId);
    emitToUsers([o.o.buyerId, o.o.sellerId], event === 'new' ? 'order:new' : 'order:updated', { id: orderId });
    void notify(targets, { type: 'order', title: copy.headline, body: copy.detail(o.title), link: `/don-hang/${orderId}`, data: { orderId } });
    const users = await db.select({ id: U.id, name: U.name, email: U.email }).from(U).where(inArray(U.id, targets));
    for (const u of users) {
      if (!u.email) continue;
      void sendMail({
        to: u.email,
        ...mailTemplates.orderEvent({
          name: u.name, title: o.title, headline: copy.headline, detail: copy.detail(o.title), code: o.o.code, total: o.o.total,
          link: `${env.webUrl}/don-hang/${orderId}`,
        }),
      });
    }
  } catch (e) {
    console.error('notifyOrder lỗi', e);
  }
}
