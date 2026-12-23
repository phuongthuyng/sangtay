import {
  cancelInputSchema, disputeInputSchema, disputeReplySchema, orderInputSchema, reviewInputSchema, serviceFee, shipInputSchema, SHIPPING_FEE,
} from '@sangtay/shared';
import { and, asc, eq } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { db, schema } from '../db';
import { env, features } from '../env';
import { me, requireAuth } from '../lib/auth';
import { badRequest, forbidden, HttpError, notFound, param, parse } from '../lib/http';
import { notify, notifyOrder } from '../lib/notify';
import { getAgreedPrice } from '../lib/offers';
import {
  cancelOrder, completeOrder, createdOrder, getOrder, loadOrders, markOrderPaid, openDispute, replyDispute, shipOrder, withdrawDispute,
} from '../lib/orders';
import { isOnSale } from '../lib/queries';
import { bankTransferInfo } from '../lib/vietqr';
import { buildPaymentUrl } from '../lib/vnpay';
import { applyVoucher } from '../lib/vouchers';
import { moveMoney } from '../lib/wallet';

const { conversations: C, orders: O, listings: L, listingImages: LI, reviews: R } = schema;
export const ordersRouter = Router();
ordersRouter.use(requireAuth);

/** Mã đơn: ST + 8 chữ số — ngắn để ghi vào nội dung chuyển khoản */
const newCode = () => 'ST' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10);

ordersRouter.get('/', async (req, res) => {
  const role = req.query.role === 'seller' ? 'seller' : req.query.role === 'buyer' ? 'buyer' : undefined;
  res.json(await loadOrders(me(req).id, { role }));
});

ordersRouter.get('/:id', async (req, res) => {
  res.json(await getOrder(me(req).id, param(req, 'id')));
});

/**
 * Đặt mua qua Sang Tay (thanh toán đảm bảo):
 * - VNPay / chuyển khoản VietQR: đơn "chờ thanh toán", giữ hàng 30 phút; tiền về tài khoản Sang Tay và được giữ hộ
 *   đến khi người mua bấm "Đã nhận hàng" mới chuyển vào ví người bán.
 * - Ví Sang Tay: trừ số dư ngay trong transaction đặt hàng.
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
    if (!isOnSale(l)) throw new HttpError(409, 'Sản phẩm đã được bán hoặc không còn hiển thị');
    if (!l.allowShipping) throw badRequest('Người bán chưa bật mua qua Sang Tay cho tin này — hãy chat để giao dịch trực tiếp');
    const amount = (await getAgreedPrice(tx, l, userId)) ?? l.price;
    const deliveryMethod = input.deliveryMethod ?? 'shipping';
    const shippingFee = deliveryMethod === 'meetup' ? 0 : SHIPPING_FEE;
    const fee = serviceFee(amount, input.paymentMethod);
    const prepaid = input.paymentMethod === 'wallet';
    const discount = input.voucherCode ? await applyVoucher(tx, { code: input.voucherCode, userId, amount, shippingFee }) : 0;
    const [image] = await tx.select({ url: LI.url }).from(LI).where(eq(LI.listingId, l.id)).orderBy(asc(LI.position)).limit(1);
    const [o] = await tx.insert(O).values({
      code: newCode(), listingId: l.id, buyerId: userId, sellerId: l.sellerId,
      status: prepaid || input.paymentMethod === 'cod' ? 'paid' : 'pending_payment', paidAt: prepaid ? new Date() : null, paymentMethod: input.paymentMethod,
      amount, shippingFee, serviceFee: fee, discount, voucherCode: discount ? input.voucherCode : null, deliveryMethod,
      total: amount + shippingFee + fee - discount,
      shippingName: input.shippingName, shippingPhone: input.shippingPhone, shippingAddress: input.shippingAddress,
      note: input.note ?? null, listingTitle: l.title, listingImage: image?.url ?? null,
    }).returning();
    await createdOrder(tx, o!);
    if (prepaid) await moveMoney(tx, { userId, type: 'purchase', amount: -o!.total, note: `Mua "${l.title}" (${o!.code})`, orderId: o!.id });
    await tx.update(L).set({ status: 'reserved', updatedAt: new Date() }).where(eq(L.id, l.id));
    return o!;
  });
  void notifyOrder(created.id, 'new');
  res.status(201).json(await getOrder(userId, created.id));
});

async function pendingOrder(req: Request) {
  const o = await getOrder(me(req).id, param(req, 'id'));
  if (o.role !== 'buyer') throw forbidden();
  if (o.status !== 'pending_payment') throw new HttpError(409, 'Không thể thực hiện ở trạng thái hiện tại của đơn');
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
  const o = await pendingOrder(req);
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
  const o = await pendingOrder(req);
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
  const o = await pendingOrder(req);
  await markOrderPaid(o.id, { provider: o.paymentMethod === 'bank' ? 'bank' : 'vnpay', ref: `DEMO-${o.id}`, amount: o.total, payload: { demo: true } });
  res.json(await getOrder(me(req).id, o.id));
});

ordersRouter.post('/:id/ship', async (req, res) => {
  await shipOrder(param(req, 'id'), me(req).id, parse(shipInputSchema, req.body ?? {}));
  res.json(await getOrder(me(req).id, param(req, 'id')));
});

/** Người mua xác nhận đã nhận hàng → giải ngân tiền hàng + phí ship vào ví người bán (trừ COD) */
ordersRouter.post('/:id/complete', async (req, res) => {
  await completeOrder(param(req, 'id'), me(req).id);
  res.json(await getOrder(me(req).id, param(req, 'id')));
});

ordersRouter.post('/:id/cancel', async (req, res) => {
  await cancelOrder(param(req, 'id'), me(req).id, parse(cancelInputSchema, req.body ?? {}).reason);
  res.json(await getOrder(me(req).id, param(req, 'id')));
});

/** Mở cuộc trò chuyện giữa hai bên của đơn, kể cả khi tin không còn hiển thị */
ordersRouter.post('/:id/chat', async (req, res) => {
  const o = await getOrder(me(req).id, param(req, 'id'));
  const [buyerId, sellerId] = o.role === 'buyer' ? [me(req).id, o.counterpart.id] : [o.counterpart.id, me(req).id];
  await db.insert(C).values({ listingId: o.listing.id, buyerId, sellerId }).onConflictDoNothing();
  const [c] = await db.select({ id: C.id }).from(C).where(and(eq(C.listingId, o.listing.id), eq(C.buyerId, buyerId)));
  res.json({ id: c!.id });
});

ordersRouter.post('/:id/dispute', async (req, res) => {
  await openDispute(param(req, 'id'), me(req).id, parse(disputeInputSchema, req.body));
  res.status(201).json(await getOrder(me(req).id, param(req, 'id')));
});

ordersRouter.post('/:id/dispute/reply', async (req, res) => {
  await replyDispute(param(req, 'id'), me(req).id, parse(disputeReplySchema, req.body));
  res.json(await getOrder(me(req).id, param(req, 'id')));
});

ordersRouter.post('/:id/dispute/withdraw', async (req, res) => {
  await withdrawDispute(param(req, 'id'), me(req).id);
  res.json(await getOrder(me(req).id, param(req, 'id')));
});

ordersRouter.post('/:id/review', async (req, res) => {
  const userId = me(req).id;
  const o = await getOrder(userId, param(req, 'id'));
  if (o.role !== 'buyer') throw forbidden();
  if (o.status !== 'completed') throw new HttpError(409, 'Chỉ đánh giá được khi đơn đã hoàn tất');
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
