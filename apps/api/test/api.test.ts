import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { shipOrder } from '../src/lib/orders';
import { setGoogleVerifier } from '../src/lib/google';
import { sentMails } from '../src/lib/mail';
import { sentPushes } from '../src/lib/push';
import { verifyVnpReturn, vnpHash, vnpSignData } from '../src/lib/vnpay';
import { seed } from '../src/seed/seed';

const app = createApp();
let token = '';
let otherToken = '';

beforeAll(async () => {
  await seed({ quiet: true });
  token = (await request(app).post('/api/auth/login').send({ identifier: '0909000001', password: 'sangtay123' })).body.token;
  otherToken = (await request(app).post('/api/auth/register').send({ name: 'Người Mua Test', phone: '0901234567', password: '123456' })).body.token;
});

describe('Xác thực', () => {
  it('đăng nhập sai mật khẩu trả 401 với thông báo tiếng Việt', async () => {
    const r = await request(app).post('/api/auth/login').send({ identifier: '0909000001', password: 'sai' });
    expect(r.status).toBe(401);
    expect(r.body.error).toMatch(/mật khẩu/);
  });
  it('không cho đăng ký trùng số điện thoại', async () => {
    const r = await request(app).post('/api/auth/register').send({ name: 'Trùng', phone: '0909000001', password: '123456' });
    expect(r.status).toBe(409);
  });
  it('validate số điện thoại Việt Nam', async () => {
    const r = await request(app).post('/api/auth/register').send({ name: 'Sai số', phone: '12345', password: '123456' });
    expect(r.status).toBe(400);
    expect(r.body.details.phone).toBeTruthy();
  });
});

describe('Tin đăng', () => {
  it('trang chủ có tin ưu tiên và số tin theo danh mục', async () => {
    const r = await request(app).get('/api/listings/home');
    expect(r.body.priority.length).toBeGreaterThan(0);
    expect(r.body.categories).toHaveLength(13);
  });
  it('tìm kiếm không dấu: "dien thoai" và "xe may"', async () => {
    const r = await request(app).get('/api/listings').query({ q: 'tu lanh' });
    expect(r.body.items.some((i: { title: string }) => i.title.includes('Tủ lạnh'))).toBe(true);
  });
  it('lọc theo giá và sắp xếp tăng dần', async () => {
    const r = await request(app).get('/api/listings').query({ minPrice: 1_000_000, maxPrice: 5_000_000, sort: 'price_asc' });
    const prices = r.body.items.map((i: { price: number }) => i.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(Math.min(...prices)).toBeGreaterThanOrEqual(1_000_000);
  });
  it('đăng tin mới → xuất hiện trong "Quản lý tin"', async () => {
    const r = await request(app).post('/api/listings').set('authorization', `Bearer ${token}`).send({
      title: 'Nồi cơm điện Toshiba 1.8L', description: 'Nồi dùng tốt, nấu cơm ngon, không trầy xước bên trong lòng nồi.',
      price: 600000, category: 'noi-that', condition: 'good', province: 'TP.HCM', district: 'Quận 7', images: ['/uploads/seed/listings/26-1.jpg'],
    });
    expect(r.status).toBe(201);
    const mine = await request(app).get('/api/me/listings').set('authorization', `Bearer ${token}`);
    expect(mine.body.some((l: { id: string }) => l.id === r.body.id)).toBe(true);
  });
  it('báo lỗi theo từng trường khi đăng tin thiếu thông tin', async () => {
    const r = await request(app).post('/api/listings').set('authorization', `Bearer ${token}`).send({ title: 'ngắn' });
    expect(r.status).toBe(400);
    expect(r.body.details.title).toMatch(/Tiêu đề/);
  });
});

describe('Chat & mua hàng', () => {
  it('nhắn tin cho người bán → có push cho người nhận', async () => {
    const home = await request(app).get('/api/listings').query({ q: 'macbook air m2' });
    const listing = home.body.items[0];
    sentPushes.length = 0;
    const conv = await request(app).post('/api/conversations').set('authorization', `Bearer ${otherToken}`).send({ listingId: listing.id, message: 'Còn máy không ạ?' });
    expect(conv.status).toBe(201);
    expect(conv.body.lastMessage.body).toBe('Còn máy không ạ?');
    await new Promise((r) => setTimeout(r, 50));
    expect(sentPushes.some((p) => p.msg.body === 'Còn máy không ạ?' && p.msg.data?.type === 'message')).toBe(true);
  });

  it('thanh toán VNPay: tạo URL có chữ ký, Return URL hợp lệ → đơn đã thanh toán, giữ tiền đến khi nhận hàng', async () => {
    const listing = (await request(app).get('/api/listings').query({ q: 'macbook air m2' })).body.items[0];
    const order = await request(app).post('/api/orders').set('authorization', `Bearer ${token}`).send({
      listingId: listing.id, paymentMethod: 'vnpay', shippingName: 'Minh Anh', shippingPhone: '0909000001', shippingAddress: '12 Nguyễn Thị Thập, Quận 7, TP.HCM',
    });
    expect(order.status).toBe(201);
    expect(order.body.status).toBe('pending_payment');
    expect(order.body.total).toBe(listing.price + 30_000 + 50_000);
    expect(order.body.code).toMatch(/^ST\d{8}$/);

    // tin đã được giữ cho người mua
    const again = await request(app).post('/api/orders').set('authorization', `Bearer ${otherToken}`).send({
      listingId: listing.id, paymentMethod: 'cod', shippingName: 'Người Mua', shippingPhone: '0901234567', shippingAddress: '1 Lê Lợi, Quận 1, TP.HCM',
    });
    expect(again.status).toBe(409);

    const start = await request(app).post(`/api/orders/${order.body.id}/vnpay`).set('authorization', `Bearer ${token}`).send({ client: 'web' });
    const payUrl = new URL(start.body.payUrl);
    expect(payUrl.searchParams.get('vnp_Amount')).toBe(String(order.body.total * 100));
    expect(payUrl.searchParams.get('vnp_ReturnUrl')).toBe('https://api.test/api/payments/vnpay/return/web');
    const params = Object.fromEntries([...payUrl.searchParams].filter(([k]) => k !== 'vnp_SecureHash'));
    expect(verifyVnpReturn({ ...params, vnp_SecureHash: payUrl.searchParams.get('vnp_SecureHash') }).valid).toBe(true);

    // chữ ký sai → không ghi nhận
    const forged = await request(app).get('/api/payments/vnpay/ipn').query({ ...params, vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_SecureHash: 'abc' });
    expect(forged.body.RspCode).toBe('97');

    const back = signedReturn({ vnp_TxnRef: params.vnp_TxnRef!, vnp_Amount: params.vnp_Amount!, vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '14567890' });
    const ret = await request(app).get('/api/payments/vnpay/return/web').query(back);
    expect(ret.status).toBe(302);
    expect(ret.headers.location).toBe(`https://web.test/don-hang/${order.body.id}?payment=success&orderId=${order.body.id}`);
    // IPN đến sau → báo đã xác nhận, không cộng trùng
    const ipn = await request(app).get('/api/payments/vnpay/ipn').query(back);
    expect(ipn.body.RspCode).toBe('02');

    const paid = await request(app).get(`/api/orders/${order.body.id}`).set('authorization', `Bearer ${token}`);
    expect(paid.body.status).toBe('paid');
    expect(paid.body.paymentRef).toBe('14567890');

    const sellerBefore = (await request(app).get(`/api/users/${paid.body.counterpart.id}`)).body;
    expect(sellerBefore.id).toBeTruthy();
    const early = await request(app).post(`/api/orders/${order.body.id}/complete`).set('authorization', `Bearer ${token}`);
    expect(early.status).toBe(409);
    await shipOrder(order.body.id, paid.body.counterpart.id, {});
    const done = await request(app).post(`/api/orders/${order.body.id}/complete`).set('authorization', `Bearer ${token}`);
    expect(done.body.status).toBe('completed');
    const review = await request(app).post(`/api/orders/${order.body.id}/review`).set('authorization', `Bearer ${token}`).send({ rating: 5, comment: 'Tuyệt vời' });
    expect(review.status).toBe(201);
    expect(sentMails.some((m) => m.subject.includes(order.body.code))).toBe(true);
  });

  it('chuyển khoản VietQR: trả mã QR, webhook đúng nội dung + đủ tiền → đã thanh toán', async () => {
    const listing = (await request(app).get('/api/listings').query({ q: 'tai nghe sony' })).body.items[0];
    const order = (await request(app).post('/api/orders').set('authorization', `Bearer ${otherToken}`).send({
      listingId: listing.id, paymentMethod: 'bank', shippingName: 'Người Mua', shippingPhone: '0901234567', shippingAddress: '1 Lê Lợi, Quận 1, TP.HCM',
    })).body;
    const qr = await request(app).get(`/api/orders/${order.id}/bank-transfer`).set('authorization', `Bearer ${otherToken}`);
    expect(qr.body.content).toBe(order.code);
    expect(qr.body.qrUrl).toContain(`img.vietqr.io/image/MB-0123456789-compact2.png?amount=${order.total}`);

    // chế độ demo đang tắt → không cho tự đánh dấu đã trả
    expect((await request(app).post(`/api/orders/${order.id}/pay`).set('authorization', `Bearer ${otherToken}`)).status).toBe(403);
    expect((await request(app).post('/api/payments/bank-webhook').send({ content: order.code })).status).toBe(401);

    const hook = (amount: number) => request(app).post('/api/payments/bank-webhook').set('authorization', 'Apikey test-webhook-key')
      .send({ id: amount, transferType: 'in', transferAmount: amount, content: `NGUYEN VAN A CK ${order.code.toLowerCase()} FT2412`, referenceCode: `FT${amount}` });
    expect((await hook(order.total - 1000)).body.result).toBe('amount_mismatch');
    expect((await hook(order.total)).body.result).toBe('paid');
    const after = await request(app).get(`/api/orders/${order.id}`).set('authorization', `Bearer ${otherToken}`);
    expect(after.body.status).toBe('paid');
  });
});

describe('Tài khoản', () => {
  it('đăng nhập Google: tạo tài khoản mới, lần sau đăng nhập lại cùng tài khoản', async () => {
    setGoogleVerifier(async (t) => (t === 'valid-google-id-token-xyz'
      ? { sub: 'g-123', email: 'mai.google@gmail.com', emailVerified: true, name: 'Mai Google', picture: null } : null));
    const first = await request(app).post('/api/auth/google').send({ idToken: 'valid-google-id-token-xyz' });
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ email: 'mai.google@gmail.com', phone: null, hasPassword: false, googleLinked: true });
    const second = await request(app).post('/api/auth/google').send({ idToken: 'valid-google-id-token-xyz' });
    expect(second.body.user.id).toBe(first.body.user.id);
    expect((await request(app).post('/api/auth/google').send({ idToken: 'invalid-google-token-000' })).status).toBe(401);
    // bổ sung số điện thoại sau
    const upd = await request(app).patch('/api/auth/me').set('authorization', `Bearer ${first.body.token}`).send({ phone: '0912345678' });
    expect(upd.body.phone).toBe('0912345678');
  });

  it('quên mật khẩu: gửi email có link, đặt lại được một lần', async () => {
    sentMails.length = 0;
    await request(app).post('/api/auth/register').send({ name: 'Hay Quên', phone: '0901234560', email: 'quen@x.vn', password: '123456' });
    const r = await request(app).post('/api/auth/forgot-password').send({ email: 'quen@x.vn' });
    expect(r.status).toBe(200);
    const mail = sentMails.find((m) => m.to === 'quen@x.vn');
    const token = /token=([\w-]+)/.exec(mail!.text)![1]!;
    expect(mail!.text).toContain('https://web.test/dat-lai-mat-khau?token=');
    const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'matkhaumoi' });
    expect(reset.status).toBe(200);
    expect((await request(app).post('/api/auth/reset-password').send({ token, password: 'khac123' })).status).toBe(400);
    const login = await request(app).post('/api/auth/login').send({ identifier: 'quen@x.vn', password: 'matkhaumoi' });
    expect(login.status).toBe(200);
    // email không tồn tại vẫn trả 200 (không lộ thông tin)
    expect((await request(app).post('/api/auth/forgot-password').send({ email: 'khongco@x.vn' })).status).toBe(200);
  });

  it('lưu Expo push token của thiết bị', async () => {
    const bad = await request(app).post('/api/auth/push-token').set('authorization', `Bearer ${token}`).send({ token: 'abc' });
    expect(bad.status).toBe(400);
    const ok = await request(app).post('/api/auth/push-token').set('authorization', `Bearer ${token}`).send({ token: 'ExponentPushToken[abc123]', platform: 'android' });
    expect(ok.status).toBe(200);
  });
});

describe('Tin gần bạn', () => {
  it('sắp xếp theo khoảng cách và lọc bán kính', async () => {
    const q7 = { lat: 10.734, lng: 106.7218 };
    const r = await request(app).get('/api/listings').query({ ...q7, sort: 'nearest', radiusKm: 15, pageSize: 60 });
    const d = r.body.items.map((i: { distanceKm: number }) => i.distanceKm);
    expect(d.length).toBeGreaterThan(3);
    expect(d).toEqual([...d].sort((a, b) => a - b));
    expect(Math.max(...d)).toBeLessThanOrEqual(15);
    expect(r.body.items.every((i: { province: string }) => i.province === 'TP.HCM' || i.province === 'Bình Dương')).toBe(true);
    const home = await request(app).get('/api/listings/home').query(q7);
    expect(home.body.nearby.length).toBeGreaterThan(0);
  });

  it('meta trả về các tích hợp đang bật', async () => {
    const r = await request(app).get('/api/meta');
    expect(r.body.features).toMatchObject({ vnpay: true, vietqr: true, google: true, demoPayments: false });
  });
});

function signedReturn(p: Record<string, string>) {
  const data = vnpSignData(p);
  return { ...p, vnp_SecureHash: vnpHash(data) };
}
