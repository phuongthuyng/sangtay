import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { sentMails } from '../src/lib/mail';
import { seed } from '../src/seed/seed';

const app = createApp();

const login = (identifier: string, password: string) => request(app).post('/api/auth/login').send({ identifier, password });
const as = (token: string) => ({ authorization: `Bearer ${token}` });
const register = async (phone: string, email?: string) => {
  const r = await request(app).post('/api/auth/register').send({ name: 'Người Thử', phone, email, password: 'matkhau1' });
  return { token: r.body.token as string, id: r.body.user.id as string };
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

  it('không cho đổi thông tin đăng nhập tài khoản dùng thử', async () => {
    const token = (await login('0909000001', 'sangtay123')).body.token as string;
    expect((await request(app).post('/api/auth/change-password').set(as(token)).send({ currentPassword: 'sangtay123', newPassword: 'chiemlay' })).status).toBe(403);
    expect((await request(app).patch('/api/auth/me').set(as(token)).send({ phone: '0901119999' })).status).toBe(403);
    expect((await request(app).patch('/api/auth/me').set(as(token)).send({ phone: '0909000001', bio: 'Vẫn sửa được' })).status).toBe(200);
  });
});
