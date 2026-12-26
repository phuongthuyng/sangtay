import type { ListingCard, Order, Wallet } from '@sangtay/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { markOrderPaid, resolveDispute, runOrderDeadlines } from '../src/lib/orders';
import { seed } from '../src/seed/seed';

const app = createApp();
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let stock: ListingCard[] = [];

const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const get = (who: string, path: string) => request(app).get(`/api${path}`).set(as(who));
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const wallet = async (who: string) => (await get(who, '/wallet')).body as Wallet;
const order = async (who: string, id: string) => (await get(who, `/orders/${id}`)).body as Order;
const listingStatus = async (id: string) => (await request(app).get(`/api/listings/${id}`)).body.status as string;
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM', shippingProvince: 'TP.HCM' };

/** Đơn của Lan mua một món của Hùng */
async function buy(paymentMethod: string, extra: object = {}): Promise<Order> {
  const l = stock.shift()!;
  const r = await post('lan', '/orders', { listingId: l.id, paymentMethod, ...address, ...extra });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body;
}
async function paidOrder(extra: object = {}) {
  const o = await buy('vnpay', extra);
  await markOrderPaid(o.id, { provider: 'vnpay', ref: `VNP-${o.code}`, amount: o.total, payload: {} });
  return order('lan', o.id);
}
const overdue = (id: string) => db.update(schema.orders).set({ deadlineAt: new Date(Date.now() - 1000) }).where(eq(schema.orders.id, id));

beforeAll(async () => {
  userIds = (await seed({ quiet: true })).userIds;
  for (const [k, phone] of [['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) {
    tokens[k] = (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token;
  }
  await db.update(schema.listings).set({ sellerId: userIds.hung!, allowShipping: true }).where(eq(schema.listings.status, 'active'));
  stock = (await request(app).get('/api/listings').query({ pageSize: 60, minPrice: 100_000, maxPrice: 3_000_000 })).body.items;
});

describe('Tiền của đơn hàng', () => {
  it('bấm nhận hàng hai lần cùng lúc chỉ trả tiền người bán một lần', async () => {
    const o = await paidOrder();
    await post('hung', `/orders/${o.id}/ship`, { carrier: 'Giao Hàng Nhanh', trackingCode: 'GHN123' });
    const before = await wallet('hung');
    expect(before.held).toBeGreaterThanOrEqual(o.amount);
    const codes = (await Promise.all([post('lan', `/orders/${o.id}/complete`), post('lan', `/orders/${o.id}/complete`)])).map((r) => r.status).sort();
    expect(codes).toEqual([200, 409]);
    const after = await wallet('hung');
    expect(after.balance).toBe(before.balance + o.amount + o.shippingFee);
    expect(after.transactions[0]).toMatchObject({ type: 'payout', orderId: o.id, balanceAfter: after.balance });
    expect(await listingStatus(o.listing.id)).toBe('sold');
    const full = await order('lan', o.id);
    expect(full.trackingCode).toBe('GHN123');
    expect(full.events!.map((e) => e.type)).toEqual(['created', 'paid', 'shipped', 'completed']);
  });

  it('trả bằng ví: trừ đúng số tiền, thiếu số dư thì không tạo đơn', async () => {
    const before = await wallet('lan');
    const o = await buy('wallet');
    expect(o.status).toBe('paid');
    expect((await wallet('lan')).balance).toBe(before.balance - o.total);
    await post('hung', `/orders/${o.id}/cancel`, { reason: 'Hàng bị hỏng' });
    expect((await wallet('lan')).balance).toBe(before.balance);
    expect((await order('lan', o.id)).cancelReason).toBe('Hàng bị hỏng');

    await db.update(schema.users).set({ walletBalance: 1000 }).where(eq(schema.users.id, userIds.khoa!));
    const l = stock[0]!;
    expect((await post('khoa', '/orders', { listingId: l.id, paymentMethod: 'wallet', ...address })).status).toBe(409);
    expect(await listingStatus(l.id)).toBe('active');
  });

  it('COD không thu phí bảo vệ và không cộng tiền vào ví người bán', async () => {
    const o = await buy('cod');
    expect(o.serviceFee).toBe(0);
    const before = await wallet('hung');
    await post('hung', `/orders/${o.id}/ship`);
    await post('lan', `/orders/${o.id}/complete`);
    expect((await wallet('hung')).balance).toBe(before.balance);
  });

  it('chuyển thiếu, thừa hoặc trễ đều vào ví người mua và mỗi giao dịch tính một lần', async () => {
    const o = await buy('bank');
    const start = (await wallet('lan')).balance;
    const pay = (ref: string, amount: number) => markOrderPaid(o.id, { provider: 'bank', ref, amount, payload: {} });
    expect(await pay('A1', 1000)).toBe('amount_mismatch');
    expect(await pay('A1', 1000)).toBe('already');
    expect((await wallet('lan')).balance).toBe(start + 1000);
    expect(await pay('A2', o.total + 500)).toBe('paid');
    expect(await pay('A3', 2000)).toBe('refunded');
    expect((await wallet('lan')).balance).toBe(start + 3500);
  });

  it('rút tiền trừ ngay số dư và không rút quá số dư', async () => {
    const { balance } = await wallet('hung');
    const bank = { bankName: 'Vietcombank', accountNo: '0123456789', accountName: 'TRAN HUNG' };
    const r = await post('hung', '/wallet/withdrawals', { amount: 100_000, ...bank });
    expect(r.body).toMatchObject({ balance: balance - 100_000, withdrawals: [{ amount: 100_000, status: 'pending' }] });
    expect((await post('hung', '/wallet/withdrawals', { amount: balance, ...bank })).status).toBe(409);
  });
});

describe('Quy trình đơn hàng', () => {
  it('tin đang có đơn không sửa, mở bán lại, xoá hay mua thêm được', async () => {
    const o = await paidOrder();
    const id = o.listing.id;
    expect(await listingStatus(id)).toBe('reserved');
    expect((await request(app).patch(`/api/listings/${id}/status`).set(as('hung')).send({ status: 'active' })).status).toBe(409);
    expect((await request(app).delete(`/api/listings/${id}`).set(as('hung'))).status).toBe(409);
    expect((await post('khoa', '/orders', { listingId: id, paymentMethod: 'cod', ...address })).status).toBe(409);
    await post('lan', `/orders/${o.id}/cancel`);
    expect(await listingStatus(id)).toBe('active');
  });

  it('không huỷ được sau khi gửi hàng, trừ người bán báo COD giao không thành công', async () => {
    const o = await paidOrder();
    await post('hung', `/orders/${o.id}/ship`);
    expect((await post('lan', `/orders/${o.id}/cancel`)).status).toBe(409);
    expect((await post('hung', `/orders/${o.id}/cancel`)).status).toBe(409);
    const c = await buy('cod');
    await post('hung', `/orders/${c.id}/ship`);
    expect((await post('lan', `/orders/${c.id}/cancel`)).status).toBe(409);
    expect((await post('hung', `/orders/${c.id}/cancel`)).body.status).toBe('cancelled');
  });

  it('quá hạn: người bán không gửi thì hoàn tiền, người mua không phản hồi thì hoàn tất', async () => {
    const unshipped = await paidOrder();
    const silent = await paidOrder();
    await post('hung', `/orders/${silent.id}/ship`);
    const [buyer, seller] = [(await wallet('lan')).balance, (await wallet('hung')).balance];
    await overdue(unshipped.id);
    await overdue(silent.id);
    expect(await runOrderDeadlines()).toBe(2);
    expect(await runOrderDeadlines()).toBe(0);
    expect((await order('lan', unshipped.id)).status).toBe('cancelled');
    expect((await order('lan', silent.id)).status).toBe('completed');
    expect((await wallet('lan')).balance).toBe(buyer + unshipped.total);
    expect((await wallet('hung')).balance).toBe(seller + silent.amount + silent.shippingFee);
  });

  it('hẹn gặp: người mua xác nhận ngay được, không cần bước gửi hàng', async () => {
    const o = await paidOrder({ deliveryMethod: 'meetup' });
    expect((await post('lan', `/orders/${o.id}/complete`)).body.status).toBe('completed');
  });
});

describe('Khiếu nại', () => {
  const claim = { reason: 'not_as_described', detail: 'Màn hình bị nứt, khác với ảnh đăng' };
  const shipped = async () => {
    const o = await paidOrder();
    await post('hung', `/orders/${o.id}/ship`);
    return o;
  };

  it('người bán đồng ý thì hoàn đủ tiền, tin được ẩn', async () => {
    const o = await shipped();
    const before = (await wallet('lan')).balance;
    expect((await post('khoa', `/orders/${o.id}/dispute`, claim)).status).toBe(404);
    expect((await post('hung', `/orders/${o.id}/dispute`, claim)).status).toBe(403);
    expect((await post('lan', `/orders/${o.id}/dispute`, claim)).body).toMatchObject({ status: 'disputed', dispute: { status: 'open' } });
    expect((await post('lan', `/orders/${o.id}/complete`)).status).toBe(409);
    expect((await post('hung', `/orders/${o.id}/dispute/reply`, { accept: true })).body).toMatchObject({ status: 'cancelled', dispute: { status: 'refunded' } });
    expect((await wallet('lan')).balance).toBe(before + o.total);
  });

  it('người bán từ chối thì chờ quản trị viên quyết định, tiền không tự chạy', async () => {
    const o = await shipped();
    await post('lan', `/orders/${o.id}/dispute`, claim);
    expect((await post('hung', `/orders/${o.id}/dispute/reply`, { accept: false })).status).toBe(400);
    const r = await post('hung', `/orders/${o.id}/dispute/reply`, { accept: false, reply: 'Hàng nguyên vẹn lúc gửi, có video đóng gói' });
    expect(r.body).toMatchObject({ status: 'disputed', deadlineAt: null, dispute: { status: 'escalated' } });
    expect((await post('hung', `/orders/${o.id}/dispute/reply`, { accept: true })).status).toBe(409);
    const before = (await wallet('hung')).balance;
    await expect(resolveDispute(o.id, { adminId: userIds.hung!, refund: false })).rejects.toThrow('tự phân xử');
    await resolveDispute(o.id, { adminId: userIds.anh!, refund: false });
    expect((await wallet('hung')).balance).toBe(before + o.amount + o.shippingFee);
  });

  it('người bán im lặng quá hạn thì hoàn tiền', async () => {
    const o = await shipped();
    await post('lan', `/orders/${o.id}/dispute`, claim);
    const before = (await wallet('lan')).balance;
    await overdue(o.id);
    await runOrderDeadlines();
    expect((await wallet('lan')).balance).toBe(before + o.total);
  });
});
