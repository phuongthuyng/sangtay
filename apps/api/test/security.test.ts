import { and, eq } from 'drizzle-orm';
import express from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { jwtSecret } from '../src/env';
import { setGoogleVerifier } from '../src/lib/google';
import { errorHandler } from '../src/lib/http';
import { limitWrites, RateLimiter } from '../src/lib/rateLimit';
import { partnerIn } from '../src/realtime';
import { seed } from '../src/seed/seed';

const app = createApp();
const { listings: L, orders: O } = schema;
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let ids: string[] = [];

const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM', shippingProvince: 'TP.HCM' };

beforeAll(async () => {
  const s = await seed({ quiet: true });
  ids = s.listingIds;
  userIds = s.userIds;
  for (const [k, phone] of [['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) {
    tokens[k] = (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token;
  }
  await db.update(L).set({ sellerId: userIds.hung!, allowShipping: true }).where(eq(L.status, 'active'));
});

describe('Cấu hình', () => {
  it('production không khởi động bằng khoá JWT mặc định', () => {
    expect(() => jwtSecret({ NODE_ENV: 'production' })).toThrow('JWT_SECRET');
    expect(jwtSecret({ NODE_ENV: 'production', JWT_SECRET: 'x' })).toBe('x');
  });
});

describe('Phân quyền', () => {
  it('đăng nhập Google không tự có dấu người bán xác thực', async () => {
    setGoogleVerifier(async () => ({ sub: 'g-new', email: 'moi@gmail.com', emailVerified: true, name: 'Người Mới', picture: null }));
    const r = await request(app).post('/api/auth/google').send({ idToken: 'valid-google-id-token-new' });
    expect(r.body.user).toMatchObject({ googleLinked: true, verified: false });
  });

  it('người dùng thường không vào được trang quản trị', async () => {
    expect((await request(app).get('/api/admin/queue')).status).toBe(401);
    expect((await request(app).get('/api/admin/queue').set(as('lan'))).status).toBe(403);
    for (const kind of ['reports', 'disputes', 'withdrawals', 'verifications']) {
      expect((await post('lan', `/admin/${kind}/${userIds.lan}`, { action: 'ban', approve: true, refund: true })).status).toBe(403);
    }
  });

  it('người ngoài không đọc được đơn hàng và cuộc trò chuyện', async () => {
    const order = (await post('lan', '/orders', { listingId: ids[12], paymentMethod: 'cod', ...address })).body.id;
    expect((await request(app).get(`/api/orders/${order}`).set(as('khoa'))).status).toBe(404);
    expect((await post('khoa', `/orders/${order}/cancel`)).status).toBe(404);
    const conv = (await post('lan', '/conversations', { listingId: ids[10] })).body.id;
    expect((await request(app).get(`/api/conversations/${conv}/messages`).set(as('khoa'))).status).toBe(403);
    expect(await partnerIn(conv, userIds.lan!)).toBe(userIds.hung);
    expect(await partnerIn(conv, userIds.khoa!)).toBeNull();
    expect(await partnerIn('abc', userIds.lan!)).toBeNull();
  });
});

describe('Đặt mua cùng lúc với đổi trạng thái tin', () => {
  it('tin đang giữ cho đơn không bị mở bán lại', async () => {
    const id = ids[14]!;
    const [order] = await Promise.all([
      post('lan', '/orders', { listingId: id, paymentMethod: 'cod', deliveryMethod: 'meetup', ...address }),
      ...Array.from({ length: 5 }, () => request(app).patch(`/api/listings/${id}/status`).set(as('hung')).send({ status: 'active' })),
    ]);
    expect(order!.status).toBe(201);
    expect((await db.select().from(L).where(eq(L.id, id)))[0]!.status).toBe('reserved');
    expect((await post('khoa', '/orders', { listingId: id, paymentMethod: 'cod', deliveryMethod: 'meetup', ...address })).status).toBe(409);
    expect(await db.select().from(O).where(and(eq(O.listingId, id), eq(O.status, 'paid')))).toHaveLength(1);
  });
});

describe('Chống lạm dụng', () => {
  it('giới hạn lệnh ghi nhưng không giới hạn lệnh đọc', async () => {
    const small = express().use(limitWrites(new RateLimiter(2, 60_000, 'Bạn thao tác quá nhanh.')));
    small.all('/x', (_req, res) => { res.json({}); });
    small.use(errorHandler);
    for (let i = 0; i < 4; i++) expect((await request(small).get('/x')).status).toBe(200);
    expect([await request(small).post('/x'), await request(small).post('/x'), await request(small).post('/x')].map((r) => r.status)).toEqual([200, 200, 429]);
  });

  it('webhook ngân hàng từ chối khoá sai, kể cả khi có ký tự ngoài ASCII', async () => {
    for (const key of ['sai', 'é'.repeat('test-webhook-key'.length)]) {
      expect((await request(app).post('/api/payments/bank-webhook').set('authorization', `Apikey ${key}`).send({})).status).toBe(401);
    }
  });
});
