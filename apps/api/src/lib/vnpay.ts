import crypto from 'node:crypto';
import { env } from '../env';

/**
 * VNPay Payment Gateway v2.1.0 (sandbox: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html)
 * 1. Server tạo URL thanh toán có chữ ký HMAC-SHA512 → chuyển người mua sang trang VNPay.
 * 2. VNPay gọi IPN (server-to-server) và redirect người mua về Return URL, cả hai đều kèm chữ ký để kiểm tra.
 */
export type VnpParams = Record<string, string>;

/** Mã hoá giống thư viện mẫu của VNPay: encodeURIComponent, khoảng trắng thành "+" */
const enc = (s: string) => encodeURIComponent(s).replace(/%20/g, '+');

export function vnpSignData(params: VnpParams) {
  return Object.keys(params).sort().map((k) => `${enc(k)}=${enc(params[k]!)}`).join('&');
}

export const vnpHash = (data: string, secret = env.vnpay.hashSecret) =>
  crypto.createHmac('sha512', secret).update(Buffer.from(data, 'utf-8')).digest('hex');

/** yyyyMMddHHmmss theo giờ Việt Nam (GMT+7) */
export function vnpDate(d = new Date()) {
  const t = new Date(d.getTime() + 7 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}${p(t.getUTCHours())}${p(t.getUTCMinutes())}${p(t.getUTCSeconds())}`;
}

export function buildPaymentUrl(o: { txnRef: string; amount: number; orderInfo: string; returnUrl: string; ipAddr: string; bankCode?: string }) {
  const now = new Date();
  const params: VnpParams = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: env.vnpay.tmnCode,
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: o.txnRef,
    vnp_OrderInfo: o.orderInfo,
    vnp_OrderType: 'other',
    vnp_Amount: String(Math.round(o.amount) * 100),
    vnp_ReturnUrl: o.returnUrl,
    vnp_IpAddr: o.ipAddr,
    vnp_CreateDate: vnpDate(now),
    vnp_ExpireDate: vnpDate(new Date(now.getTime() + 15 * 60_000)),
  };
  if (o.bankCode) params.vnp_BankCode = o.bankCode;
  const data = vnpSignData(params);
  return `${env.vnpay.payUrl}?${data}&vnp_SecureHash=${vnpHash(data)}`;
}

/** Kiểm tra chữ ký trên query của IPN/Return URL */
export function verifyVnpReturn(query: Record<string, unknown>) {
  const params: VnpParams = {};
  for (const [k, v] of Object.entries(query)) {
    if (k.startsWith('vnp_') && k !== 'vnp_SecureHash' && k !== 'vnp_SecureHashType' && v != null) params[k] = String(v);
  }
  const given = String(query.vnp_SecureHash ?? '').toLowerCase();
  const expected = vnpHash(vnpSignData(params));
  const valid = given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  return {
    valid,
    txnRef: params.vnp_TxnRef ?? '',
    amount: Number(params.vnp_Amount ?? 0) / 100,
    success: params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00',
    transactionNo: params.vnp_TransactionNo ?? null,
    responseCode: params.vnp_ResponseCode ?? '',
    params,
  };
}

/** TxnRef = <mã đơn>-<hậu tố> để mỗi lần thử thanh toán lại có mã giao dịch riêng */
export const orderCodeFromTxnRef = (ref: string) => ref.split('-')[0] ?? '';

export const VNP_MESSAGES: Record<string, string> = {
  '07': 'Giao dịch bị nghi ngờ gian lận',
  '09': 'Thẻ/Tài khoản chưa đăng ký Internet Banking',
  '10': 'Xác thực thông tin thẻ không đúng quá 3 lần',
  '11': 'Hết hạn chờ thanh toán',
  '12': 'Thẻ/Tài khoản bị khoá',
  '13': 'Sai mật khẩu xác thực (OTP)',
  '24': 'Bạn đã huỷ giao dịch',
  '51': 'Tài khoản không đủ số dư',
  '65': 'Tài khoản vượt hạn mức giao dịch trong ngày',
  '75': 'Ngân hàng đang bảo trì',
  '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định',
};
