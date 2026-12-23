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

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, name: user.name }, env.jwtSecret, { expiresIn: '30d' });
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const p = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
    return p.sub ? { id: p.sub, name: String(p.name ?? '') } : null;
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
    if (u) req.user = u;
  }
  next();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const t = readToken(req);
  const u = t ? verifyToken(t) : null;
  if (!u) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  // vừa cập nhật "hoạt động lần cuối" vừa đọc trạng thái mới nhất, vì token còn hạn 30 ngày sau khi bị khoá
  const [row] = await db.update(schema.users).set({ lastActiveAt: new Date() }).where(eq(schema.users.id, u.id))
    .returning({ role: schema.users.role, bannedAt: schema.users.bannedAt });
  if (!row) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  if (row.bannedAt) throw new HttpError(401, BANNED_MESSAGE);
  req.user = { ...u, role: row.role };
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
