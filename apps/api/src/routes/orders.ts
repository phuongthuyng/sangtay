import { orderInputSchema, reviewInputSchema, serviceFee, SHIPPING_FEE, type Order } from '@sangtay/shared';
import { and, desc, eq, lt, or, sql } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { db, schema } from '../db';
import { env, features } from '../env';
import { me, requireAuth } from '../lib/auth';
import { badRequest, forbidden, HttpError, notFound, param, parse } from '../lib/http';
import { notify, notifyOrder } from '../lib/notify';
import { getAgreedPrice } from '../lib/offers';
import { iso } from '../lib/queries';
import { bankTransferInfo } from '../lib/vietqr';
import { buildPaymentUrl } from '../lib/vnpay';
import { applyVoucher } from '../lib/vouchers';

const { orders: O, listings: L, users: U, reviews: R } = schema;
export const ordersRouter = Router();
ordersRouter.use(requireAuth);

/** Mã đơn: ST + 8 chữ số — ngắn để ghi vào nội dung chuyển khoản */
const newCode = () => 'ST' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10);

/** Đơn chờ thanh toán quá 30 phút sẽ tự huỷ và mở bán lại tin */
export const PAYMENT_TIMEOUT_MIN = 30;

async function load(userId: string, id?: string, role?: 'buyer' | 'seller'): Promise<Order[]> {
  const counterpart = sql<string>`case when ${O.buyerId} = ${userId} then ${O.sellerId} else ${O.buyerId} end`;
  const who = role === 'buyer' ? eq(O.buyerId, userId) : role === 'seller' ? eq(O.sellerId, userId) : or(eq(O.buyerId, userId), eq(O.sellerId, userId));
  const rows = await db.select({
    o: O, lTitle: L.title, lSlug: L.slug, lPrice: L.price,
    lImage: sql<string | null>`(select li.url from listing_images li where li.listing_id = ${L.id} order by li.position limit 1)`,
    reviewed: sql<boolean>`exists (select 1 from reviews r where r.order_id = ${O.id})`,
    uId: U.id, uName: U.name, uAvatar: U.avatarUrl,
  }).from(O).innerJoin(L, eq(L.id, O.listingId)).innerJoin(U, eq(U.id, counterpart))
    .where(and(who, id ? eq(O.id, id) : undefined)).orderBy(desc(O.createdAt));
  return rows.map(({ o, ...r }) => ({
    id: o.id, code: o.code, status: o.status, paymentMethod: o.paymentMethod, amount: o.amount, shippingFee: o.shippingFee,
    serviceFee: o.serviceFee, discount: o.discount, voucherCode: o.voucherCode, deliveryMethod: o.deliveryMethod, total: o.total, reviewed: r.reviewed, shippingName: o.shippingName, shippingPhone: o.shippingPhone,
    shippingAddress: o.shippingAddress, note: o.note, createdAt: iso(o.createdAt),
    paidAt: o.paidAt ? iso(o.paidAt) : null, paymentRef: o.paymentRef,
    role: o.buyerId === userId ? 'buyer' : 'seller',
    listing: { id: o.listingId, slug: r.lSlug, title: r.lTitle, image: r.lImage, price: r.lPrice },
    counterpart: { id: r.uId, name: r.uName, avatarUrl: r.uAvatar },
  }));
}

export async function getOne(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Đơn hàng không tồn tại');
  const [o] = await load(userId, id);
  if (!o) throw notFound('Đơn hàng không tồn tại');
  return o;
}

ordersRouter.get('/', async (req, res) => {
  const role = req.query.role === 'seller' ? 'seller' : req.query.role === 'buyer' ? 'buyer' : undefined;
  res.json(await load(me(req).id, undefined, role));
});

ordersRouter.get('/:id', async (req, res) => {
  res.json(await getOne(me(req).id, param(req, 'id')));
});

/**
 * Đặt mua qua Sang Tay (thanh toán đảm bảo):
 * - VNPay / chuyển khoản VietQR: đơn "chờ thanh toán", giữ hàng 30 phút; tiền về tài khoản Sang Tay và được giữ hộ
 *   đến khi người mua bấm "Đã nhận hàng" mới chuyển vào ví người bán.
 * - COD: xác nhận ngay, người mua trả tiền mặt khi nhận hàng.
 * Giá lấy theo mức hai bên đã chốt trong chat nếu có. Mã giảm giá do Sang Tay chịu nên chỉ áp dụng cho đơn trả trước
 * (với COD, người bán thu tiền mặt và sẽ bị thiếu phần giảm).
 * Khoá dòng tin đăng (SELECT … FOR UPDATE) để hai người không thể mua cùng lúc một món.
 */
ordersRouter.post('/', async (req, res) => {
  const userId = me(req).id;
  const input = parse(orderInputSchema, req.body);
  const f = features();
  if (input.paymentMethod === 'vnpay' && !f.vnpay && !f.demoPayments) throw badRequest('VNPay chưa được cấu hình');
  if (input.paymentMethod === 'bank' && !f.vietqr && !f.demoPayments) throw badRequest('Chuyển khoản chưa được cấu hình');
  if (input.voucherCode && input.paymentMethod === 'cod') throw badRequest('Mã giảm giá chỉ áp dụng khi thanh toán trước', { voucherCode: 'Không áp dụng cho COD' });
  const created = await db.transaction(async (tx) => {
    const [l] = await tx.select().from(L).where(eq(L.id, input.listingId)).for('update');
    if (!l) throw notFound('Tin đăng không tồn tại');
    if (l.sellerId === userId) throw badRequest('Bạn không thể mua tin của chính mình');
    if (l.status !== 'active') throw new HttpError(409, 'Sản phẩm đã được bán hoặc không còn hiển thị');
    if (!l.allowShipping) throw badRequest('Người bán chưa bật mua qua Sang Tay cho tin này — hãy chat để giao dịch trực tiếp');
    const amount = (await getAgreedPrice(tx, l.id, userId)) ?? l.price;
    const deliveryMethod = input.deliveryMethod ?? 'shipping';
    const shippingFee = deliveryMethod === 'meetup' ? 0 : SHIPPING_FEE;
    const fee = serviceFee(amount);
    const discount = input.voucherCode ? await applyVoucher(tx, { code: input.voucherCode, userId, amount, shippingFee }) : 0;
    const [o] = await tx.insert(O).values({
      code: newCode(), listingId: l.id, buyerId: userId, sellerId: l.sellerId,
      status: input.paymentMethod === 'cod' ? 'paid' : 'pending_payment', paymentMethod: input.paymentMethod,
      amount, shippingFee, serviceFee: fee, discount, voucherCode: discount ? input.voucherCode : null, deliveryMethod,
      total: amount + shippingFee + fee - discount,
      shippingName: input.shippingName, shippingPhone: input.shippingPhone, shippingAddress: input.shippingAddress,
      note: input.note ?? null,
    }).returning({ id: O.id });
    // giữ hàng cho người mua
    await tx.update(L).set({ status: 'sold', updatedAt: new Date() }).where(eq(L.id, l.id));
    return o!;
  });
  void notifyOrder(created.id, 'new');
  res.status(201).json(await getOne(userId, created.id));
});

async function transition(req: Request, allowed: { from: Order['status'][]; by: 'buyer' | 'seller' | 'any' }) {
  const userId = me(req).id;
  const o = await getOne(userId, param(req, 'id'));
  if (allowed.by !== 'any' && o.role !== allowed.by) throw forbidden();
  if (!allowed.from.includes(o.status)) throw new HttpError(409, 'Không thể thực hiện ở trạng thái hiện tại của đơn');
  return o;
}

const clientIp = (req: Request) =>
  (String(req.headers['x-forwarded-for'] ?? '').split(',')[0]?.trim() || req.socket.remoteAddress || '127.0.0.1').replace('::ffff:', '');

/**
 * Tạo link thanh toán VNPay. client=app: sau khi thanh toán VNPay quay về API rồi API mở lại app qua deep link
 * (returnTo, chỉ chấp nhận scheme của app hoặc Expo Go).
 */
const vnpayStartSchema = z.object({
  client: z.enum(['web', 'app']).default('web'),
  returnTo: z.string().regex(/^(sangtay|exp|exps):\/\//, 'returnTo không hợp lệ').optional(),
  bankCode: z.string().regex(/^[A-Z0-9]{2,20}$/).optional(),
});

ordersRouter.post('/:id/vnpay', async (req, res) => {
  const o = await transition(req, { from: ['pending_payment'], by: 'buyer' });
  if (o.paymentMethod !== 'vnpay') throw badRequest('Đơn này không thanh toán qua VNPay');
  if (!features().vnpay) throw new HttpError(503, 'VNPay chưa được cấu hình trên máy chủ');
  const body = parse(vnpayStartSchema, req.body ?? {});
  const suffix = body.client === 'app' ? `app/${Buffer.from(body.returnTo ?? `${env.appScheme}://`).toString('base64url')}` : 'web';
  const payUrl = buildPaymentUrl({
    txnRef: `${o.code}-${Date.now().toString().slice(-6)}`,
    amount: o.total,
    orderInfo: `Thanh toan don hang ${o.code}`,
    returnUrl: `${env.publicUrl}/api/payments/vnpay/return/${suffix}`,
    ipAddr: clientIp(req),
    bankCode: body.bankCode,
  });
  res.json({ payUrl });
});

/** Thông tin chuyển khoản + mã VietQR cho đơn "chờ thanh toán" */
ordersRouter.get('/:id/bank-transfer', async (req, res) => {
  const o = await transition(req, { from: ['pending_payment'], by: 'buyer' });
  if (o.paymentMethod !== 'bank') throw badRequest('Đơn này không thanh toán bằng chuyển khoản');
  if (!features().vietqr) throw new HttpError(503, 'Chưa cấu hình tài khoản nhận chuyển khoản');
  res.json(bankTransferInfo(o));
});

/**
 * Chỉ dùng khi DEMO_PAYMENTS bật (chưa có cổng thanh toán thật): giả lập "đã nhận tiền".
 * Khi chạy thật, đơn chuyển sang "đã thanh toán" qua VNPay IPN hoặc webhook đối soát chuyển khoản.
 */
ordersRouter.post('/:id/pay', async (req, res) => {
  if (!features().demoPayments) throw forbidden('Đơn hàng sẽ tự cập nhật khi cổng thanh toán xác nhận');
  const o = await transition(req, { from: ['pending_payment'], by: 'buyer' });
  await markOrderPaid(o.id, { provider: o.paymentMethod === 'bank' ? 'bank' : 'vnpay', ref: `DEMO-${Date.now()}`, amount: o.total, payload: { demo: true } });
  res.json(await getOne(me(req).id, o.id));
});

ordersRouter.post('/:id/ship', async (req, res) => {
  const o = await transition(req, { from: ['paid'], by: 'seller' });
  await db.update(O).set({ status: 'shipping', updatedAt: new Date() }).where(eq(O.id, o.id));
  void notifyOrder(o.id, 'shipped');
  res.json(await getOne(me(req).id, o.id));
});

/** Người mua xác nhận đã nhận hàng → giải ngân tiền hàng + phí ship vào ví người bán (trừ COD) */
ordersRouter.post('/:id/complete', async (req, res) => {
  const o = await transition(req, { from: ['paid', 'shipping'], by: 'buyer' });
  await db.transaction(async (tx) => {
    await tx.update(O).set({ status: 'completed', updatedAt: new Date() }).where(eq(O.id, o.id));
    if (o.paymentMethod !== 'cod') {
      await tx.update(U).set({ walletBalance: sql`${U.walletBalance} + ${o.amount + o.shippingFee}` }).where(eq(U.id, o.counterpart.id));
    }
  });
  void notifyOrder(o.id, 'completed');
  res.json(await getOne(me(req).id, o.id));
});

ordersRouter.post('/:id/cancel', async (req, res) => {
  const userId = me(req).id;
  const o = await transition(req, { from: ['pending_payment', 'paid'], by: 'any' });
  await cancelOrder(o.id);
  void notifyOrder(o.id, 'cancelled', userId);
  res.json(await getOne(userId, o.id));
});

ordersRouter.post('/:id/review', async (req, res) => {
  const userId = me(req).id;
  const o = await transition(req, { from: ['completed'], by: 'buyer' });
  const input = parse(reviewInputSchema, req.body);
  const [exists] = await db.select({ id: R.id }).from(R).where(eq(R.orderId, o.id));
  if (exists) throw new HttpError(409, 'Bạn đã đánh giá đơn hàng này');
  await db.insert(R).values({
    orderId: o.id, reviewerId: userId, sellerId: o.counterpart.id, rating: input.rating,
    comment: input.comment ?? null, listingTitle: o.listing.title,
  });
  void notify([o.counterpart.id], {
    type: 'review', title: `Bạn nhận được đánh giá ${input.rating} sao`, body: input.comment || `Đánh giá cho "${o.listing.title}"`, link: '/danh-gia',
  });
  res.status(201).json({ ok: true });
});

/** Huỷ đơn: mở bán lại tin; đơn đã trả trước (VNPay/chuyển khoản/ví) được hoàn tiền vào ví Sang Tay của người mua */
export async function cancelOrder(orderId: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(O).where(eq(O.id, orderId)).for('update');
    if (!row || (row.status !== 'pending_payment' && row.status !== 'paid')) return;
    await tx.update(O).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(O.id, orderId));
    await tx.update(L).set({ status: 'active', updatedAt: new Date() }).where(eq(L.id, row.listingId));
    if (row.status === 'paid' && row.paymentMethod !== 'cod') {
      await tx.update(U).set({ walletBalance: sql`${U.walletBalance} + ${row.total}` }).where(eq(U.id, row.buyerId));
    }
  });
}

/**
 * Ghi nhận đã thanh toán — dùng chung cho VNPay (IPN + Return URL), webhook chuyển khoản và chế độ demo.
 * Idempotent: gọi nhiều lần cho cùng một đơn chỉ cập nhật một lần.
 */
export async function markOrderPaid(
  orderId: string,
  p: { provider: 'vnpay' | 'bank'; ref: string | null; amount: number; payload: Record<string, unknown> },
): Promise<'paid' | 'already' | 'amount_mismatch' | 'not_pending' | 'refunded_late'> {
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(O).where(eq(O.id, orderId)).for('update');
    if (!row) return 'not_pending' as const;
    await tx.insert(schema.paymentEvents).values({
      orderId, provider: p.provider, ref: p.ref, amount: p.amount, status: row.status, payload: p.payload,
    }).onConflictDoNothing();
    if (row.status === 'paid' || row.status === 'shipping' || row.status === 'completed') return 'already' as const;
    if (row.status === 'cancelled') {
      // Tiền về sau khi đơn đã tự huỷ (quá 30 phút) → không mất tiền của khách: hoàn vào ví Sang Tay (chỉ một lần)
      if (row.paymentRef) return 'already' as const;
      await tx.update(O).set({ paymentRef: p.ref ?? 'late', updatedAt: new Date() }).where(eq(O.id, orderId));
      await tx.update(U).set({ walletBalance: sql`${U.walletBalance} + ${p.amount}` }).where(eq(U.id, row.buyerId));
      return 'refunded_late' as const;
    }
    if (row.status !== 'pending_payment') return 'not_pending' as const;
    if (p.amount < row.total) return 'amount_mismatch' as const;
    await tx.update(O).set({ status: 'paid', paidAt: new Date(), paymentRef: p.ref, updatedAt: new Date() }).where(eq(O.id, orderId));
    return 'paid' as const;
  });
  if (result === 'paid') void notifyOrder(orderId, 'paid');
  return result;
}

/** Huỷ các đơn chờ thanh toán quá hạn (chạy định kỳ trong server.ts) */
export async function expireStaleOrders() {
  const stale = await db.select({ id: O.id }).from(O)
    .where(and(eq(O.status, 'pending_payment'), lt(O.createdAt, new Date(Date.now() - PAYMENT_TIMEOUT_MIN * 60_000))));
  for (const s of stale) {
    await cancelOrder(s.id);
    void notifyOrder(s.id, 'cancelled');
  }
  return stale.length;
}
