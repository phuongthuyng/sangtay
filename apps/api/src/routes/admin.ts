import { adminApprovalSchema, adminDisputeSchema, adminReportSchema, formatMoney, REPORT_REASONS, type AdminQueue } from '@sangtay/shared';
import { and, asc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { Router } from 'express';
import { db, schema } from '../db';
import { requireAdmin, requireAuth } from '../lib/auth';
import { HttpError, notFound, param, parse } from '../lib/http';
import { notify } from '../lib/notify';
import { resolveDispute } from '../lib/orders';
import { activeOnly, iso } from '../lib/queries';
import { moveMoney } from '../lib/wallet';
import { disconnectUser } from '../realtime';

const { users: U, listings: L, listingImages: LI, orders: O, disputes: D, reports: R, withdrawals: W } = schema;
export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

const uuidParam = (req: Parameters<typeof param>[0]) => {
  const id = param(req, 'id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Không tìm thấy');
  return id;
};

const Buyer = alias(U, 'buyer');
const Seller = alias(U, 'seller');
const person = (t: typeof U | typeof Buyer | typeof Seller) => ({ id: t.id, name: t.name, avatarUrl: t.avatarUrl });
const sellerId = sql.raw('"seller"."id"');
const reportCount = sql<number>`(select count(*)::int from reports x where x.reported_user_id = ${sellerId})`;

/** Mọi việc đang chờ quản trị viên xử lý, cũ nhất trước */
adminRouter.get('/queue', async (_req, res) => {
  const [reports, disputes, withdrawals, verifications, [stats]] = await Promise.all([
    db.select({
      r: R, reporter: person(Buyer), reported: { ...person(Seller), reportCount },
      listing: { id: L.id, slug: L.slug, title: L.title, status: L.status, image: sql<string | null>`(select url from ${LI} li where li.listing_id = ${L.id} order by li.position limit 1)` },
    }).from(R).innerJoin(Buyer, eq(Buyer.id, R.reporterId)).innerJoin(Seller, eq(Seller.id, R.reportedUserId)).leftJoin(L, eq(L.id, R.listingId))
      .where(isNull(R.resolvedAt)).orderBy(asc(R.createdAt)).limit(100),
    db.select({ d: D, o: O, buyer: person(Buyer), seller: person(Seller) }).from(D).innerJoin(O, eq(O.id, D.orderId))
      .innerJoin(Buyer, eq(Buyer.id, O.buyerId)).innerJoin(Seller, eq(Seller.id, O.sellerId)).where(eq(D.status, 'escalated')).orderBy(asc(D.createdAt)),
    db.select({ w: W, user: person(U) }).from(W).innerJoin(U, eq(U.id, W.userId)).where(eq(W.status, 'pending')).orderBy(asc(W.createdAt)),
    db.select({
      u: Seller, reportCount,
      sold: sql<number>`(select count(*)::int from listings l where l.seller_id = ${sellerId} and l.status = 'sold')`,
      rating: sql<number>`coalesce((select avg(rating)::float from reviews r where r.seller_id = ${sellerId}), 0)`,
    }).from(Seller).where(and(isNotNull(Seller.verificationRequestedAt), eq(Seller.verified, false))).orderBy(asc(Seller.verificationRequestedAt)),
    db.select({
      users: sql<number>`(select count(*)::int from ${U})`,
      active: sql<number>`(select count(*)::int from ${L} where ${activeOnly()})`,
      open: sql<number>`(select count(*)::int from ${O} where ${inArray(O.status, ['pending_payment', 'paid', 'shipping', 'disputed'])})`,
      held: sql<string>`(select coalesce(sum(${O.total}), 0) from ${O} where ${inArray(O.status, ['paid', 'shipping', 'disputed'])} and ${O.paymentMethod} <> 'cod')`,
    }).from(sql`(select 1) as one`),
  ]);
  const out: AdminQueue = {
    stats: { users: stats!.users, activeListings: stats!.active, openOrders: stats!.open, heldAmount: Number(stats!.held) },
    reports: reports.map(({ r, reporter, reported, listing }) => ({ id: r.id, reason: r.reason, detail: r.detail, createdAt: iso(r.createdAt), reporter, reported, listing: listing?.id ? listing : null })),
    disputes: disputes.map(({ d, o, buyer, seller }) => ({
      orderId: o.id, code: o.code, title: o.listingTitle, image: o.listingImage, total: o.total, trackingCode: o.trackingCode, buyer, seller,
      reason: d.reason, detail: d.detail, images: d.images, sellerReply: d.sellerReply, status: d.status, createdAt: iso(d.createdAt),
    })),
    withdrawals: withdrawals.map(({ w, user }) => ({ id: w.id, amount: w.amount, bankName: w.bankName, accountNo: w.accountNo, accountName: w.accountName, status: w.status, createdAt: iso(w.createdAt), user })),
    verifications: verifications.map(({ u, sold, rating, reportCount: n }) => ({
      user: { id: u.id, name: u.name, avatarUrl: u.avatarUrl }, phone: u.phone, email: u.email, joinedAt: iso(u.createdAt), requestedAt: iso(u.verificationRequestedAt!),
      soldCount: sold, ratingAvg: Math.round(rating * 10) / 10, reportCount: n,
    })),
  };
  res.json(out);
});

adminRouter.post('/reports/:id', async (req, res) => {
  const { action } = parse(adminReportSchema, req.body);
  const [r] = await db.select().from(R).where(and(eq(R.id, uuidParam(req)), isNull(R.resolvedAt)));
  if (!r) throw new HttpError(409, 'Tố cáo này đã được xử lý');
  if (action === 'remove' && !r.listingId) throw new HttpError(409, 'Tố cáo này không gắn với tin đăng');
  const reason = REPORT_REASONS.find((x) => x.value === r.reason)?.label ?? 'Vi phạm quy chế';
  await db.transaction(async (tx) => {
    const resolved = { resolvedAt: new Date(), resolution: action === 'dismiss' ? 'dismissed' as const : action === 'remove' ? 'removed' as const : 'banned' as const };
    const same = action === 'dismiss' ? eq(R.id, r.id) : action === 'remove' ? eq(R.listingId, r.listingId!) : eq(R.reportedUserId, r.reportedUserId);
    await tx.update(R).set(resolved).where(and(same, isNull(R.resolvedAt)));
    // tin đang có đơn vẫn giữ trạng thái để đơn chạy tiếp theo đúng hạn
    if (action !== 'dismiss') {
      const target = action === 'remove' ? eq(L.id, r.listingId!) : eq(L.sellerId, r.reportedUserId);
      await tx.update(L).set({ removedReason: reason }).where(target);
      await tx.update(L).set({ status: 'hidden' }).where(and(target, eq(L.status, 'active')));
    }
    if (action === 'ban') await tx.update(U).set({ bannedAt: new Date() }).where(eq(U.id, r.reportedUserId));
  });
  if (action === 'ban') disconnectUser(r.reportedUserId);
  if (action === 'remove') {
    const [l] = await db.select({ title: L.title }).from(L).where(eq(L.id, r.listingId!));
    void notify([r.reportedUserId], { type: 'account', title: 'Tin đăng của bạn đã bị gỡ', body: `${l?.title}. Lý do: ${reason}`, link: '/quy-che' });
  }
  res.json({ ok: true });
});

adminRouter.post('/disputes/:id', async (req, res) => {
  await resolveDispute(uuidParam(req), { ...parse(adminDisputeSchema, req.body), adminId: req.user!.id });
  res.json({ ok: true });
});

adminRouter.post('/withdrawals/:id', async (req, res) => {
  const { approve } = parse(adminApprovalSchema, req.body);
  const id = uuidParam(req);
  const w = await db.transaction(async (tx) => {
    const [row] = await tx.update(W).set({ status: approve ? 'paid' : 'rejected', resolvedAt: new Date() }).where(and(eq(W.id, id), eq(W.status, 'pending'))).returning();
    if (!row) throw new HttpError(409, 'Yêu cầu này đã được xử lý');
    if (!approve) await moveMoney(tx, { userId: row.userId, type: 'withdrawal_returned', amount: row.amount, note: 'Yêu cầu rút tiền bị từ chối' });
    return row;
  });
  void notify([w.userId], {
    type: 'wallet', link: '/vi', title: approve ? 'Đã chuyển tiền về ngân hàng' : 'Yêu cầu rút tiền bị từ chối',
    body: approve ? `${formatMoney(w.amount)} đã được chuyển tới ${w.bankName} ••${w.accountNo.slice(-4)}` : `${formatMoney(w.amount)} đã trả lại ví. Hãy kiểm tra thông tin tài khoản nhận.`,
  });
  res.json({ ok: true });
});

adminRouter.post('/verifications/:id', async (req, res) => {
  const { approve } = parse(adminApprovalSchema, req.body);
  const [u] = await db.update(U).set({ verified: approve, verificationRequestedAt: null })
    .where(and(eq(U.id, uuidParam(req)), isNotNull(U.verificationRequestedAt), eq(U.verified, false))).returning({ id: U.id });
  if (!u) throw new HttpError(409, 'Yêu cầu này đã được xử lý');
  void notify([u.id], {
    type: 'account', link: '/tai-khoan', title: approve ? 'Tài khoản đã được xác thực' : 'Chưa thể xác thực tài khoản',
    body: approve ? 'Tin của bạn giờ có dấu xác thực và nằm trong bộ lọc “Người bán xác thực”.' : 'Hãy hoàn thiện hồ sơ, bán thêm vài món rồi gửi lại yêu cầu.',
  });
  res.json({ ok: true });
});
