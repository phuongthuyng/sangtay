/**
 * Nạp dữ liệu mẫu: pnpm db:seed
 * Xoá sạch dữ liệu cũ rồi tạo lại người dùng, tin đăng, ảnh, hội thoại, đơn hàng, đánh giá, tin đã lưu.
 * Tài khoản demo: 0909000001 / sangtay123
 */
import fs from 'node:fs';
import path from 'node:path';
import { districtCoords, ORDER_DEADLINE_HOURS, removeDiacritics, serviceFee, shippingQuotes, slugify } from '@sangtay/shared';
import { eq, sql } from 'drizzle-orm';
import { env } from '../env';
import { hashPassword } from '../lib/auth';
import { fuzz } from '../lib/goong';
import { hoursFromNow } from '../lib/orders';
import { saveImage, storageDriver } from '../lib/storage';
import { closeDb, db, dbDriver, runMigrations, schema } from '../db';
import { CONVERSATIONS, DEMO_PASSWORD, EXTRA_REVIEWS, LISTINGS, ORDERS, QUESTIONS, USERS, WANTED } from './data';
import { addPastSales } from './demo';
import { avatarPath } from './avatars';

/** Tin mẫu không hết hạn, để trang demo luôn có dữ liệu */
const DEMO_HOURS = 5 * 365 * 24;

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

/** Ảnh của tin thứ i: mọi file seed-assets/listings/NN-*.jpg (ảnh thật từ Wikimedia Commons / Unsplash, xem CREDITS.txt) */
function listingPhotos(i: number) {
  const prefix = `${String(i).padStart(2, '0')}-`;
  return fs.readdirSync(path.join(env.seedAssetsDir, 'listings')).filter((f) => f.startsWith(prefix) && f.endsWith('.jpg')).sort();
}

/**
 * Khi đã cấu hình Cloudinary (bản deploy), đẩy ảnh mẫu lên CDN với public_id cố định — chạy seed lại không tải trùng.
 * Chạy local: phục vụ thẳng từ thư mục seed-assets qua /uploads/seed.
 */
async function seedImageUrl(rel: string) {
  if (storageDriver !== 'cloudinary' || env.isTest) return `/uploads/seed/${rel}`;
  const buf = fs.readFileSync(path.join(env.seedAssetsDir, rel));
  return saveImage(buf, { folder: 'seed', publicId: rel.replace(/\.\w+$/, '').replace(/\//g, '-'), maxSize: 1280 });
}

/** Lệch nhẹ toạ độ quanh tâm quận để các tin không chồng lên nhau trên bản đồ */
const jitter = (seedN: number) => ((Math.sin(seedN * 12.9898) * 43758.5453) % 1) * 0.02;

export async function seed({ quiet = false } = {}) {
  await runMigrations();
  await db.execute(sql`truncate table reports, notifications, follows, payment_events, password_resets, reviews, orders, messages, conversations, favorites, listing_images, listings, users restart identity cascade`);

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const userIds: Record<string, string> = {};
  for (const u of USERS) {
    const [row] = await db.insert(schema.users).values({
      name: u.name, phone: u.phone, email: u.email ?? null, passwordHash, avatarUrl: await seedImageUrl(avatarPath(u.key).replace('/uploads/seed/', '')), bio: u.bio ?? null,
      province: u.province, district: u.district, verified: u.verified ?? false, isShop: u.isShop ?? false,
      walletBalance: u.key === 'anh' ? 50_000_000 : 2_000_000,
      isDemo: true, createdAt: hoursAgo(u.joinedDaysAgo * 24), lastActiveAt: minutesAgo(Math.floor(Math.random() * 300)),
    }).returning({ id: schema.users.id, balance: schema.users.walletBalance });
    userIds[u.key] = row!.id;
    await db.insert(schema.walletTransactions).values({ userId: row!.id, type: 'opening', amount: row!.balance, balanceAfter: row!.balance, note: 'Số dư ban đầu' });
  }

  const listingIds: string[] = [];
  for (const [i, l] of LISTINGS.entries()) {
    const seller = USERS.find((u) => u.key === l.seller)!;
    const created = hoursAgo(l.hoursAgo);
    const attrs = l.attrs ?? {};
    const district = l.district ?? seller.district;
    const center = districtCoords(seller.province, district);
    const [row] = await db.insert(schema.listings).values({
      sellerId: userIds[l.seller]!, title: l.title, slug: slugify(l.title), description: l.desc,
      searchText: removeDiacritics([l.title, l.desc, ...Object.values(attrs)].join(' ')).toLowerCase(),
      price: l.price, negotiable: l.negotiable ?? l.price >= 5_000_000, category: l.category, condition: l.condition,
      province: seller.province, district, status: l.status ?? 'active',
      ...(center ? fuzz({ lat: center.lat + jitter(i + 1), lng: center.lng + jitter(i + 101) }) : {}),
      isPriority: l.priority ?? false, allowShipping: l.shipping ?? false, attributes: attrs, views: l.views ?? 0,
      oldPrice: l.oldPrice ?? null, createdAt: created, bumpedAt: created, priceSince: created, updatedAt: created, expiresAt: hoursFromNow(DEMO_HOURS),
    }).returning({ id: schema.listings.id });
    listingIds.push(row!.id);
    const photos = listingPhotos(i);
    const urls = await Promise.all(photos.map((f) => seedImageUrl(`listings/${f}`)));
    if (urls.length) await db.insert(schema.listingImages).values(urls.map((url, n) => ({ listingId: row!.id, url, position: n })));
  }

  for (const c of CONVERSATIONS) {
    const l = LISTINGS[c.listing]!;
    const [conv] = await db.insert(schema.conversations).values({
      listingId: listingIds[c.listing]!, buyerId: userIds[c.buyer]!, sellerId: userIds[l.seller]!,
      createdAt: minutesAgo(c.messages[0]![2]), updatedAt: minutesAgo(c.messages.at(-1)![2]),
    }).returning({ id: schema.conversations.id });
    for (const [who, body, mins] of c.messages) {
      const isLast = mins === c.messages.at(-1)![2];
      await db.insert(schema.messages).values({
        conversationId: conv!.id, senderId: userIds[who === 'b' ? c.buyer : l.seller]!, body, createdAt: minutesAgo(mins),
        // tin cuối cùng của người bán gửi cho tài khoản demo để trống "đã đọc" → hiện badge chưa đọc
        readAt: isLast && who === 's' && c.buyer === 'anh' ? null : minutesAgo(mins - 1),
      });
    }
  }

  for (const [n, o] of ORDERS.entries()) {
    const l = LISTINGS[o.listing]!;
    const buyer = USERS.find((u) => u.key === o.buyer)!;
    const fee = serviceFee(l.price, o.method);
    const seller = USERS.find((u) => u.key === l.seller)!;
    const shippingFee = shippingQuotes({ category: l.category, from: seller.province, to: buyer.province })[0]?.fee ?? 0;
    const open = o.status !== 'completed';
    const [order] = await db.insert(schema.orders).values({
      code: `ST${String(24_000_000 + n * 137)}`, listingId: listingIds[o.listing]!, buyerId: userIds[o.buyer]!,
      sellerId: userIds[l.seller]!, status: o.status, paymentMethod: o.method, amount: l.price, shippingFee,
      deliveryMethod: shippingFee ? 'shipping' : 'meetup',
      serviceFee: fee, total: l.price + shippingFee + fee, shippingName: buyer.name, shippingPhone: buyer.phone,
      shippingAddress: `${12 + n * 7} Nguyễn Thị Thập, ${buyer.district}, ${buyer.province}`, createdAt: hoursAgo(o.hoursAgo),
      paidAt: o.method === 'cod' ? null : hoursAgo(o.hoursAgo - 0.1), paymentRef: o.method === 'vnpay' ? `1456${7890 + n}` : null,
      listingTitle: l.title, listingImage: await seedImageUrl(`listings/${listingPhotos(o.listing)[0]}`), deadlineAt: open ? hoursFromNow(ORDER_DEADLINE_HOURS.confirm) : null,
    }).returning({ id: schema.orders.id });
    if (open) await db.update(schema.listings).set({ status: 'reserved' }).where(eq(schema.listings.id, listingIds[o.listing]!));
    await db.insert(schema.orderEvents).values([
      { orderId: order!.id, type: 'created' as const, actor: 'buyer' as const, createdAt: hoursAgo(o.hoursAgo) },
      ...(o.method === 'cod' ? [] : [{ orderId: order!.id, type: 'paid' as const, actor: 'buyer' as const, createdAt: hoursAgo(o.hoursAgo - 0.1) }]),
      ...(o.status === 'paid' ? [] : [{ orderId: order!.id, type: 'shipped' as const, actor: 'seller' as const, createdAt: hoursAgo(o.hoursAgo - 20) }]),
      ...(o.status === 'completed' ? [{ orderId: order!.id, type: 'completed' as const, actor: 'buyer' as const, createdAt: hoursAgo(o.hoursAgo - 47) }] : []),
    ]);
    if (o.review) {
      await db.insert(schema.reviews).values({
        orderId: order!.id, reviewerId: userIds[o.buyer]!, sellerId: userIds[l.seller]!, rating: o.review[0],
        comment: o.review[1], listingTitle: l.title, createdAt: hoursAgo(o.hoursAgo - 48),
      });
    }
  }

  for (const [reviewer, seller, rating, comment, days] of EXTRA_REVIEWS) {
    await db.insert(schema.reviews).values({
      reviewerId: userIds[reviewer]!, sellerId: userIds[seller]!, rating, comment, createdAt: hoursAgo(days * 24),
    });
  }

  for (const [follower, seller] of [['anh', 'hung'], ['khoa', 'hung'], ['vy', 'hung'], ['lan', 'mai'], ['khoa', 'anh'], ['vy', 'anh'], ['son', 'tuan']]) {
    await db.insert(schema.follows).values({ followerId: userIds[follower!]!, sellerId: userIds[seller!]! });
  }

  for (const [asker, title, body, answer, hours] of QUESTIONS) {
    await db.insert(schema.questions).values({
      listingId: listingIds[LISTINGS.findIndex((l) => l.title === title)]!, askerId: userIds[asker]!, body, answer, createdAt: hoursAgo(hours), answeredAt: answer ? hoursAgo(hours - 0.7) : null,
    });
  }

  for (const [who, title, description, category, maxPrice, hours] of WANTED) {
    const u = USERS.find((x) => x.key === who)!;
    await db.insert(schema.wantedPosts).values({
      userId: userIds[who]!, title, description, category, maxPrice, province: u.province, district: u.district, createdAt: hoursAgo(hours), expiresAt: hoursFromNow(DEMO_HOURS),
    });
  }

  await addPastSales();

  // tài khoản demo đã lưu vài tin
  for (const idx of [5, 13, 18, 31, 39]) {
    await db.insert(schema.favorites).values({ userId: userIds.anh!, listingId: listingIds[idx]! });
  }

  if (!quiet) {
    console.log(`✔ Seed xong (${dbDriver}): ${USERS.length} người dùng, ${LISTINGS.length} tin, ${CONVERSATIONS.length} hội thoại, ${ORDERS.length} đơn hàng`);
    console.log(`  Đăng nhập demo: ${USERS[0]!.phone} / ${DEMO_PASSWORD}`);
  }
  return { userIds, listingIds };
}

if (/seed\.(ts|js)$/.test(process.argv[1] ?? '')) {
  await seed();
  await closeDb();
}
