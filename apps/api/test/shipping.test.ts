import type { ListingCard, Order } from '@sangtay/shared';
import { and, eq, gt } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { env } from '../src/env';
import { runOrderDeadlines, shipForDemoSellers } from '../src/lib/orders';
import { notifyShipments } from '../src/lib/shipments';
import { seed } from '../src/seed/seed';

const app = createApp();
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let stock: ListingCard[] = [];

const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set({ authorization: `Bearer ${tokens[who]}` }).send(body);
const order = async (who: string, id: string) => (await request(app).get(`/api/orders/${id}`).set({ authorization: `Bearer ${tokens[who]}` })).body as Order;
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh', shippingProvince: 'TP.HCM' };
const buy = (extra: object = {}) => post('lan', '/orders', { listingId: stock.shift()!.id, paymentMethod: 'wallet', ...address, ...extra });
const { orders: O, listings: L, shipmentEvents: S, users: U, notifications: N } = schema;

beforeAll(async () => {
  env.demoPayments = true;
  userIds = (await seed({ quiet: true })).userIds;
  for (const [k, phone] of [['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) {
    tokens[k] = (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token;
  }
  await db.update(U).set({ walletBalance: 100_000_000 }).where(eq(U.id, userIds.lan!));
  await db.update(L).set({ sellerId: userIds.hung!, allowShipping: true, category: 'dien-tu', province: 'Hà Nội', district: 'Cầu Giấy' }).where(eq(L.status, 'active'));
  stock = (await request(app).get('/api/listings').query({ pageSize: 60, minPrice: 100_000, maxPrice: 3_000_000 })).body.items;
});

describe('Phí vận chuyển', () => {
  it('máy chủ tự tính phí theo tỉnh nhận và gói giao, không tin số từ client', async () => {
    const far = await buy({ shippingFee: 0 });
    expect(far.body).toMatchObject({ shippingFee: 38_000, shippingService: 'standard', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM' });
    const near = await buy({ shippingProvince: 'Hà Nội', shippingService: 'express' });
    expect(near.body).toMatchObject({ shippingFee: 35_000, shippingService: 'express' });
  });

  it('thiếu tỉnh thì báo lỗi, hàng cồng kềnh không gửi được thì chỉ hẹn gặp', async () => {
    expect((await buy({ shippingProvince: undefined })).status).toBe(400);
    const l = stock[0]!;
    await db.update(L).set({ category: 'xe-may' }).where(eq(L.id, l.id));
    expect((await post('lan', '/orders', { listingId: l.id, paymentMethod: 'cod', ...address })).status).toBe(400);
    expect((await buy({ paymentMethod: 'cod', deliveryMethod: 'meetup' })).body).toMatchObject({ shippingFee: 0, shippingService: null });
  });
});

describe('Vận đơn', () => {
  it('chưa giao tới thì không xác nhận được; giao xong mới báo và mới nhận được', async () => {
    const o = (await buy()).body as Order;
    const shipped = (await post('hung', `/orders/${o.id}/ship`, { platform: true })).body as Order;
    expect(shipped).toMatchObject({ status: 'shipping', trackingCode: `STX${o.code.slice(2)}`, shipmentStatus: 'created' });
    expect(shipped.shipment).toHaveLength(1);
    expect((await post('lan', `/orders/${o.id}/complete`)).status).toBe(409);
    expect((await post('khoa', `/orders/${o.id}/shipment/next`)).status).toBe(404);

    const seen: string[] = [];
    for (let i = 0; i < 6; i++) seen.push((await post('lan', `/orders/${o.id}/shipment/next`)).body.shipmentStatus);
    expect(seen).toEqual(['picked_up', 'arrived', 'in_transit', 'arrived', 'out_for_delivery', 'delivered']);
    expect((await post('lan', `/orders/${o.id}/shipment/next`)).status).toBe(409);
    await notifyShipments();
    const told = await db.select().from(N).where(and(eq(N.userId, userIds.lan!), eq(N.link, `/don-hang/${o.id}`), eq(N.title, 'Giao hàng thành công')));
    expect(told).toHaveLength(1);

    const hours = (new Date((await order('lan', o.id)).deadlineAt!).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(71);
    expect(hours).toBeLessThan(73);
    expect((await post('lan', `/orders/${o.id}/complete`)).body.status).toBe('completed');
  });

  it('không tự hoàn tất khi hàng còn trên đường, và dừng hành trình khi hoàn tiền', async () => {
    const o = (await buy()).body as Order;
    await post('hung', `/orders/${o.id}/ship`, { platform: true });
    await runOrderDeadlines();
    expect((await order('lan', o.id)).status).toBe('shipping');
    await post('lan', `/orders/${o.id}/dispute`, { reason: 'not_received', detail: 'Mình cần huỷ vì chờ quá lâu' });
    await post('hung', `/orders/${o.id}/dispute/reply`, { accept: true });
    const done = await order('lan', o.id);
    expect(done).toMatchObject({ status: 'cancelled', shipmentStatus: 'returned' });
    expect(await db.select().from(S).where(and(eq(S.orderId, o.id), gt(S.at, new Date(Date.now() + 1000))))).toHaveLength(0);
  });

  it('chỉ tự gửi hàng thay người bán mẫu đang vắng mặt', async () => {
    const o = (await buy()).body as Order;
    const old = new Date(Date.now() - 10 * 60_000);
    await db.update(O).set({ updatedAt: old }).where(eq(O.id, o.id));
    await db.update(U).set({ lastActiveAt: old, isDemo: false }).where(eq(U.id, userIds.hung!));
    await shipForDemoSellers();
    expect((await order('lan', o.id)).status).toBe('paid');
    await db.update(U).set({ isDemo: true }).where(eq(U.id, userIds.hung!));
    await shipForDemoSellers();
    expect(await order('lan', o.id)).toMatchObject({ status: 'shipping', shipmentStatus: 'created' });
  });
});

describe('Cổng thanh toán thử nghiệm', () => {
  it('sai OTP thì đơn vẫn chờ, đúng OTP thì ghi nhận một lần', async () => {
    const o = (await buy({ paymentMethod: 'vnpay' })).body as Order;
    expect((await post('lan', `/orders/${o.id}/pay`, { otp: '000000' })).status).toBe(400);
    expect((await order('lan', o.id)).status).toBe('pending_payment');
    expect((await post('hung', `/orders/${o.id}/pay`, { otp: '123456' })).status).toBe(403);
    expect((await post('lan', `/orders/${o.id}/pay`, { otp: '123456' })).body).toMatchObject({ status: 'paid', paymentRef: `TEST${o.code.slice(2)}` });
    expect((await post('lan', `/orders/${o.id}/pay`, { otp: '123456' })).status).toBe(409);
  });
});
