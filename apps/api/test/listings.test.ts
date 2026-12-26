import type { ListingCard, ListingDetail, ListingInput } from '@sangtay/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { expirePromotions } from '../src/lib/listings';
import { seed } from '../src/seed/seed';

const app = createApp();
const L = schema.listings;
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let ids: string[] = [];

const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const get = (who: string, path: string) => request(app).get(`/api${path}`).set(as(who));
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const setStatus = (who: string, id: string, body: object) => request(app).patch(`/api/listings/${id}/status`).set(as(who)).send(body);
const detail = async (who: string, id: string) => (await get(who, `/listings/${id}`)).body as ListingDetail;
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 3_600_000);
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM', shippingProvince: 'TP.HCM' };

beforeAll(async () => {
  const s = await seed({ quiet: true });
  ids = s.listingIds;
  userIds = s.userIds;
  for (const [k, phone] of [['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) {
    tokens[k] = (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token;
  }
  await db.update(L).set({ sellerId: userIds.hung!, allowShipping: true, negotiable: true }).where(eq(L.status, 'active'));
});

describe('Đẩy tin', () => {
  it('lên đầu danh sách, giữ nguyên ngày đăng, 3 ngày một lần', async () => {
    const id = ids[20]!;
    await db.update(L).set({ createdAt: daysAgo(10), bumpedAt: daysAgo(10) }).where(eq(L.id, id));
    expect((await post('hung', `/listings/${id}/renew`)).status).toBe(200);
    const top = (await request(app).get('/api/listings')).body.items[0] as ListingCard;
    expect(top.id).toBe(id);
    expect(new Date(top.createdAt).getTime()).toBeLessThan(daysAgo(9).getTime());
    expect((await post('hung', `/listings/${id}/renew`)).status).toBe(409);
  });

  it('tin ưu tiên trừ tiền ví, hết hạn thì bỏ nhãn', async () => {
    const id = ids[21]!;
    const before = (await get('hung', '/wallet')).body.balance;
    expect((await post('khoa', `/listings/${id}/promote`)).status).toBe(403);
    expect((await post('hung', `/listings/${id}/promote`)).status).toBe(200);
    expect((await get('hung', '/wallet')).body.balance).toBe(before - 15_000);
    expect((await detail('khoa', id)).isPriority).toBe(true);
    await db.update(L).set({ priorityUntil: daysAgo(1) }).where(eq(L.id, id));
    await expirePromotions();
    expect((await detail('khoa', id)).isPriority).toBe(false);
  });
});

describe('Giảm giá', () => {
  const reprice = async (id: string, price: number) => {
    const l = await detail('hung', id);
    const body: ListingInput = { ...l, price, address: undefined, lat: undefined, lng: undefined };
    const r = await request(app).put(`/api/listings/${id}`).set(as('hung')).send(body);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return (await detail('khoa', id)).oldPrice;
  };

  it('hiện giá cũ khi giảm thật, không hiện khi vừa nâng giá rồi hạ', async () => {
    const id = ids[12]!;
    await db.update(L).set({ price: 1_000_000, oldPrice: null, priceSince: daysAgo(5) }).where(eq(L.id, id));
    expect(await reprice(id, 900_000)).toBe(1_000_000);
    expect(await reprice(id, 2_000_000)).toBeNull();
    expect(await reprice(id, 900_000)).toBeNull();
  });
});

describe('Giá đã chốt', () => {
  const id = () => ids[14]!;
  it('không cao hơn giá đăng mới và hết hiệu lực khi quá hạn', async () => {
    await db.update(L).set({ price: 1_000_000 }).where(eq(L.id, id()));
    const conv = (await post('lan', '/conversations', { listingId: id() })).body.id;
    const offer = (await post('lan', `/conversations/${conv}/offers`, { amount: 900_000 })).body.id;
    await post('hung', `/conversations/${conv}/offers/${offer}/respond`, { accept: true });
    expect((await detail('lan', id())).agreedPrice).toBe(900_000);
    await db.update(L).set({ price: 800_000 }).where(eq(L.id, id()));
    expect((await detail('lan', id())).agreedPrice).toBe(800_000);
    expect((await get('lan', `/conversations/${conv}`)).body.agreedPrice).toBe(800_000);
    await db.update(schema.messages).set({ offerExpiresAt: daysAgo(1) }).where(eq(schema.messages.id, offer));
    expect((await detail('lan', id())).agreedPrice).toBeNull();
  });
});

describe('Tin hết hạn, đã bán, đã ẩn', () => {
  it('tin hết hạn không đặt mua hay mở chat mới được', async () => {
    const id = ids[15]!;
    await db.update(L).set({ expiresAt: daysAgo(1) }).where(eq(L.id, id));
    expect((await post('lan', '/orders', { listingId: id, paymentMethod: 'cod', ...address })).status).toBe(409);
    expect((await post('lan', '/conversations', { listingId: id })).status).toBe(409);
  });

  it('chỉ chọn được người đã chat làm người mua, người lưu tin được báo đã bán', async () => {
    const id = ids[16]!;
    await post('lan', '/conversations', { listingId: id });
    await post('khoa', `/listings/${id}/favorite`);
    expect((await get('lan', `/listings/${id}/buyers`)).status).toBe(403);
    expect((await get('hung', `/listings/${id}/buyers`)).body).toMatchObject([{ id: userIds.lan }]);
    expect((await setStatus('hung', id, { status: 'sold', buyerId: userIds.khoa })).status).toBe(400);
    expect((await setStatus('hung', id, { status: 'sold', buyerId: userIds.lan })).status).toBe(200);
    await vi.waitFor(async () => expect((await get('khoa', '/notifications')).body[0]).toMatchObject({ type: 'listing' }));
  });

  it('tin đã ẩn chỉ người từng chat mới xem lại được', async () => {
    const id = ids[17]!;
    await post('lan', '/conversations', { listingId: id });
    await setStatus('hung', id, { status: 'hidden' });
    expect((await get('lan', `/listings/${id}`)).status).toBe(200);
    expect((await get('khoa', `/listings/${id}`)).status).toBe(404);
  });
});
