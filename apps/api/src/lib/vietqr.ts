import type { BankTransferInfo } from '@sangtay/shared';
import { env } from '../env';

/**
 * VietQR (chuẩn NAPAS): ảnh mã QR tạo miễn phí qua img.vietqr.io, mọi app ngân hàng VN quét được,
 * tự điền số tài khoản, số tiền và nội dung chuyển khoản.
 */
export function bankTransferInfo(o: { code: string; total: number }): BankTransferInfo {
  const { bankId, accountNo, accountName, template } = env.vietqr;
  const qs = new URLSearchParams({ amount: String(o.total), addInfo: o.code, accountName });
  return {
    bankId, accountNo, accountName, amount: o.total, content: o.code,
    qrUrl: `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-${template}.png?${qs}`,
  };
}

/** Tìm mã đơn (ST + 8 chữ số) trong nội dung chuyển khoản — ngân hàng có thể chèn thêm chữ/viết liền */
export const findOrderCode = (content: string) => /ST\d{8}/i.exec(content.replace(/\s+/g, ''))?.[0]?.toUpperCase() ?? null;
