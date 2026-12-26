import type { Conversation, ListingInput, Message } from '@sangtay/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { sentMails } from '../src/lib/mail';
import { seed } from '../src/seed/seed';

const app = createApp();
const U = schema.users;

const login = (identifier: string, password: string) => request(app).post('/api/auth/login').send({ identifier, password });
const as = (token: string) => ({ authorization: `Bearer ${token}` });
const register = async (phone: string, email?: string) => {
  const r = await request(app).post('/api/auth/register').send({ name: 'Người Thử', phone, email, password: 'matkhau1' });
  return { token: r.body.token as string, id: r.body.user.id as string };
};
const remove = (token: string, password = 'matkhau1') => request(app).delete('/api/auth/me').set(as(token)).send({ password });

const bike: ListingInput = {
  title: 'Xe đạp gấp Dahon 20 inch', description: 'Xe còn mới, thắng ăn, gấp gọn bỏ cốp ô tô được.', price: 300_000, negotiable: true,
  category: 'the-thao', condition: 'good', province: 'TP.HCM', district: 'Quận 3', images: ['/uploads/seed/listings/00-1.jpg'], allowShipping: true, attributes: {},
};

beforeAll(async () => {
  await seed({ quiet: true });
});
afterEach(() => { vi.useRealTimers(); });

describe('Giới hạn nhập sai mật khẩu', () => {
  it('khoá sau 5 lần sai kể cả khi lần sau đúng, hết 15 phút thì vào được', async () => {
    await register('0901110001');
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let i = 1; i <= 5; i++) {
      const r = await login('0901110001', 'sai-roi');
      expect(r.status).toBe(401);
      if (i === 4) expect(r.body.error).toContain('Còn 1 lần thử');
    }
    const locked = await login('0901110001', 'matkhau1');
    expect(locked.status).toBe(429);
    expect(locked.body.error).toContain('15 phút');
    vi.setSystemTime(Date.now() + 15 * 60_000 + 1);
    expect((await login('0901110001', 'matkhau1')).status).toBe(200);
  });

  it('đăng nhập đúng thì đếm lại từ đầu, gửi song song không vượt được giới hạn', async () => {
    await register('0901110002');
    for (let i = 0; i < 4; i++) await login('0901110002', 'sai-roi');
    expect((await login('0901110002', 'matkhau1')).status).toBe(200);
    const statuses = (await Promise.all(Array.from({ length: 12 }, () => login('0901110002', 'sai-roi')))).map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(5);
    expect(statuses.filter((s) => s === 429)).toHaveLength(7);
  });

  it('không cho gửi email đặt lại mật khẩu dồn dập', async () => {
    await register('0901110003', 'don@x.vn');
    sentMails.length = 0;
    const forgot = () => request(app).post('/api/auth/forgot-password').send({ email: 'don@x.vn' });
    for (let i = 0; i < 3; i++) expect((await forgot()).status).toBe(200);
    expect((await forgot()).status).toBe(429);
    expect(sentMails).toHaveLength(3);
  });
});

describe('Đổi mật khẩu', () => {
  it('đăng xuất các thiết bị khác, thiết bị đang dùng nhận phiên mới', async () => {
    const { token } = await register('0901110004');
    const other = (await login('0901110004', 'matkhau1')).body.token as string;
    const r = await request(app).post('/api/auth/change-password').set(as(token)).send({ currentPassword: 'matkhau1', newPassword: 'matkhau2' });
    expect(r.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(as(other))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(as(r.body.token))).status).toBe(200);
  });

  it('không cho đổi thông tin đăng nhập hay xoá tài khoản dùng thử', async () => {
    const token = (await login('0909000001', 'sangtay123')).body.token as string;
    expect((await request(app).post('/api/auth/change-password').set(as(token)).send({ currentPassword: 'sangtay123', newPassword: 'chiemlay' })).status).toBe(403);
    expect((await request(app).patch('/api/auth/me').set(as(token)).send({ phone: '0901119999' })).status).toBe(403);
    expect((await request(app).patch('/api/auth/me').set(as(token)).send({ phone: '0909000001', bio: 'Vẫn sửa được' })).status).toBe(200);
    expect((await remove(token, 'sangtay123')).status).toBe(403);
  });
});

describe('Xoá tài khoản', () => {
  it('gỡ thông tin cá nhân và tin đăng, giữ tin nhắn cho người còn lại', async () => {
    const seller = await register('0901110005', 'ban@x.vn');
    const buyer = await register('0901110006');
    const listing = (await request(app).post('/api/listings').set(as(seller.token)).send(bike)).body.id as string;
    const conv = (await request(app).post('/api/conversations').set(as(buyer.token)).send({ listingId: listing, message: 'Còn không ạ?' })).body as Conversation;

    const meetup = { at: new Date(Date.now() + 864e5).toISOString(), place: 'Quán cà phê đầu hẻm' };
    const m = (await request(app).post(`/api/conversations/${conv.id}/meetups`).set(as(buyer.token)).send(meetup)).body as Message;
    await request(app).post(`/api/conversations/${conv.id}/meetups/${m.id}`).set(as(seller.token)).send({ action: 'accept' });

    expect((await remove(seller.token, 'sai-roi')).status).toBe(400);
    expect((await remove(seller.token)).status).toBe(200);

    const [row] = await db.select().from(U).where(eq(U.id, seller.id));
    expect(row).toMatchObject({ name: 'Người dùng đã xoá', phone: null, email: null, passwordHash: null, avatarUrl: null });
    expect((await request(app).get('/api/auth/me').set(as(seller.token))).status).toBe(401);
    expect((await login('0901110005', 'matkhau1')).status).toBe(401);
    expect((await request(app).get(`/api/users/${seller.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/listings/${listing}`)).status).toBe(404);

    const seen = (await request(app).get(`/api/conversations/${conv.id}`).set(as(buyer.token))).body as Conversation;
    expect(seen.other).toMatchObject({ name: 'Người dùng đã xoá', deleted: true });
    const messages = (await request(app).get(`/api/conversations/${conv.id}/messages`).set(as(buyer.token))).body as Message[];
    expect(messages.map((x) => x.meetup?.status)).toEqual([undefined, 'cancelled']);
    expect((await request(app).post(`/api/conversations/${conv.id}/messages`).set(as(buyer.token)).send({ body: 'Alo?' })).status).toBe(409);
    // số điện thoại và email dùng lại được cho tài khoản mới
    expect((await register('0901110005', 'ban@x.vn')).token).toBeTruthy();
  });

  it('không cho xoá khi còn đơn dở dang hoặc còn tiền trong ví, và không ẩn tin khi bị từ chối', async () => {
    const seller = await register('0901110007');
    const buyer = await register('0901110008');
    const listing = (await request(app).post('/api/listings').set(as(seller.token)).send(bike)).body.id as string;
    const order = await request(app).post('/api/orders').set(as(buyer.token)).send({
      listingId: listing, paymentMethod: 'cod', shippingName: 'Người Mua', shippingPhone: '0901110008', shippingAddress: '12 Lê Lợi, Quận 1, TP.HCM', shippingProvince: 'TP.HCM',
    });
    expect(order.status).toBe(201);
    for (const who of [seller, buyer]) {
      const r = await remove(who.token);
      expect(r.status).toBe(409);
      expect(r.body.error).toContain(order.body.code);
    }
    const [l] = await db.select().from(schema.listings).where(eq(schema.listings.id, listing));
    expect(l!.status).toBe('reserved');

    await request(app).post(`/api/orders/${order.body.id}/cancel`).set(as(buyer.token)).send({ reason: 'Đổi ý' });
    await db.update(U).set({ walletBalance: 200_000 }).where(eq(U.id, seller.id));
    expect((await remove(seller.token)).body.error).toContain('200.000');
    await db.update(U).set({ walletBalance: 0 }).where(eq(U.id, seller.id));
    expect((await remove(seller.token)).status).toBe(200);
  });

  it('người mua cũ vẫn mở được tin đã mua của người bán đã xoá', async () => {
    const [sold] = await db.select().from(schema.orders).where(eq(schema.orders.status, 'completed')).limit(1);
    await db.update(U).set({ deletedAt: new Date(), name: 'Người dùng đã xoá' }).where(eq(U.id, sold!.sellerId));
    const phone = (await db.select().from(U).where(eq(U.id, sold!.buyerId)))[0]!.phone!;
    const token = (await login(phone, 'sangtay123')).body.token as string;
    const r = await request(app).get(`/api/listings/${sold!.listingId}`).set(as(token));
    expect(r.status).toBe(200);
    expect(r.body.seller.name).toBe('Người dùng đã xoá');
  });
});
