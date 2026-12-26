import { and, eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db, schema } from '../src/db';
import { parseCloudinaryUrl } from '../src/lib/storage';
import { PAST_SALES } from '../src/seed/data';
import { addPastSales, keepDemoFresh } from '../src/seed/demo';
import { seed } from '../src/seed/seed';

const app = createApp();
const { listings: L, orders: O, users: U } = schema;
let userIds: Record<string, string> = {};
let ids: string[] = [];

beforeAll(async () => { ({ userIds, listingIds: ids } = await seed({ quiet: true })); });

describe('Dữ liệu bản demo', () => {
  it('người bán mẫu nào cũng có đơn đã bán, đánh giá và tỉ lệ phản hồi; gọi lại không tạo trùng', async () => {
    const count = async () => Number((await db.select({ n: sql<number>`count(*)::int` }).from(O))[0]!.n);
    const before = await count();
    expect(before).toBeGreaterThanOrEqual(PAST_SALES.length);
    await addPastSales();
    expect(await count()).toBe(before);
    for (const id of Object.values(userIds)) {
      const { body } = await request(app).get(`/api/users/${id}`);
      expect(body.soldCount, body.name).toBeGreaterThan(0);
      expect(body.ratingCount, body.name).toBeGreaterThan(0);
      expect(body.responseRate, body.name).not.toBeNull();
    }
  });

  it('tin mẫu cũ được dàn lại giờ đăng, giữ thứ tự và không đụng tin của người dùng thật', async () => {
    const [real] = await db.insert(U).values({ name: 'Người thật', phone: '0911111111' }).returning({ id: U.id });
    await db.update(L).set({ sellerId: real!.id }).where(eq(L.id, ids[0]!));
    await db.update(L).set({ bumpedAt: sql`${L.bumpedAt} - interval '20 days'`, createdAt: sql`${L.createdAt} - interval '20 days'` });
    const order = async () => (await db.select({ id: L.id, at: L.bumpedAt }).from(L).innerJoin(U, eq(U.id, L.sellerId))
      .where(and(eq(U.isDemo, true), eq(L.status, 'active'))).orderBy(sql`${L.bumpedAt} desc`, L.id));
    const [realBefore] = await db.select({ at: L.bumpedAt }).from(L).where(eq(L.id, ids[0]!));
    const before = await order();

    expect(await keepDemoFresh()).toBe(true);
    const after = await order();
    expect(after[0]!.id).toBe(before[0]!.id);
    expect(after.at(-1)!.id).toBe(before.at(-1)!.id);
    expect(Date.now() - after[0]!.at.getTime()).toBeLessThan(2 * 3600_000);
    expect(after.every((l) => l.at.getTime() <= Date.now())).toBe(true);
    const [realAfter] = await db.select({ at: L.bumpedAt }).from(L).where(eq(L.id, ids[0]!));
    expect(realAfter!.at).toEqual(realBefore!.at);
    expect(await keepDemoFresh()).toBe(false);
  });
});

describe('CLOUDINARY_URL', () => {
  it('chấp nhận chuỗi dán kèm tên biến hoặc dấu ngoặc, từ chối chuỗi thiếu phần', () => {
    const ok = { apiKey: '123', apiSecret: 'ab_c-D', cloudName: 'demo' };
    expect(parseCloudinaryUrl('cloudinary://123:ab_c-D@demo')).toEqual(ok);
    expect(parseCloudinaryUrl(' CLOUDINARY_URL=cloudinary://<123>:<ab_c-D>@demo ')).toEqual(ok);
    expect(parseCloudinaryUrl('cloudinary://123@demo')).toBeNull();
  });
});
