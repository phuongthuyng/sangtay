import crypto from 'node:crypto';
import {
  changePasswordSchema, deleteAccountSchema, forgotPasswordSchema, googleLoginSchema, loginSchema, profileUpdateSchema, pushTokenSchema,
  registerSchema, resetPasswordSchema, type Me,
} from '@sangtay/shared';
import { and, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { db, schema, type DB } from '../db';
import { env } from '../env';
import { BANNED_MESSAGE, hashPassword, me, requireAuth, signToken, verifyPassword } from '../lib/auth';
import { deleteAccount } from '../lib/deleteAccount';
import { verifyGoogleIdToken } from '../lib/google';
import { badRequest, HttpError, notFound, parse } from '../lib/http';
import { mailTemplates, sendMail } from '../lib/mail';
import { guardPassword } from '../lib/passwordGuard';
import { removePushToken, savePushToken } from '../lib/push';
import { iso } from '../lib/queries';
import { clientIp, RateLimiter } from '../lib/rateLimit';
import { disconnectUser } from '../realtime';

const { users: U, passwordResets: PR, pushTokens: PT } = schema;
export const authRouter = Router();

type UserRow = typeof U.$inferSelect;
export const toMe = (u: UserRow): Me => ({
  id: u.id, name: u.name, phone: u.phone, email: u.email, avatarUrl: u.avatarUrl, province: u.province,
  district: u.district, bio: u.bio, verified: u.verified, isShop: u.isShop, walletBalance: u.walletBalance, joinedAt: iso(u.createdAt),
  role: u.role, showPhone: u.showPhone, verificationPending: Boolean(u.verificationRequestedAt) && !u.verified,
  hasPassword: Boolean(u.passwordHash), googleLinked: Boolean(u.googleId), isDemo: u.isDemo,
});

const session = (u: UserRow) => ({ token: signToken({ id: u.id, name: u.name }, u.tokenVersion), user: toMe(u) });
const normalizePhone = (p: string) => p.replace(/^\+84/, '0').replace(/\s/g, '');
const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

const registerLimit = new RateLimiter(20, 60 * 60_000, 'Có quá nhiều tài khoản được tạo từ mạng này.');
const forgotPerEmail = new RateLimiter(3, 15 * 60_000, 'Bạn đã yêu cầu quá nhiều lần.');
const forgotPerIp = new RateLimiter(20, 15 * 60_000, 'Bạn đã yêu cầu quá nhiều lần.');

const assertNotDemo = (u: UserRow) => {
  if (u.isDemo) throw new HttpError(403, 'Tài khoản dùng thử được dùng chung nên không đổi thông tin đăng nhập hay xoá được');
};

/** Đặt mật khẩu mới và đăng xuất mọi thiết bị khác */
async function setPassword(tx: DB, userId: string, password: string) {
  await tx.delete(PT).where(eq(PT.userId, userId));
  const [u] = await tx.update(U).set({ passwordHash: await hashPassword(password), tokenVersion: sql`${U.tokenVersion} + 1` }).where(eq(U.id, userId)).returning();
  return u!;
}

async function checkPassword(req: Request, u: UserRow, password: string) {
  const { ok, hint } = await guardPassword(u.id, clientIp(req), () => verifyPassword(password, u.passwordHash!));
  return ok ? null : `Mật khẩu hiện tại không đúng${hint}`;
}

authRouter.post('/register', async (req, res) => {
  const input = parse(registerSchema, req.body);
  const phone = normalizePhone(input.phone);
  registerLimit.take(clientIp(req));
  const conds = [eq(U.phone, phone)];
  if (input.email) conds.push(eq(U.email, input.email.toLowerCase()));
  const [exists] = await db.select({ phone: U.phone }).from(U).where(or(...conds)).limit(1);
  if (exists) {
    throw new HttpError(409, exists.phone === phone ? 'Số điện thoại đã được đăng ký' : 'Email đã được sử dụng');
  }
  const [u] = await db.insert(U).values({
    name: input.name, phone, email: input.email?.toLowerCase() ?? null, passwordHash: await hashPassword(input.password),
  }).returning();
  res.status(201).json(session(u!));
});

authRouter.post('/login', async (req, res) => {
  const { identifier, password } = parse(loginSchema, req.body);
  const id = identifier.includes('@') ? identifier.toLowerCase() : normalizePhone(identifier);
  const [u] = await db.select().from(U).where(or(eq(U.phone, id), eq(U.email, id))).limit(1);
  if (u && !u.passwordHash) throw new HttpError(401, 'Tài khoản này đăng nhập bằng Google — hãy bấm "Tiếp tục với Google"');
  const { ok, hint } = await guardPassword(u?.id ?? id, clientIp(req), async () => Boolean(u) && verifyPassword(password, u!.passwordHash!));
  if (!u || !ok) throw new HttpError(401, `Số điện thoại/email hoặc mật khẩu không đúng${hint}`);
  if (u.bannedAt) throw new HttpError(403, BANNED_MESSAGE);
  res.json(session(u));
});

/**
 * Đăng nhập bằng Google: client gửi ID token, server xác thực chữ ký với Google.
 * Tài khoản đã có cùng email (đã xác minh) → liên kết; chưa có → tạo mới (chưa có SĐT, bổ sung sau).
 */
authRouter.post('/google', async (req, res) => {
  const { idToken } = parse(googleLoginSchema, req.body);
  const g = await verifyGoogleIdToken(idToken);
  if (!g) throw new HttpError(401, 'Không xác thực được tài khoản Google');
  if (!g.emailVerified) throw new HttpError(401, 'Email Google chưa được xác minh');
  let [u] = await db.select().from(U).where(or(eq(U.googleId, g.sub), eq(U.email, g.email))).limit(1);
  if (u && !u.googleId) {
    [u] = await db.update(U).set({ googleId: g.sub, avatarUrl: u.avatarUrl ?? g.picture, verified: true }).where(eq(U.id, u.id)).returning();
  }
  if (!u) {
    [u] = await db.insert(U).values({ name: g.name, email: g.email, googleId: g.sub, avatarUrl: g.picture, verified: true }).returning();
  }
  if (u!.bannedAt) throw new HttpError(403, BANNED_MESSAGE);
  res.status(200).json(session(u!));
});

/** Luôn trả 200 để không tiết lộ email nào đã đăng ký */
authRouter.post('/forgot-password', async (req, res) => {
  const { email } = parse(forgotPasswordSchema, req.body);
  forgotPerIp.take(clientIp(req));
  forgotPerEmail.take(email.toLowerCase());
  const [u] = await db.select().from(U).where(eq(U.email, email.toLowerCase())).limit(1);
  if (u && !u.isDemo) {
    const token = crypto.randomBytes(32).toString('base64url');
    await db.insert(PR).values({ userId: u.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) });
    const link = `${env.webUrl}/dat-lai-mat-khau?token=${token}`;
    await sendMail({ to: u.email!, ...mailTemplates.resetPassword(u.name, link) });
  }
  res.json({ ok: true, message: 'Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu trong vài phút.' });
});

authRouter.post('/reset-password', async (req, res) => {
  const { token, password } = parse(resetPasswordSchema, req.body);
  const [r] = await db.select().from(PR)
    .where(and(eq(PR.tokenHash, sha256(token)), isNull(PR.usedAt), gt(PR.expiresAt, new Date()))).limit(1);
  if (!r) throw badRequest('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
  const u = await db.transaction(async (tx) => {
    await tx.update(PR).set({ usedAt: new Date() }).where(eq(PR.userId, r.userId));
    return setPassword(tx, r.userId, password);
  });
  disconnectUser(u.id);
  res.json(session(u));
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const [u] = await db.select().from(U).where(eq(U.id, me(req).id));
  if (!u) throw notFound('Tài khoản không tồn tại');
  res.json(toMe(u));
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const input = parse(profileUpdateSchema, req.body);
  if (input.phone) {
    input.phone = normalizePhone(input.phone);
    const [taken] = await db.select({ id: U.id }).from(U).where(eq(U.phone, input.phone)).limit(1);
    if (taken && taken.id !== me(req).id) throw new HttpError(409, 'Số điện thoại đã được dùng cho tài khoản khác');
    const [current] = await db.select().from(U).where(eq(U.id, me(req).id));
    if (current && current.phone !== input.phone) assertNotDemo(current);
  }
  const [u] = await db.update(U).set(input).where(eq(U.id, me(req).id)).returning();
  res.json(toMe(u!));
});

authRouter.delete('/me', requireAuth, async (req, res) => {
  const { password } = parse(deleteAccountSchema, req.body);
  const [u] = await db.select().from(U).where(eq(U.id, me(req).id));
  if (!u) throw notFound('Tài khoản không tồn tại');
  assertNotDemo(u);
  const error = u.passwordHash ? await checkPassword(req, u, password ?? '') : null;
  if (error) throw badRequest(error, { password: error });
  await deleteAccount(u.id);
  disconnectUser(u.id);
  res.json({ ok: true });
});

/** Đổi mật khẩu, trả về phiên mới vì phiên cũ hết hiệu lực (tài khoản Google chưa có mật khẩu thì đặt mới không cần mật khẩu cũ) */
authRouter.post('/change-password', requireAuth, async (req, res) => {
  const input = parse(changePasswordSchema, req.body);
  const [u] = await db.select().from(U).where(eq(U.id, me(req).id));
  if (!u) throw notFound('Tài khoản không tồn tại');
  assertNotDemo(u);
  const error = u.passwordHash ? await checkPassword(req, u, input.currentPassword ?? '') : null;
  if (error) throw badRequest(error, { currentPassword: error });
  const updated = await db.transaction((tx) => setPassword(tx, u.id, input.newPassword));
  disconnectUser(u.id);
  res.json(session(updated));
});

/** Thiết bị mobile đăng ký / huỷ Expo push token */
authRouter.post('/push-token', requireAuth, async (req, res) => {
  const { token, platform } = parse(pushTokenSchema, req.body);
  await savePushToken(me(req).id, token, platform);
  res.json({ ok: true });
});

authRouter.delete('/push-token', requireAuth, async (req, res) => {
  const { token } = parse(pushTokenSchema.pick({ token: true }), req.body);
  await removePushToken(me(req).id, token);
  res.json({ ok: true });
});
