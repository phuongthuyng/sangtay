import { removeDiacritics, serviceFee, shippingQuotes, slugify } from '@sangtay/shared';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db, schema } from '../db';
import { PAST_SALES, USERS } from './data';

const { conversations: C, listingImages: I, listings: L, messages: M, orderEvents: E, orders: O, reviews: R, users: U } = schema;
const HOUR = 3600_000;
const codeOf = (n: number) => `ST${23_000_000 + n * 211}`;

/** Các giao dịch cũ của người bán mẫu: tin đã bán, hội thoại, đơn COD và đánh giá. Gọi lại nhiều lần không tạo trùng */
export async function addPastSales() {
  const demo = await db.select({ id: U.id, phone: U.phone }).from(U).where(eq(U.isDemo, true));
  const idOf = (key: string) => demo.find((d) => d.phone === USERS.find((u) => u.key === key)?.phone)?.id;
  const done = new Set((await db.select({ code: O.code }).from(O).where(inArray(O.code, PAST_SALES.map((_, n) => codeOf(n))))).map((r) => r.code));

  for (const [n, s] of PAST_SALES.entries()) {
    const code = codeOf(n);
    const sellerId = idOf(s.seller);
    const buyer = USERS.find((u) => u.key === s.buyer)!;
    const buyerId = idOf(s.buyer);
    if (done.has(code) || !sellerId || !buyerId) continue;
    const [like] = await db.select().from(L).where(and(eq(L.title, s.photoOf), eq(L.sellerId, sellerId))).limit(1);
    if (!like) continue;
    const photos = await db.select({ url: I.url, position: I.position }).from(I).where(eq(I.listingId, like.id)).orderBy(asc(I.position));

    const at = (h: number) => new Date(Date.now() - s.daysAgo * 24 * HOUR + h * HOUR);
    await db.transaction(async (tx) => {
      const [sold] = await tx.insert(L).values({
        sellerId, title: s.title, slug: slugify(s.title), description: s.desc, searchText: removeDiacritics(`${s.title} ${s.desc}`).toLowerCase(),
        price: s.price, negotiable: true, category: like.category, condition: like.condition, province: like.province, district: like.district,
        lat: like.lat, lng: like.lng, status: 'sold', allowShipping: true, attributes: {}, views: 60 + ((n * 37) % 190),
        createdAt: at(-90), bumpedAt: at(-90), priceSince: at(-90), updatedAt: at(0), expiresAt: at(24 * 60),
      }).returning({ id: L.id });
      if (photos.length) await tx.insert(I).values(photos.map((p) => ({ ...p, listingId: sold!.id })));

      const [conv] = await tx.insert(C).values({ listingId: sold!.id, buyerId, sellerId, createdAt: at(-3), updatedAt: at(-2) }).returning({ id: C.id });
      await tx.insert(M).values([
        { conversationId: conv!.id, senderId: buyerId, body: s.ask, createdAt: at(-3), readAt: at(-2.9) },
        { conversationId: conv!.id, senderId: sellerId, body: s.answer, createdAt: at(-2), readAt: at(-1.9) },
      ]);

      const fee = serviceFee(s.price, 'cod');
      const shippingFee = shippingQuotes({ category: like.category, from: like.province, to: buyer.province })[0]?.fee ?? 0;
      const [order] = await tx.insert(O).values({
        code, listingId: sold!.id, buyerId, sellerId, status: 'completed', paymentMethod: 'cod', amount: s.price, shippingFee, deliveryMethod: shippingFee ? 'shipping' : 'meetup', serviceFee: fee,
        total: s.price + shippingFee + fee, shippingName: buyer.name, shippingPhone: buyer.phone, shippingAddress: `${15 + n * 6} Lê Lợi, ${buyer.district}, ${buyer.province}`,
        listingTitle: s.title, listingImage: photos[0]?.url ?? null, createdAt: at(0), updatedAt: at(52),
      }).returning({ id: O.id });
      await tx.insert(E).values([
        { orderId: order!.id, type: 'created', actor: 'buyer', createdAt: at(0) },
        { orderId: order!.id, type: 'shipped', actor: 'seller', createdAt: at(6) },
        { orderId: order!.id, type: 'completed', actor: 'buyer', createdAt: at(52) },
      ]);
      await tx.insert(R).values({ orderId: order!.id, reviewerId: buyerId, sellerId, rating: s.rating, comment: s.comment, listingTitle: s.title, createdAt: at(54) });
    });
  }
}

/**
 * Bản demo chạy lâu ngày thì mọi tin mẫu đều cũ. Khi còn ít tin trong 24 giờ, dàn lại giờ đăng
 * của tin mẫu ra khoảng một tuần gần đây và giữ nguyên thứ tự. Không đụng tới dữ liệu của người dùng thật.
 */
export async function keepDemoFresh() {
  const [recent] = await db.select({ n: sql<number>`count(*)::int` }).from(L).innerJoin(U, eq(U.id, L.sellerId))
    .where(and(eq(U.isDemo, true), eq(L.status, 'active'), sql`${L.bumpedAt} > now() - interval '24 hours'`));
  if (Number(recent?.n ?? 0) >= 6) return false;
  await db.transaction(async (tx) => {
    await tx.execute(sql`
      with ranked as (
        select l.id, power(row_number() over (order by l.bumped_at desc), 1.3) as h
        from listings l join users u on u.id = l.seller_id where u.is_demo and l.status = 'active'
      )
      update listings l set bumped_at = now() - r.h * interval '1 hour', created_at = now() - r.h * interval '1 hour',
        price_since = now() - r.h * interval '1 hour', updated_at = now() - r.h * interval '1 hour'
      from ranked r where r.id = l.id`);
    await tx.execute(sql`
      update questions q set created_at = l.created_at + (now() - l.created_at) * 0.4,
        answered_at = case when q.answer is null then null else l.created_at + (now() - l.created_at) * 0.6 end
      from listings l join users u on u.id = l.seller_id where l.id = q.listing_id and u.is_demo and l.status = 'active'`);
    await tx.execute(sql`
      with ranked as (
        select w.id, row_number() over (order by w.created_at desc) * 7 as h
        from wanted_posts w join users u on u.id = w.user_id where u.is_demo and w.status = 'open'
      )
      update wanted_posts w set created_at = now() - r.h * interval '1 hour' from ranked r where r.id = w.id`);
    await tx.execute(sql`update users set last_active_at = now() - random() * interval '5 hours' where is_demo and last_active_at < now() - interval '5 hours'`);
  });
  return true;
}
