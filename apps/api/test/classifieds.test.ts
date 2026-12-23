import type { AppNotification, HomeData, ListingInput, ListingQuestion, Message, Paginated, SavedSearch, WantedPost } from '@sangtay/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { seed } from '../src/seed/seed';

const app = createApp();
const L = schema.listings;
const tokens: Record<string, string> = {};
let userIds: Record<string, string> = {};
let ids: string[] = [];

const as = (who: string) => ({ authorization: `Bearer ${tokens[who]}` });
const get = (who: string, path: string) => request(app).get(`/api${path}`).set(as(who));
const post = (who: string, path: string, body: object = {}) => request(app).post(`/api${path}`).set(as(who)).send(body);
const notifications = async (who: string, type: AppNotification['type']) =>
  ((await get(who, '/notifications')).body as AppNotification[]).filter((n) => n.type === type);

const bike: ListingInput = {
  title: 'Xe đạp gấp Dahon 20 inch', description: 'Xe còn mới, thắng ăn, gấp gọn bỏ cốp ô tô được.', price: 3_000_000, negotiable: true,
  category: 'the-thao', condition: 'good', province: 'TP.HCM', district: 'Quận 3', images: ['/uploads/seed/listings/00-1.jpg'], allowShipping: false, attributes: {},
};

beforeAll(async () => {
  const s = await seed({ quiet: true });
  ids = s.listingIds;
  userIds = s.userIds;
  for (const [k, phone] of [['hung', '0912000002'], ['lan', '0938000003'], ['khoa', '0977000006']] as const) {
    tokens[k] = (await request(app).post('/api/auth/login').send({ identifier: phone, password: 'sangtay123' })).body.token;
  }
  await db.update(L).set({ sellerId: userIds.hung! }).where(eq(L.id, ids[10]!));
});

describe('Trang chủ', () => {
  it('có tin giảm giá và người bán kèm điểm đánh giá', async () => {
    const home = (await request(app).get('/api/listings/home')).body as HomeData;
    expect(home.deals.length).toBeGreaterThan(2);
    expect(home.deals.every((l) => l.oldPrice! > l.price)).toBe(true);
    expect(home.sellers.length).toBeGreaterThan(2);
    expect(home.sellers.every((s) => s.ratingCount > 0 && s.ratingAvg >= 4 && s.activeListingCount > 0)).toBe(true);
  });
});

describe('Lưu tìm kiếm', () => {
  it('bỏ trang và thứ tự, không lưu trùng hay lưu rỗng', async () => {
    const query = { q: 'xe đạp', category: 'the-thao', maxPrice: '4000000', page: '3', sort: 'price_asc' };
    expect((await post('lan', '/me/saved-searches', { name: 'Xe đạp', query })).status).toBe(201);
    expect((await post('lan', '/me/saved-searches', { name: 'Xe đạp lần nữa', query: { maxPrice: '4000000', category: 'the-thao', q: 'xe đạp' } })).status).toBe(409);
    expect((await post('lan', '/me/saved-searches', { name: 'Rỗng', query: { page: '2' } })).status).toBe(400);
    const [saved] = (await get('lan', '/me/saved-searches')).body as SavedSearch[];
    expect(saved!.query).toEqual({ q: 'xe đạp', category: 'the-thao', maxPrice: '4000000' });
  });

  it('báo một lần cho tin mới khớp, không báo tin không khớp', async () => {
    await post('lan', '/me/saved-searches', { name: 'Thể thao Sài Gòn', query: { category: 'the-thao', province: 'TP.HCM' } });
    await post('khoa', '/me/saved-searches', { name: 'Xe đạp rẻ', query: { q: 'xe đạp', maxPrice: '1000000' } });
    const r = await post('hung', '/listings', bike);
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    await vi.waitFor(async () => expect(await notifications('lan', 'saved_search')).toHaveLength(1));
    expect(await notifications('khoa', 'saved_search')).toHaveLength(0);
  });
});

describe('Hỏi đáp dưới tin', () => {
  it('ai cũng đọc được, chỉ người bán trả lời', async () => {
    const path = `/listings/${ids[10]}/questions`;
    expect((await post('hung', path, { body: 'Tự hỏi mình?' })).status).toBe(400);
    expect((await post('lan', path, { body: 'Còn hộp không bạn?' })).status).toBe(201);
    const [q] = (await request(app).get(`/api${path}`)).body as ListingQuestion[];
    expect((await post('khoa', `${path}/${q!.id}/answer`, { answer: 'Còn' })).status).toBe(403);
    expect((await post('hung', `${path}/${q!.id}/answer`, { answer: 'Còn đủ hộp' })).status).toBe(200);
    expect((await request(app).get(`/api${path}`)).body[0].answer).toBe('Còn đủ hộp');
    expect((await request(app).delete(`/api${path}/${q!.id}`).set(as('khoa'))).status).toBe(403);
    expect((await request(app).delete(`/api${path}/${q!.id}`).set(as('lan'))).status).toBe(200);
  });
});

describe('Tin cần mua', () => {
  it('người bán chào tin của mình, mở chat với người đăng là người mua', async () => {
    const r = await post('lan', '/wanted', { title: 'Cần điện thoại cho mẹ', category: 'dien-thoai', maxPrice: 3_000_000, province: 'TP.HCM' });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const offers = `/wanted/${r.body.id}/offers`;
    expect((await post('khoa', offers, { listingId: ids[10] })).status).toBe(403);
    const chat = await post('hung', offers, { listingId: ids[10] });
    expect(chat.status, JSON.stringify(chat.body)).toBe(201);
    expect((await get('lan', `/conversations/${chat.body.id}`)).body).toMatchObject({ role: 'buyer', unreadCount: 1 });
    expect((await post('hung', offers, { listingId: ids[10] })).status).toBe(409);
    const mine = (await get('lan', '/wanted?mine=true')).body as Paginated<WantedPost>;
    expect(mine.items.find((w) => w.id === r.body.id)?.offerCount).toBe(1);

    expect((await post('khoa', `/wanted/${r.body.id}/close`)).status).toBe(403);
    expect((await post('lan', `/wanted/${r.body.id}/close`)).status).toBe(200);
    const open = (await request(app).get('/api/wanted?pageSize=50')).body as Paginated<WantedPost>;
    expect(open.items.some((w) => w.id === r.body.id)).toBe(false);
  });
});

describe('Hẹn xem hàng', () => {
  const inHours = (h: number) => new Date(Date.now() + h * 36e5).toISOString();
  const place = 'Highlands Coffee, 135 Nguyễn Huệ, Quận 1';
  let conv = '';
  const propose = async (who: string, at = inHours(24)) => post(who, `/conversations/${conv}/meetups`, { at, place });
  const act = (who: string, id: string, action: string) => post(who, `/conversations/${conv}/meetups/${id}`, { action });
  const statuses = async () => ((await get('khoa', `/conversations/${conv}/messages`)).body as Message[]).flatMap((m) => m.meetup?.status ?? []);

  beforeAll(async () => { conv = (await post('khoa', '/conversations', { listingId: ids[10] })).body.id; });

  it('chỉ nhận giờ hẹn trong tương lai gần và người trong cuộc trò chuyện', async () => {
    expect((await propose('khoa', inHours(-1))).status).toBe(400);
    expect((await propose('khoa', inHours(24 * 60))).status).toBe(400);
    expect((await propose('lan')).status).toBe(403);
  });

  it('người nhận chốt lịch, người đề nghị không tự chốt được', async () => {
    const m = (await propose('khoa')).body as Message;
    expect(m).toMatchObject({ type: 'meetup', meetup: { place, status: 'pending' } });
    await vi.waitFor(async () => expect((await notifications('hung', 'meetup'))[0]!.title).toContain('hẹn xem hàng'));
    expect((await act('khoa', m.id, 'accept')).status).toBe(409);
    expect((await act('hung', m.id, 'cancel')).status).toBe(409);
    expect((await act('hung', m.id, 'accept')).body.meetup.status).toBe('accepted');
    expect((await act('hung', m.id, 'decline')).status).toBe(409);
  });

  it('lịch mới thay lịch cũ, lịch đã chốt thì bên nào cũng huỷ được', async () => {
    const m = (await propose('hung', inHours(48))).body as Message;
    expect(await statuses()).toEqual(['replaced', 'pending']);
    await act('khoa', m.id, 'accept');
    expect((await act('khoa', m.id, 'cancel')).body.meetup.status).toBe('cancelled');
  });

  it('quá giờ thì không trả lời được nữa', async () => {
    const m = (await propose('khoa')).body as Message;
    await db.update(schema.messages).set({ meetupAt: new Date(Date.now() - 1000) }).where(eq(schema.messages.id, m.id));
    expect((await act('hung', m.id, 'accept')).status).toBe(409);
  });
});
