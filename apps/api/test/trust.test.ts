import type { AdminQueue, PendingReview } from '@sangtay/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { seed } from '../src/seed/seed';

const app = createApp();
const { listings: L, users: U } = schema;
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let ids: string[] = [];

const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const get = (who: string, path: string) => request(app).get(`/api${path}`).set(as(who));
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const setStatus = (who: string, id: string, body: object) => request(app).patch(`/api/listings/${id}/status`).set(as(who)).send(body);
const queue = async () => (await get('anh', '/admin/queue')).body as AdminQueue;
const balance = async (who: string) => (await get(who, '/wallet')).body.balance as number;
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM', shippingProvince: 'TP.HCM' };
const login = (identifier: string) => request(app).post('/api/auth/login').send({ identifier, password: 'sangtay123' });

beforeAll(async () => {
  const s = await seed({ quiet: true });
  ids = s.listingIds;
  userIds = s.userIds;
  for (const [k, phone] of [['anh', '0909000001'], ['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) tokens[k] = (await login(phone)).body.token;
  await db.update(L).set({ sellerId: userIds.hung!, allowShipping: true }).where(eq(L.status, 'active'));
  await db.update(U).set({ role: 'admin' }).where(eq(U.id, userIds.anh!));
});

describe('Chặn', () => {
  it('hai bên không nhắn tin hay đặt mua được cho tới khi bỏ chặn', async () => {
    const conv = (await post('lan', '/conversations', { listingId: ids[10] })).body.id;
    expect((await post('hung', `/users/${userIds.lan}/block`)).status).toBe(200);
    for (const who of ['lan', 'hung']) expect((await post(who, `/conversations/${conv}/messages`, { body: 'alo' })).status).toBe(403);
    expect((await post('lan', '/orders', { listingId: ids[11], paymentMethod: 'cod', ...address })).status).toBe(403);
    expect((await get('hung', `/conversations/${conv}`)).body.blockedByMe).toBe(true);
    expect((await get('lan', `/conversations/${conv}`)).body.blockedByMe).toBe(false);
    await request(app).delete(`/api/users/${userIds.lan}/block`).set(as('hung'));
    expect((await post('lan', `/conversations/${conv}/messages`, { body: 'alo' })).status).toBe(201);
  });
});

describe('Số điện thoại', () => {
  it('chỉ hiện khi chủ số cho phép và người xem đã đăng nhập', async () => {
    const path = `/users/${userIds.hung}/phone`;
    await db.update(U).set({ showPhone: false }).where(eq(U.id, userIds.hung!));
    expect((await get('lan', path)).status).toBe(403);
    await request(app).patch('/api/auth/me').set(as('hung')).send({ showPhone: true });
    expect((await request(app).get(`/api${path}`)).status).toBe(401);
    expect((await get('lan', path)).body.phone).toBe('0912000002');
  });
});

describe('Đánh giá hai chiều', () => {
  it('bán trực tiếp: người mua được chọn và người bán đánh giá nhau, mỗi bên một lần', async () => {
    const id = ids[13]!;
    await post('lan', '/conversations', { listingId: id });
    await setStatus('hung', id, { status: 'sold', buyerId: userIds.lan });
    const pending = (await get('lan', '/me/reviews/pending')).body as PendingReview[];
    expect(pending).toContainEqual(expect.objectContaining({ kind: 'listing', id, person: expect.objectContaining({ id: userIds.hung }) }));
    expect((await post('khoa', `/listings/${id}/review`, { rating: 1 })).status).toBe(403);
    expect((await post('lan', `/listings/${id}/review`, { rating: 5 })).status).toBe(201);
    expect((await post('hung', `/listings/${id}/review`, { rating: 4 })).status).toBe(201);
    expect((await post('lan', `/listings/${id}/review`, { rating: 5 })).status).toBe(409);
    expect(((await get('lan', '/me/reviews/pending')).body as PendingReview[]).some((p) => p.id === id)).toBe(false);
  });
});

describe('Quản trị', () => {
  it('người dùng thường không vào được', async () => {
    expect((await get('lan', '/admin/queue')).status).toBe(403);
    expect((await post('lan', `/admin/verifications/${userIds.lan}`, { approve: true })).status).toBe(403);
  });

  it('gỡ tin vi phạm: người bán không tự mở lại được', async () => {
    const id = ids[18]!;
    await post('lan', `/listings/${id}/report`, { reason: 'scam' });
    await post('khoa', `/listings/${id}/report`, { reason: 'scam' });
    const r = (await queue()).reports.find((x) => x.listing?.id === id)!;
    expect((await post('anh', `/admin/reports/${r.id}`, { action: 'remove' })).status).toBe(200);
    expect((await queue()).reports.some((x) => x.listing?.id === id)).toBe(false);
    expect((await get('khoa', `/listings/${id}`)).status).toBe(404);
    expect((await setStatus('hung', id, { status: 'active' })).status).toBe(403);
  });

  it('từ chối rút tiền thì trả lại ví đúng một lần', async () => {
    await db.update(U).set({ walletBalance: 500_000 }).where(eq(U.id, userIds.khoa!));
    const r = await post('khoa', '/wallet/withdrawals', { amount: 200_000, bankName: 'Vietcombank', accountNo: '0123456789', accountName: 'DANG KHOA' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(await balance('khoa')).toBe(300_000);
    const w = (await queue()).withdrawals[0]!;
    expect((await post('anh', `/admin/withdrawals/${w.id}`, { approve: false })).status).toBe(200);
    expect((await post('anh', `/admin/withdrawals/${w.id}`, { approve: false })).status).toBe(409);
    expect(await balance('khoa')).toBe(500_000);
  });

  it('duyệt xác thực', async () => {
    await db.update(U).set({ verified: false, avatarUrl: '/a.jpg', province: 'TP.HCM' }).where(eq(U.id, userIds.lan!));
    expect((await post('lan', '/me/verification')).status).toBe(200);
    expect((await post('anh', `/admin/verifications/${userIds.lan}`, { approve: true })).status).toBe(200);
    expect((await get('lan', '/auth/me')).body.verified).toBe(true);
  });

  it('khoá tài khoản: phiên đang mở cũng mất quyền, tin bị gỡ', async () => {
    await post('lan', `/users/${userIds.hung}/report`, { reason: 'scam' });
    const r = (await queue()).reports.find((x) => x.reported.id === userIds.hung && !x.listing)!;
    expect((await post('anh', `/admin/reports/${r.id}`, { action: 'ban' })).status).toBe(200);
    expect((await get('hung', '/wallet')).status).toBe(401);
    expect((await login('0912000002')).status).toBe(403);
    expect((await get('lan', `/listings/${ids[19]}`)).status).toBe(404);
  });
});
