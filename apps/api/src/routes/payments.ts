import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { db, schema } from '../db';
import { env } from '../env';
import { HttpError } from '../lib/http';
import { markOrderPaid } from '../lib/orders';
import { findOrderCode } from '../lib/vietqr';
import { orderCodeFromTxnRef, verifyVnpReturn, VNP_MESSAGES } from '../lib/vnpay';

const { orders: O } = schema;
export const paymentsRouter = Router();

async function orderByCode(code: string) {
  if (!code) return null;
  const [o] = await db.select({ id: O.id, total: O.total }).from(O).where(eq(O.code, code));
  return o ?? null;
}

/**
 * VNPay IPN (server-to-server) — nguồn sự thật để xác nhận thanh toán.
 * Phải trả JSON {RspCode, Message} đúng đặc tả để VNPay ngừng gửi lại.
 */
paymentsRouter.get('/vnpay/ipn', async (req, res) => {
  const r = verifyVnpReturn(req.query);
  if (!r.valid) return void res.json({ RspCode: '97', Message: 'Invalid signature' });
  const o = await orderByCode(orderCodeFromTxnRef(r.txnRef));
  if (!o) return void res.json({ RspCode: '01', Message: 'Order not found' });
  if (r.amount !== o.total) return void res.json({ RspCode: '04', Message: 'Invalid amount' });
  if (!r.success) return void res.json({ RspCode: '00', Message: 'Confirm Success' });
  const result = await markOrderPaid(o.id, { provider: 'vnpay', ref: r.transactionNo, amount: r.amount, payload: r.params });
  if (result === 'already') return void res.json({ RspCode: '02', Message: 'Order already confirmed' });
  res.json({ RspCode: '00', Message: 'Confirm Success' });
});

/**
 * Return URL: VNPay chuyển trình duyệt của người mua về đây. Kiểm tra chữ ký, ghi nhận thanh toán (phòng khi IPN
 * đến chậm — sandbox không gọi IPN về localhost), rồi chuyển tiếp về web hoặc mở lại app.
 */
paymentsRouter.get(['/vnpay/return/web', '/vnpay/return/app/:to'], async (req: Request, res) => {
  const r = verifyVnpReturn(req.query);
  const o = r.valid ? await orderByCode(orderCodeFromTxnRef(r.txnRef)) : null;
  let ok = false;
  if (o && r.success && r.amount === o.total) {
    await markOrderPaid(o.id, { provider: 'vnpay', ref: r.transactionNo, amount: r.amount, payload: r.params });
    // IPN có thể đã ghi nhận trước, nên đọc lại đơn thay vì dựa vào kết quả của lần gọi này
    const [now] = await db.select({ status: O.status }).from(O).where(eq(O.id, o.id));
    ok = Boolean(now && now.status !== 'pending_payment' && now.status !== 'cancelled');
  }
  const status = ok ? 'success' : 'failed';
  const message = ok ? '' : !r.valid ? 'Chữ ký không hợp lệ' : (VNP_MESSAGES[r.responseCode] ?? 'Thanh toán chưa thành công');
  const qs = new URLSearchParams({ payment: status, ...(message ? { message } : {}), ...(o ? { orderId: o.id } : {}) });
  const to = req.params.to ? Buffer.from(String(req.params.to), 'base64url').toString() : null;
  if (to && /^(sangtay|exp|exps):\/\//.test(to)) {
    return res.redirect(`${to}${to.includes('?') ? '&' : '?'}${qs}`);
  }
  res.redirect(o ? `${env.webUrl}/don-hang/${o.id}?${qs}` : `${env.webUrl}/don-hang?${qs}`);
});

/**
 * Webhook đối soát chuyển khoản tự động (SePay — https://sepay.vn, gói miễn phí): khi tài khoản nhận tiền có giao dịch
 * mới, SePay POST nội dung + số tiền; nếu nội dung chứa mã đơn và đủ tiền → đơn chuyển "đã thanh toán".
 * Header: "Authorization: Apikey <BANK_WEBHOOK_KEY>".
 */
paymentsRouter.post('/bank-webhook', async (req, res) => {
  const auth = String(req.headers.authorization ?? '');
  const given = auth.replace(/^(Apikey|Bearer)\s+/i, '');
  const ok = env.bankWebhookKey && given.length === env.bankWebhookKey.length
    && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(env.bankWebhookKey));
  if (!ok) throw new HttpError(401, 'Unauthorized');
  const b = req.body as { id?: number | string; content?: string; description?: string; transferType?: string; transferAmount?: number; amount?: number; referenceCode?: string };
  if (b.transferType && b.transferType !== 'in') return void res.json({ success: true, ignored: 'outgoing' });
  const code = findOrderCode(`${b.content ?? ''} ${b.description ?? ''}`);
  const o = code ? await orderByCode(code) : null;
  if (!o) return void res.json({ success: true, ignored: 'no_order_code' });
  const amount = Number(b.transferAmount ?? b.amount ?? 0);
  const result = await markOrderPaid(o.id, {
    provider: 'bank', ref: String(b.referenceCode ?? b.id ?? `${code}-${Date.now()}`), amount, payload: req.body as Record<string, unknown>,
  });
  res.json({ success: true, result });
});
