import { ORDER_DEADLINE_HOURS as H, PLATFORM_CARRIER, shippingQuotes, splitAddress, type ShipmentStatus } from '@sangtay/shared';
import { and, asc, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import { db, schema, type DB } from '../db';
import { HttpError } from './http';
import { notifyOrder } from './notify';
import type { OrderRow } from './orders';

const { orders: O, listings: L, shipmentEvents: S } = schema;
const HOUR = 3_600_000;

/**
 * Đơn vị vận chuyển mô phỏng: lên lịch sẵn cả hành trình lúc tạo vận đơn, nên không cần tiến trình nền đẩy từng chặng.
 * Khi nối với hãng thật, chỉ cần thay hàm này bằng lệnh tạo đơn của hãng và ghi shipment_events từ webhook.
 */
export async function createShipment(tx: DB, o: OrderRow) {
  const [from] = await tx.select({ category: L.category, province: L.province, district: L.district }).from(L).where(eq(L.id, o.listingId));
  const to = splitAddress(o.shippingAddress);
  const quote = shippingQuotes({ category: from!.category, from: from!.province, to: to.province ?? from!.province }).find((q) => q.service === o.shippingService);
  if (!quote) throw new HttpError(409, 'Đơn này không tạo được vận đơn, hãy tự gửi hàng và nhập mã vận đơn');
  const total = ((quote.days[0] + quote.days[1]) / 2) * 24;
  const origin = `${from!.district}, ${from!.province}`;
  const destination = to.province ?? from!.province;
  const steps: [ShipmentStatus, string, number][] = [
    ['created', origin, 0],
    ['picked_up', origin, 3],
    ['arrived', `Kho ${from!.province}`, 6],
    ...(quote.zone === 'same_province' ? [] : [
      ['in_transit', `${from!.province} → ${destination}`, 9],
      ['arrived', `Kho ${destination}`, total - 12],
    ] as [ShipmentStatus, string, number][]),
    ['out_for_delivery', destination, total - 4],
    ['delivered', o.shippingAddress, total],
  ];
  const now = Date.now();
  await tx.insert(S).values(steps.map(([status, place, h]) => ({ orderId: o.id, status, place, at: new Date(now + h * HOUR) })));
  return {
    carrier: PLATFORM_CARRIER, trackingCode: `STX${o.code.slice(2)}`,
    etaAt: new Date(now + total * HOUR), deadlineAt: new Date(now + (total + H.confirmDelivered) * HOUR),
  };
}

/** Bỏ các chặng chưa diễn ra khi đơn kết thúc sớm */
export const stopShipment = (tx: DB, orderId: string) => tx.delete(S).where(and(eq(S.orderId, orderId), gt(S.at, new Date())));

export async function assertDelivered(tx: DB, orderId: string) {
  const steps = await tx.select({ status: S.status, at: S.at }).from(S).where(eq(S.orderId, orderId));
  if (steps.some((s) => s.status === 'delivered' && s.at > new Date())) throw new HttpError(409, 'Đơn vị vận chuyển chưa giao hàng tới bạn');
}

/** Kéo hành trình còn lại về sớm hơn để chặng kế tiếp diễn ra ngay (chỉ dùng ở bản demo) */
export async function advanceShipment(tx: DB, o: OrderRow) {
  const [next] = await tx.select({ at: S.at }).from(S).where(and(eq(S.orderId, o.id), gt(S.at, new Date()))).orderBy(asc(S.at)).limit(1);
  if (!next) throw new HttpError(409, 'Vận đơn đã kết thúc');
  const shift = next.at.getTime() - Date.now() + 1;
  const earlier = (d: Date | null) => d && new Date(d.getTime() - shift);
  await tx.update(S).set({ at: sql`${S.at} - ${shift} * interval '1 millisecond'` }).where(and(eq(S.orderId, o.id), gt(S.at, new Date())));
  await tx.update(O).set({ etaAt: earlier(o.etaAt), deadlineAt: earlier(o.deadlineAt), updatedAt: new Date() }).where(eq(O.id, o.id));
}

/** Báo cho người mua khi hàng đang giao và khi đã giao. Đánh dấu trước khi gửi nên mỗi chặng chỉ báo một lần */
export async function notifyShipments() {
  const due = await db.update(S).set({ notified: true }).where(and(eq(S.notified, false), lte(S.at, new Date())))
    .returning({ orderId: S.orderId, status: S.status, at: S.at });
  const live = due.length ? await db.select({ id: O.id }).from(O).where(and(inArray(O.id, due.map((d) => d.orderId)), eq(O.status, 'shipping'))) : [];
  for (const { id } of live) {
    const reached = due.filter((d) => d.orderId === id).map((d) => d.status);
    if (reached.includes('delivered')) await notifyOrder(id, 'delivered');
    else if (reached.includes('out_for_delivery')) await notifyOrder(id, 'out_for_delivery');
  }
}
