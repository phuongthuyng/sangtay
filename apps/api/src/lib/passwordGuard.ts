import { RateLimiter } from './rateLimit';

const MINUTES = 60_000;
const WRONG = 'Bạn đã nhập sai mật khẩu quá nhiều lần.';

const perAccountAndIp = new RateLimiter(5, 15 * MINUTES, WRONG);
/** Cao hơn để người khác khó cố ý khoá tài khoản của ai đó, nhưng vẫn chặn được dò mật khẩu từ nhiều IP */
const perAccount = new RateLimiter(30, 15 * MINUTES, WRONG);
/** Chặn thử một mật khẩu phổ biến trên nhiều tài khoản */
const perIp = new RateLimiter(50, 15 * MINUTES, WRONG);

/** Bọc mỗi lần kiểm tra mật khẩu: đúng thì xoá bộ đếm, sai thì cho biết còn mấy lần */
export async function guardPassword(account: string, ip: string, check: () => Promise<boolean>): Promise<{ ok: boolean; hint: string }> {
  const pair = `${account}|${ip}`;
  const left = perAccountAndIp.take(pair);
  perAccount.take(account);
  perIp.take(ip);
  if (await check()) {
    perAccountAndIp.clear(pair);
    perAccount.clear(account);
    perIp.refund(ip);
    return { ok: true, hint: '' };
  }
  return { ok: false, hint: left > 2 ? '' : left > 0 ? `. Còn ${left} lần thử` : '. Bạn đã hết lượt thử, vui lòng đợi 15 phút' };
}
