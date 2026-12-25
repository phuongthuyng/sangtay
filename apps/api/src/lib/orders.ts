import { formatPrice, ORDER_DEADLINE_HOURS as H, type Order, type OrderEvent, type OrderStatus } from '@sangtay/shared';
import { and, asc, desc, eq, lte, or, sql } from 'drizzle-orm';
import { db, schema, type DB } from '../db';
import { forbidden, HttpError, notFound } from './http';
import { notify, notifyOrder, notifySold } from './notify';
import { iso } from './queries';
import { moveMoney } from './wallet';

const { orders: O, orderEvents: OE, disputes: D, listings: L, users: U } = schema;

export type OrderRow = typeof O.$inferSelect;
type Actor = NonNullable<OrderEvent['by']>;

export const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000);
const shipDeadline = (o: Pick<OrderRow, 'deliveryMethod'>) => hoursFromNow(o.deliveryMethod === 'meetup' ? H.meet : H.ship);

export async function loadOrders(userId: string, opts: { id?: string; role?: 'buyer' | 'seller' } = {}): Promise<Order[]> {
  const counterpart = sql<string>`case when ${O.buyerId} = ${userId} then ${O.sellerId} else ${O.buyerId} end`;
  const who = opts.role === 'buyer' ? eq(O.buyerId, userId) : opts.role === 'seller' ? eq(O.sellerId, userId) : or(eq(O.buyerId, userId), eq(O.sellerId, userId));
  const rows = await db.select({
    o: O, d: D, lSlug: L.slug,
    reviewed: sql<boolean>`exists (select 1 from reviews r where r.order_id = ${O.id} and r.reviewer_id = ${userId})`,
    uId: U.id, uName: U.name, uAvatar: U.avatarUrl,
  }).from(O).innerJoin(L, eq(L.id, O.listingId)).innerJoin(U, eq(U.id, counterpart)).leftJoin(D, eq(D.orderId, O.id))
    .where(and(who, opts.id ? eq(O.id, opts.id) : undefined)).orderBy(desc(O.createdAt));
  return rows.map(({ o, d, ...r }) => ({
    id: o.id, code: o.code, status: o.status, paymentMethod: o.paymentMethod, amount: o.amount, shippingFee: o.shippingFee,
    serviceFee: o.serviceFee, discount: o.discount, voucherCode: o.voucherCode, deliveryMethod: o.deliveryMethod, total: o.total,
    reviewed: r.reviewed, shippingName: o.shippingName, shippingPhone: o.shippingPhone, shippingAddress: o.shippingAddress,
    note: o.note, createdAt: iso(o.createdAt), paidAt: o.paidAt ? iso(o.paidAt) : null, paymentRef: o.paymentRef,
    carrier: o.carrier, trackingCode: o.trackingCode, cancelReason: o.cancelReason, deadlineAt: o.deadlineAt ? iso(o.deadlineAt) : null,
    dispute: d && { reason: d.reason, detail: d.detail, images: d.images, sellerReply: d.sellerReply, status: d.status, createdAt: iso(d.createdAt) },
    role: o.buyerId === userId ? 'buyer' : 'seller',
    listing: { id: o.listingId, slug: r.lSlug, title: o.listingTitle, image: o.listingImage, price: o.amount },
    counterpart: { id: r.uId, name: r.uName, avatarUrl: r.uAvatar },
  }));
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function getOrder(userId: string, id: string): Promise<Order> {
  const [o] = isUuid(id) ? await loadOrders(userId, { id }) : [];
  if (!o) throw notFound('Đơn hàng không tồn tại');
  const events = await db.select().from(OE).where(eq(OE.orderId, id)).orderBy(asc(OE.createdAt));
  return { ...o, events: events.map((e) => ({ type: e.type, by: e.actor, note: e.note, createdAt: iso(e.createdAt) })) };
}

const log = (tx: DB, orderId: string, type: OrderEvent['type'], actor: Actor | null, note?: string | null) =>
  tx.insert(OE).values({ orderId, type, actor, note: note ?? null });

/**
 * Mọi bước chuyển trạng thái đều đi qua đây: khoá dòng đơn hàng rồi mới kiểm tra, nên hai yêu cầu cùng lúc
 * (bấm hai lần, vừa gửi hàng vừa huỷ) chỉ có một cái được thực hiện và tiền chỉ di chuyển một lần.
 */
async function change<T>(
  id: string, allowed: { from: OrderStatus[]; by?: { userId: string; role: 'buyer' | 'seller' | 'any' } },
  run: (tx: DB, o: OrderRow, actor: 'buyer' | 'seller') => Promise<T>,
): Promise<T> {
  if (!isUuid(id)) throw notFound('Đơn hàng không tồn tại');
  return db.transaction(async (tx) => {
    const [o] = await tx.select().from(O).where(eq(O.id, id)).for('update');
    const actor = o && allowed.by ? (o.buyerId === allowed.by.userId ? 'buyer' : o.sellerId === allowed.by.userId ? 'seller' : null) : 'buyer';
    if (!o || !actor) throw notFound('Đơn hàng không tồn tại');
    if (allowed.by && allowed.by.role !== 'any' && allowed.by.role !== actor) throw forbidden();
    if (!allowed.from.includes(o.status)) throw new HttpError(409, 'Không thể thực hiện ở trạng thái hiện tại của đơn');
    return run(tx, o, actor);
  });
}

const setOrder = (tx: DB, id: string, set: Partial<typeof O.$inferInsert>) =>
  tx.update(O).set({ ...set, updatedAt: new Date() }).where(eq(O.id, id));

/** Chỉ đụng tới tin đang được giữ cho đơn này. Tin bị quản trị viên gỡ trong lúc có đơn thì không mở bán lại */
const releaseListing = (tx: DB, listingId: string, status: 'active' | 'sold' | 'hidden') =>
  tx.update(L).set({ status: status === 'active' ? sql`case when ${L.removedReason} is null then 'active' else 'hidden' end` : status, updatedAt: new Date() }).where(and(eq(L.id, listingId), eq(L.status, 'reserved')));

async function finish(tx: DB, o: OrderRow, actor: Actor | null, note?: string) {
  await setOrder(tx, o.id, { status: 'completed', deadlineAt: null });
  await releaseListing(tx, o.listingId, 'sold');
  await log(tx, o.id, 'completed', actor, note);
  // COD: người bán đã thu tiền mặt
  if (o.paymentMethod !== 'cod') {
    await moveMoney(tx, { userId: o.sellerId, type: 'payout', amount: o.amount + o.shippingFee, note: `Tiền bán "${o.listingTitle}" (${o.code})`, orderId: o.id });
  }
}

const refund = (tx: DB, o: OrderRow) =>
  moveMoney(tx, { userId: o.buyerId, type: 'refund', amount: o.total, note: `Hoàn tiền đơn ${o.code}`, orderId: o.id });

async function cancel(tx: DB, o: OrderRow, actor: Actor | null, reason: string | null) {
  await setOrder(tx, o.id, { status: 'cancelled', cancelReason: reason, deadlineAt: null });
  await releaseListing(tx, o.listingId, 'active');
  await log(tx, o.id, 'cancelled', actor, reason);
  if (o.status !== 'pending_payment' && o.paymentMethod !== 'cod') await refund(tx, o);
}

export async function shipOrder(id: string, userId: string, p: { carrier?: string; trackingCode?: string }) {
  await change(id, { from: ['paid'], by: { userId, role: 'seller' } }, async (tx, o) => {
    const meetup = o.deliveryMethod === 'meetup';
    const [carrier, trackingCode] = meetup ? [null, null] : [p.carrier ?? null, p.trackingCode || null];
    await setOrder(tx, id, { status: 'shipping', carrier, trackingCode, deadlineAt: hoursFromNow(meetup ? H.confirmMeetup : H.confirm) });
    await log(tx, id, 'shipped', 'seller', [carrier, trackingCode].filter(Boolean).join(' · ') || null);
  });
  void notifyOrder(id, 'shipped');
}

export async function completeOrder(id: string, userId: string) {
  const o = await change(id, { from: ['paid', 'shipping'], by: { userId, role: 'buyer' } }, async (tx, o) => {
    if (o.status === 'paid' && o.deliveryMethod !== 'meetup') throw new HttpError(409, 'Người bán chưa gửi hàng');
    await finish(tx, o, 'buyer');
    return o;
  });
  void notifyOrder(id, 'completed');
  void notifySold(o.listingId, o.buyerId);
}

export async function cancelOrder(id: string, userId: string, reason?: string) {
  await change(id, { from: ['pending_payment', 'paid', 'shipping'], by: { userId, role: 'any' } }, async (tx, o, actor) => {
    if (o.status === 'shipping' && (o.paymentMethod !== 'cod' || actor !== 'seller')) {
      throw new HttpError(409, actor === 'buyer' ? 'Hàng đã được gửi. Nếu có vấn đề, hãy gửi khiếu nại' : 'Đơn đã gửi hàng, không thể huỷ');
    }
    await cancel(tx, o, actor, reason || (o.status === 'shipping' ? 'Giao hàng không thành công' : null));
  });
  void notifyOrder(id, 'cancelled', userId);
}

export async function openDispute(id: string, userId: string, p: { reason: string; detail: string; images: string[] }) {
  await change(id, { from: ['shipping'], by: { userId, role: 'buyer' } }, async (tx, o) => {
    if (o.paymentMethod === 'cod') throw new HttpError(409, 'Sang Tay không giữ tiền của đơn COD nên không thể hoàn. Hãy từ chối nhận hàng hoặc tố cáo người bán');
    await tx.insert(D).values({ orderId: id, ...p });
    await setOrder(tx, id, { status: 'disputed', deadlineAt: hoursFromNow(H.disputeReply) });
    await log(tx, id, 'disputed', 'buyer', p.detail);
  });
  void notifyOrder(id, 'disputed');
}

async function settleDispute(tx: DB, o: OrderRow, outcome: 'refunded' | 'released', actor: Actor | null, note?: string) {
  await tx.update(D).set({ status: outcome, resolvedAt: new Date() }).where(eq(D.orderId, o.id));
  if (outcome === 'released') return finish(tx, o, actor, note);
  await setOrder(tx, o.id, { status: 'cancelled', cancelReason: note ?? 'Hoàn tiền sau khiếu nại', deadlineAt: null });
  // món hàng có thể đang có vấn đề hoặc đang trên đường trả về: để người bán tự đăng lại
  await releaseListing(tx, o.listingId, 'hidden');
  await log(tx, o.id, 'refunded', actor, note);
  await refund(tx, o);
}

export async function replyDispute(id: string, userId: string, p: { accept: boolean; reply?: string }) {
  await change(id, { from: ['disputed'], by: { userId, role: 'seller' } }, async (tx, o) => {
    const [d] = await tx.select().from(D).where(eq(D.orderId, id));
    if (d?.status !== 'open') throw new HttpError(409, 'Khiếu nại đang được Sang Tay xem xét');
    if (p.accept) return settleDispute(tx, o, 'refunded', 'seller', p.reply);
    await tx.update(D).set({ sellerReply: p.reply, status: 'escalated' }).where(eq(D.orderId, id));
    await setOrder(tx, id, { deadlineAt: null });
    await log(tx, id, 'dispute_rejected', 'seller', p.reply);
  });
  void notifyOrder(id, p.accept ? 'refunded' : 'dispute_rejected');
}

/** Người mua rút khiếu nại nghĩa là đã nhận đúng hàng */
export async function withdrawDispute(id: string, userId: string) {
  await change(id, { from: ['disputed'], by: { userId, role: 'buyer' } }, (tx, o) => settleDispute(tx, o, 'released', 'buyer'));
  void notifyOrder(id, 'completed');
}

export async function resolveDispute(id: string, p: { adminId: string; refund: boolean; note?: string }) {
  await change(id, { from: ['disputed'] }, (tx, o) => {
    if (o.buyerId === p.adminId || o.sellerId === p.adminId) throw new HttpError(403, 'Không thể tự phân xử đơn hàng của mình');
    return settleDispute(tx, o, p.refund ? 'refunded' : 'released', 'admin', p.note);
  });
  void notifyOrder(id, p.refund ? 'refunded' : 'completed');
}

export type PaymentResult = 'paid' | 'already' | 'amount_mismatch' | 'refunded';

/**
 * Ghi nhận tiền về, dùng chung cho VNPay (IPN và Return URL), webhook chuyển khoản và chế độ demo.
 * payment_events có khoá duy nhất theo mã giao dịch nên mỗi giao dịch chỉ được tính một lần. Khoản tiền không khớp
 * với đơn (thiếu, thừa, chuyển hai lần, về sau khi đơn đã huỷ) được cộng vào ví người mua thay vì bị mất.
 */
export async function markOrderPaid(
  orderId: string, p: { provider: 'vnpay' | 'bank'; ref: string; amount: number; payload: Record<string, unknown> },
): Promise<PaymentResult> {
  const { result, credited, buyerId, code } = await db.transaction(async (tx) => {
    const [o] = await tx.select().from(O).where(eq(O.id, orderId)).for('update');
    if (!o) throw notFound('Đơn hàng không tồn tại');
    const base = { buyerId: o.buyerId, code: o.code };
    const [event] = await tx.insert(schema.paymentEvents).values({
      orderId, provider: p.provider, ref: p.ref, amount: p.amount, status: o.status, payload: p.payload,
    }).onConflictDoNothing().returning({ id: schema.paymentEvents.id });
    if (!event) return { ...base, result: 'already' as const, credited: 0 };
    const settles = o.status === 'pending_payment' && p.amount >= o.total;
    const extra = settles ? p.amount - o.total : p.amount;
    await moveMoney(tx, { userId: o.buyerId, type: 'refund', amount: extra, note: `Tiền chuyển ${settles ? 'thừa' : 'không khớp'} cho đơn ${o.code}`, orderId });
    if (settles) {
      await setOrder(tx, orderId, { status: 'paid', paidAt: new Date(), paymentRef: p.ref, deadlineAt: shipDeadline(o) });
      await log(tx, orderId, 'paid', 'buyer');
    }
    return { ...base, result: settles ? 'paid' as const : o.status === 'pending_payment' ? 'amount_mismatch' as const : 'refunded' as const, credited: extra };
  });
  if (result === 'paid') void notifyOrder(orderId, 'paid');
  if (credited > 0) {
    void notify([buyerId], {
      type: 'wallet', title: `${formatPrice(credited)} đã được cộng vào ví`, link: '/vi',
      body: result === 'amount_mismatch' ? `Số tiền bạn chuyển chưa đủ cho đơn ${code}. Đơn vẫn đang chờ thanh toán đủ.` : `Khoản tiền chuyển dư cho đơn ${code}.`,
    });
  }
  return result;
}

/** Xử lý các đơn quá hạn (chạy định kỳ trong server.ts) */
export async function runOrderDeadlines() {
  const due = await db.select({ id: O.id }).from(O).where(lte(O.deadlineAt, new Date()));
  let done = 0;
  for (const { id } of due) {
    const event = await db.transaction(async (tx) => {
      const [o] = await tx.select().from(O).where(eq(O.id, id)).for('update');
      if (!o?.deadlineAt || o.deadlineAt > new Date()) return null;
      switch (o.status) {
        case 'pending_payment': await cancel(tx, o, null, 'Quá hạn thanh toán'); return 'cancelled' as const;
        case 'paid': await cancel(tx, o, null, o.deliveryMethod === 'meetup' ? 'Quá hạn hẹn gặp' : 'Người bán không gửi hàng đúng hạn'); return 'cancelled' as const;
        case 'shipping': await finish(tx, o, null, 'Tự hoàn tất vì hết hạn xác nhận'); return 'completed' as const;
        case 'disputed': await settleDispute(tx, o, 'refunded', null, 'Người bán không trả lời khiếu nại đúng hạn'); return 'refunded' as const;
        default: return null;
      }
    });
    if (!event) continue;
    done++;
    void notifyOrder(id, event);
  }
  return done;
}

export async function createdOrder(tx: DB, o: Pick<OrderRow, 'id' | 'status' | 'deliveryMethod' | 'paymentMethod'>) {
  await log(tx, o.id, 'created', 'buyer');
  if (o.paymentMethod === 'wallet') await log(tx, o.id, 'paid', 'buyer');
  await setOrder(tx, o.id, { deadlineAt: o.status === 'pending_payment' ? hoursFromNow(H.pay) : shipDeadline(o) });
}
