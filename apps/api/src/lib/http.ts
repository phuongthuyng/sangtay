import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string>) {
    super(message);
  }
}
export const notFound = (what = 'Không tìm thấy') => new HttpError(404, what);
export const forbidden = (msg = 'Bạn không có quyền thực hiện thao tác này') => new HttpError(403, msg);
export const badRequest = (msg: string, details?: Record<string, string>) => new HttpError(400, msg, details);

/** Parse + báo lỗi theo từng trường (tiếng Việt) */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  throw zodToHttp(r.error);
}

function zodToHttp(err: ZodError) {
  const details: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || '_';
    if (!details[key]) details[key] = issue.message;
  }
  return new HttpError(400, Object.values(details)[0] ?? 'Dữ liệu không hợp lệ', details);
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    const h = zodToHttp(err);
    res.status(400).json({ error: h.message, details: h.details });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Có lỗi xảy ra, vui lòng thử lại sau' });
}

export const param = (req: Request, name: string) => String(req.params[name]);
