import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db, schema } from '../db';
import { env } from '../env';
import { forbidden, HttpError } from './http';

export interface AuthUser { id: string; name: string; role?: 'user' | 'admin' }

export const BANNED_MESSAGE = 'Tài khoản đã bị khoá do vi phạm quy chế';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: AuthUser }
  }
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const verifyPassword = (p: string, hash: string) => bcrypt.compare(p, hash);

export function signToken(user: AuthUser, version: number): string {
  return jwt.sign({ sub: user.id, name: user.name, v: version }, env.jwtSecret, { expiresIn: '30d' });
}

/** Chỉ kiểm tra chữ ký; dùng `activeUser` khi cần chắc phiên còn hiệu lực */
export function verifyToken(token: string): (AuthUser & { version: number }) | null {
  try {
    const p = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
    return p.sub ? { id: p.sub, name: String(p.name ?? ''), version: Number(p.v ?? 0) } : null;
  } catch {
    return null;
  }
}

function readToken(req: Request): string | null {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  return null;
}

/** Gắn req.user nếu có token hợp lệ (không bắt buộc đăng nhập) */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const t = readToken(req);
  if (t) {
    const u = verifyToken(t);
    if (u) req.user = { id: u.id, name: u.name };
  }
  next();
}

/** Token còn hạn 30 ngày nên mỗi lần dùng phải đối chiếu với trạng thái hiện tại: bị khoá, đã xoá, đã đổi mật khẩu */
export async function activeUser(token: string | null): Promise<AuthUser> {
  const u = token ? verifyToken(token) : null;
  if (!u) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  const [row] = await db.update(schema.users).set({ lastActiveAt: new Date() }).where(eq(schema.users.id, u.id))
    .returning({ role: schema.users.role, bannedAt: schema.users.bannedAt, version: schema.users.tokenVersion });
  if (!row) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  if (row.bannedAt) throw new HttpError(401, BANNED_MESSAGE);
  if (row.version !== u.version) throw new HttpError(401, 'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại');
  return { id: u.id, name: u.name, role: row.role };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  req.user = await activeUser(readToken(req));
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') throw forbidden();
  next();
}

export const me = (req: Request) => {
  if (!req.user) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  return req.user;
};
