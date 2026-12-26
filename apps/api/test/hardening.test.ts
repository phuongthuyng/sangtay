import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { setGoogleVerifier } from '../src/lib/google';
import { seed } from '../src/seed/seed';

const app = createApp();
const { listings: L, users: U } = schema;
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let ids: string[] = [];

const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM', shippingProvince: 'TP.HCM' };
const statusOf = async (id: string) => (await db.select().from(L).where(eq(L.id, id)))[0]!.status;

beforeAll(async () => {
  const s = await seed({ quiet: true });
  ids = s.listingIds;
  userIds = s.userIds;
  for (const [k, phone] of [['anh', '0909000001'], ['hung', '0912000002'], ['lan', '0938000003']] as const) {
    tokens[k] = (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token;
  }
  await db.update(L).set({ sellerId: userIds.hung!, allowShipping: true }).where(eq(L.status, 'active'));
  await db.update(U).set({ role: 'admin' }).where(eq(U.id, userIds.anh!));
});

describe('Tin bị gỡ khi đang có đơn', () => {
  it('huỷ đơn không đưa tin vi phạm lên lại', async () => {
    const id = ids[10]!;
    const order = await post('lan', '/orders', { listingId: id, paymentMethod: 'cod', deliveryMethod: 'meetup', ...address });
    expect(order.status).toBe(201);
    await post('lan', `/listings/${id}/report`, { reason: 'fake' });
    const report = (await request(app).get('/api/admin/queue').set(as('anh'))).body.reports.find((r: { listing: { id: string } | null }) => r.listing?.id === id);
    expect((await post('anh', `/admin/reports/${report.id}`, { action: 'remove' })).status).toBe(200);
    expect(await statusOf(id)).toBe('reserved');
    expect((await post('lan', `/orders/${order.body.id}/cancel`)).status).toBe(200);
    expect(await statusOf(id)).toBe('hidden');
  });

  it('huỷ đơn thường thì tin được bán lại', async () => {
    const id = ids[11]!;
    const order = await post('lan', '/orders', { listingId: id, paymentMethod: 'cod', ...address });
    await post('lan', `/orders/${order.body.id}/cancel`);
    expect(await statusOf(id)).toBe('active');
  });
});

describe('Liên kết Google', () => {
  it('huỷ mật khẩu và phiên do người khác tạo trước bằng email của nạn nhân', async () => {
    const attacker = await request(app).post('/api/auth/register').send({ name: 'Kẻ Gian', phone: '0901999888', email: 'nannhan@gmail.com', password: 'batcoc1' });
    setGoogleVerifier(async () => ({ sub: 'g-victim', email: 'nannhan@gmail.com', emailVerified: true, name: 'Nạn Nhân', picture: null }));
    const victim = await request(app).post('/api/auth/google').send({ idToken: 'valid-google-id-token-victim' });
    expect(victim.body.user).toMatchObject({ id: attacker.body.user.id, hasPassword: false, googleLinked: true });
    expect((await request(app).get('/api/auth/me').set('authorization', `Bearer ${victim.body.token}`)).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('authorization', `Bearer ${attacker.body.token}`)).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ identifier: 'nannhan@gmail.com', password: 'batcoc1' })).status).toBe(401);
  });
});

describe('Dữ liệu gửi lên không hợp lệ', () => {
  it('ảnh hỏng, ảnh quá lớn, quá nhiều ảnh', async () => {
    const upload = (n: number, buf: Buffer) => {
      const r = request(app).post('/api/uploads').set(as('lan'));
      for (let i = 0; i < n; i++) r.attach('files', buf, { filename: 'a.jpg', contentType: 'image/jpeg' });
      return r;
    };
    const broken = await upload(1, Buffer.from('không phải ảnh'));
    expect(broken.status).toBe(400);
    expect(broken.body.error).toMatch(/ảnh/i);
    const large = await upload(1, Buffer.alloc(10 * 1024 * 1024 + 1));
    expect(large.status).toBe(413);
    expect(large.body.error).toContain('10 MB');
    expect((await upload(13, Buffer.from('x'))).status).toBe(400);
  });

  it('JSON sai cú pháp và id không phải uuid', async () => {
    const raw = await request(app).post('/api/auth/login').set('content-type', 'application/json').send('{"identifier":');
    expect(raw.status).toBe(400);
    expect((await post('lan', '/conversations', { listingId: 'abc' })).status).toBe(400);
    expect((await post('lan', '/orders', { listingId: 'abc', paymentMethod: 'cod', ...address })).status).toBe(400);
    expect((await request(app).get('/api/listings').query({ sellerId: 'abc' })).status).toBe(400);
    expect((await request(app).delete('/api/listings/abc/favorite').set(as('lan'))).status).toBe(404);
  });

  it('chỉ nhận ảnh qua https hoặc ảnh đã tải lên', async () => {
    const input = {
      title: 'Bàn gỗ sồi 1m2 còn đẹp', description: 'Bàn dùng 1 năm, mặt bàn không trầy xước.', price: 900000, category: 'noi-that', condition: 'good',
      province: 'TP.HCM', district: 'Quận 7',
    };
    const bad = await post('lan', '/listings', { ...input, images: ['javascript:alert(1)'] });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('Ảnh không hợp lệ');
    expect((await post('lan', '/listings', { ...input, images: ['https://example.com/a.jpg'] })).status).toBe(201);
    expect((await request(app).patch('/api/auth/me').set(as('lan')).send({ avatarUrl: 'http://example.com/a.jpg' })).status).toBe(400);
  });
});
