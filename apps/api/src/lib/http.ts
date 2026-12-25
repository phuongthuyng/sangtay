import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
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

const UPLOAD_ERRORS: Partial<Record<string, HttpError>> = {
  LIMIT_FILE_SIZE: new HttpError(413, 'Mỗi ảnh tối đa 10 MB'),
  LIMIT_FILE_COUNT: badRequest('Tối đa 12 ảnh mỗi lần'),
  LIMIT_UNEXPECTED_FILE: badRequest('Tối đa 12 ảnh mỗi lần'),
};

/** Lỗi do dữ liệu gửi lên mà multer và body-parser ném ra */
function fromMiddleware(err: unknown): HttpError | null {
  if (err instanceof MulterError) return UPLOAD_ERRORS[err.code] ?? badRequest('Không đọc được tệp tải lên');
  const type = (err as { type?: string } | null)?.type;
  if (type === 'entity.parse.failed') return badRequest('Dữ liệu gửi lên không đúng định dạng');
  if (type === 'entity.too.large') return new HttpError(413, 'Dữ liệu gửi lên quá lớn');
  return null;
}

export function errorHandler(raw: unknown, _req: Request, res: Response, _next: NextFunction) {
  const err = fromMiddleware(raw) ?? raw;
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
