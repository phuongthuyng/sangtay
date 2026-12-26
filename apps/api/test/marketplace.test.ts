import type { AppNotification, ListingCard, Message } from '@sangtay/shared';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { seed } from '../src/seed/seed';

const app = createApp();
const ids: string[] = [];
let userIds: Record<string, string> = {};
const tokens: Record<string, string> = {};

const login = async (phone: string) => (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token as string;
const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const get = (who: string, path: string) => request(app).get(`/api${path}`).set(as(who));
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const address = { shippingName: 'Lê Thị Lan', shippingPhone: '0938000003', shippingAddress: '12 Nguyễn Xí, Bình Thạnh, TP.HCM', shippingProvince: 'TP.HCM' };
const notesOf = async (who: string) => (await get(who, '/notifications')).body as AppNotification[];

beforeAll(async () => {
  const s = await seed({ quiet: true });
  ids.push(...s.listingIds);
  userIds = s.userIds;
  for (const [k, phone] of [['anh', '0909000001'], ['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) tokens[k] = await login(phone);
});

describe('Trả giá trong chat', () => {
  let conv = '';
  let offer: Message;

  it('người bán được báo khi có người trả giá', async () => {
    conv = (await post('lan', '/conversations', { listingId: ids[0] })).body.id;
    const r = await post('lan', `/conversations/${conv}/offers`, { amount: 17_000_000 });
    expect(r.status).toBe(201);
    offer = r.body;
    expect(offer).toMatchObject({ type: 'offer', offerAmount: 17_000_000, offerStatus: 'pending' });
    await vi.waitFor(async () => expect((await notesOf('hung'))[0]).toMatchObject({ type: 'offer', link: `/chat/${conv}` }));
  });

  it('không cho trả cao hơn giá đăng, người ngoài và chính người gửi không được đồng ý', async () => {
    expect((await post('lan', `/conversations/${conv}/offers`, { amount: 99_000_000 })).status).toBe(400);
    expect((await post('khoa', `/conversations/${conv}/offers/${offer.id}/respond`, { accept: true })).status).toBe(403);
    expect((await post('lan', `/conversations/${conv}/offers/${offer.id}/respond`, { accept: true })).status).toBe(409);
  });

  it('tin không nhận trả giá thì từ chối đề nghị', async () => {
    const l = (await request(app).get('/api/listings').query({ pageSize: 60 })).body.items.find((x: ListingCard) => !x.negotiable && x.price > 100_000);
    const c = (await post('khoa', '/conversations', { listingId: l.id })).body;
    expect((await post('khoa', `/conversations/${c.id}/offers`, { amount: 50_000 })).status).toBe(409);
  });

  it('đề nghị mới thay cho đề nghị cũ', async () => {
    const next = (await post('lan', `/conversations/${conv}/offers`, { amount: 17_500_000 })).body as Message;
    expect((await post('hung', `/conversations/${conv}/offers/${offer.id}/respond`, { accept: true })).status).toBe(409);
    offer = next;
  });

  it('giá đã chốt chỉ áp dụng cho đúng người mua đó', async () => {
    expect((await post('hung', `/conversations/${conv}/offers/${offer.id}/respond`, { accept: true })).body.offerStatus).toBe('accepted');
    expect((await get('lan', `/listings/${ids[0]}`)).body.agreedPrice).toBe(17_500_000);
    expect((await get('khoa', `/listings/${ids[0]}`)).body.agreedPrice).toBeNull();
    const o = await post('lan', '/orders', { listingId: ids[0], paymentMethod: 'cod', ...address });
    expect(o.body).toMatchObject({ amount: 17_500_000, shippingFee: 38_000, serviceFee: 0, total: 17_538_000 });
  });
});

describe('Mã giảm giá và cách nhận hàng', () => {
  it('trừ tiền đúng, mỗi người chỉ dùng một lần, huỷ đơn thì dùng lại được', async () => {
    const buy = (listing: number, voucherCode?: string, paymentMethod = 'bank') =>
      post('lan', '/orders', { listingId: ids[listing], paymentMethod, voucherCode, ...address });
    expect((await buy(5, 'sangtay1', 'cod')).status).toBe(400);
    expect((await buy(5, 'KHONGCO')).status).toBe(400);
    const a = await buy(5, 'sangtay1');
    expect(a.body).toMatchObject({ amount: 17_900_000, discount: 50_000, voucherCode: 'SANGTAY1', total: 17_938_000 });
    expect((await buy(18, 'SANGTAY1')).status).toBe(400);
    expect((await get('khoa', `/listings/${ids[18]}`)).body.status).toBe('active');
    await post('lan', `/orders/${a.body.id}/cancel`);
    expect((await buy(18, 'SANGTAY1')).status).toBe(201);
  });

  it('không đủ giá trị tối thiểu thì từ chối', async () => {
    const r = await post('lan', '/orders', { listingId: ids[35], paymentMethod: 'bank', voucherCode: 'CHAOBAN', ...address });
    expect(r.status).toBe(400);
  });

  it('hẹn gặp trực tiếp không tính phí ship', async () => {
    const r = await post('lan', '/orders', { listingId: ids[32], paymentMethod: 'cod', deliveryMethod: 'meetup', ...address });
    expect(r.body).toMatchObject({ shippingFee: 0, deliveryMethod: 'meetup', total: 1_150_000 });
  });
});

describe('Bộ lọc', () => {
  const search = async (query: object) => (await request(app).get('/api/listings').query({ pageSize: 60, ...query })).body.items as ListingCard[];

  it('lọc theo hãng, bảo hành, xác thực, loại người bán, quận', async () => {
    expect((await search({ brand: 'Apple,Samsung' })).every((l) => /Apple|Samsung/.test(l.attributes?.['Hãng'] ?? ''))).toBe(true);
    const warranty = await search({ warranty: 'true' });
    expect(warranty.length).toBeGreaterThan(3);
    expect(warranty.every((l) => l.attributes?.['Bảo hành'])).toBe(true);
    expect((await search({ verified: 'true' })).every((l) => l.sellerVerified)).toBe(true);
    expect((await search({ sellerType: 'shop' })).every((l) => l.sellerIsShop)).toBe(true);
    expect((await search({ province: 'TP.HCM', district: 'Quận 7' })).every((l) => l.district === 'Quận 7')).toBe(true);
    expect((await search({ ids: `${ids[2]},sai-dinh-dang` })).map((l) => l.id)).toEqual([ids[2]]);
  });

  it('số đếm khớp với kết quả', async () => {
    const f = (await request(app).get('/api/listings/facets').query({ category: 'dien-thoai', brand: 'Apple' })).body;
    const all = await search({ category: 'dien-thoai' });
    expect(f.brands.reduce((s: number, b: { count: number }) => s + b.count, 0)).toBe(all.length);
    expect(f.personal + f.shop).toBe((await search({ category: 'dien-thoai', brand: 'Apple' })).length);
  });

  it('gợi ý từ khoá và khoảng giá', async () => {
    expect((await request(app).get('/api/listings/suggest').query({ q: 'macbook' })).body[0].title).toMatch(/MacBook/);
    const p = (await request(app).get('/api/listings/price-suggestion').query({ category: 'dien-thoai', title: 'iPhone 12 Pro 128GB' })).body;
    expect(p.low).toBeLessThanOrEqual(p.median);
    expect(p.median).toBeLessThanOrEqual(p.high);
  });
});

describe('Theo dõi và thông báo', () => {
  const listing = (price: number) => ({
    title: 'Bàn phím cơ Keychron K2', description: 'Bàn phím cơ switch nâu, gõ êm, còn hộp và cáp.', price, category: 'laptop',
    condition: 'good', province: 'Hà Nội', district: 'Cầu Giấy', allowShipping: true, images: ['/uploads/a.jpg'],
  });

  it('người theo dõi nhận tin mới, người lưu tin nhận báo giảm giá', async () => {
    expect((await post('lan', `/users/${userIds.hung}/follow`)).body.isFollowing).toBe(true);
    expect((await get('lan', `/users/${userIds.hung}`)).body.isFollowing).toBe(true);
    expect((await post('hung', `/users/${userIds.hung}/follow`)).status).toBe(400);

    const { id } = (await post('hung', '/listings', listing(1_500_000))).body;
    await vi.waitFor(async () => expect((await notesOf('lan')).some((n) => n.type === 'new_listing')).toBe(true));
    await post('lan', `/listings/${id}/favorite`);
    await request(app).put(`/api/listings/${id}`).set(as('hung')).send(listing(1_200_000));
    await vi.waitFor(async () => expect((await notesOf('lan')).some((n) => n.type === 'price_drop')).toBe(true));

    await post('lan', '/notifications/read');
    expect((await get('lan', '/notifications/unread-count')).body.count).toBe(0);
  });

  it('không đánh dấu đã đọc thông báo của người khác', async () => {
    const [n] = await notesOf('hung');
    await post('lan', `/notifications/${n!.id}/read`);
    expect((await notesOf('hung')).find((x) => x.id === n!.id)?.readAt).toBeNull();
  });

  it('báo cáo tin cần đăng nhập và lý do hợp lệ', async () => {
    expect((await request(app).post(`/api/listings/${ids[1]}/report`).send({ reason: 'scam' })).status).toBe(401);
    expect((await post('lan', `/listings/${ids[1]}/report`, { reason: 'x' })).status).toBe(400);
    expect((await post('lan', `/listings/${ids[1]}/report`, { reason: 'scam' })).status).toBe(201);
  });
});
