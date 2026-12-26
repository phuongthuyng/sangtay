import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './http';

interface Window { count: number; resetAt: number }

/**
 * Đếm số lần thử trong một khoảng thời gian cố định. Lưu trong bộ nhớ vì API chạy một tiến trình;
 * chạy nhiều máy thì cần chuyển sang kho dùng chung như Redis.
 */
export class RateLimiter {
  private windows = new Map<string, Window>();

  constructor(private max: number, private windowMs: number, private message: string) {}

  /** Tính một lần thử rồi trả về số lần còn lại. Tính trước khi kiểm tra mật khẩu để gửi song song cũng không vượt được */
  take(key: string): number {
    const now = Date.now();
    if (this.windows.size > 10_000) this.sweep(now);
    let w = this.windows.get(key);
    if (!w || w.resetAt <= now) this.windows.set(key, (w = { count: 0, resetAt: now + this.windowMs }));
    if (w.count >= this.max) {
      const minutes = Math.ceil((w.resetAt - now) / 60_000);
      throw new HttpError(429, `${this.message} Vui lòng thử lại sau ${minutes} phút.`);
    }
    w.count += 1;
    return this.max - w.count;
  }

  /** Lần thử hợp lệ thì không tính */
  refund(key: string) {
    const w = this.windows.get(key);
    if (w) w.count = Math.max(0, w.count - 1);
  }

  clear(key: string) {
    this.windows.delete(key);
  }

  private sweep(now: number) {
    for (const [k, w] of this.windows) if (w.resetAt <= now) this.windows.delete(k);
  }
}

/** Trên Render, req.ip là địa chỉ của Cloudflare đứng trước nên phải đọc header do Cloudflare đặt */
export const clientIp = (req: Request) => (process.env.RENDER && req.get('cf-connecting-ip')) || req.ip || 'unknown';

/** Chặn gửi dồn dập (tin nhắn, bình luận, tin đăng…). Bỏ qua lệnh đọc và webhook ngân hàng vì chúng có khoá riêng */
export const limitWrites = (limiter: RateLimiter) => (req: Request, _res: Response, next: NextFunction) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.path !== '/payments/bank-webhook') limiter.take(clientIp(req));
  next();
};
