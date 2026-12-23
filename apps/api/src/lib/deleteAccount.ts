import { MIN_WITHDRAWAL, formatMoney } from '@sangtay/shared';
import { and, eq, inArray, notInArray, or } from 'drizzle-orm';
import { db, schema } from '../db';
import { HttpError, notFound } from './http';

const {
  users: U, listings: L, orders: O, withdrawals: W, favorites: F, savedSearches: S, follows: FO, blocks: B, pushTokens: PT,
  notifications: N, passwordResets: PR, wantedPosts: WP, conversations: C, messages: M,
} = schema;

export const DELETED_NAME = 'Người dùng đã xoá';

/**
 * Gỡ thông tin cá nhân thay vì xoá dòng: người mua và người bán còn lại vẫn cần đơn hàng, đánh giá và tin nhắn của họ,
 * và kẻ lừa đảo không thể xoá bằng chứng bằng cách xoá tài khoản.
 */
export async function deleteAccount(userId: string) {
  await db.transaction(async (tx) => {
    const [u] = await tx.select().from(U).where(eq(U.id, userId)).for('update');
    if (!u || u.deletedAt) throw notFound('Tài khoản không tồn tại');
    if (u.role === 'admin') throw new HttpError(403, 'Tài khoản quản trị không tự xoá được');

    // ẩn tin trước khi đếm đơn: đặt mua cũng khoá dòng tin, nên không có đơn mới chen vào giữa
    await tx.update(L).set({ status: 'hidden', isPriority: false, priorityUntil: null, lat: null, lng: null, updatedAt: new Date() }).where(eq(L.sellerId, userId));
    const [order] = await tx.select({ code: O.code }).from(O)
      .where(and(or(eq(O.buyerId, userId), eq(O.sellerId, userId)), notInArray(O.status, ['completed', 'cancelled']))).limit(1);
    if (order) throw new HttpError(409, `Bạn còn đơn hàng ${order.code} chưa hoàn tất. Hãy hoàn tất hoặc huỷ đơn trước khi xoá tài khoản`);
    const [withdrawal] = await tx.select({ id: W.id }).from(W).where(and(eq(W.userId, userId), eq(W.status, 'pending'))).limit(1);
    if (withdrawal) throw new HttpError(409, 'Bạn còn yêu cầu rút tiền đang chờ xử lý');
    if (u.walletBalance >= MIN_WITHDRAWAL) throw new HttpError(409, `Ví của bạn còn ${formatMoney(u.walletBalance)}. Hãy rút tiền trước khi xoá tài khoản`);

    await tx.delete(F).where(eq(F.userId, userId));
    await tx.delete(S).where(eq(S.userId, userId));
    await tx.delete(FO).where(or(eq(FO.followerId, userId), eq(FO.sellerId, userId)));
    await tx.delete(B).where(or(eq(B.blockerId, userId), eq(B.blockedId, userId)));
    await tx.delete(PT).where(eq(PT.userId, userId));
    await tx.delete(N).where(eq(N.userId, userId));
    await tx.delete(PR).where(eq(PR.userId, userId));
    await tx.delete(WP).where(eq(WP.userId, userId));
    const chats = tx.select({ id: C.id }).from(C).where(or(eq(C.buyerId, userId), eq(C.sellerId, userId)));
    await tx.update(M).set({ meetupStatus: 'cancelled' }).where(and(inArray(M.conversationId, chats), inArray(M.meetupStatus, ['pending', 'accepted'])));
    await tx.update(U).set({
      name: DELETED_NAME, phone: null, email: null, passwordHash: null, googleId: null, avatarUrl: null, bio: null, province: null, district: null,
      verified: false, isShop: false, showPhone: false, verificationRequestedAt: null, deletedAt: new Date(), tokenVersion: u.tokenVersion + 1,
    }).where(eq(U.id, userId));
  });
}

/** Không cho liên hệ với tài khoản đã xoá */
export async function assertNotDeleted(...userIds: string[]) {
  const rows = await db.select({ deletedAt: U.deletedAt }).from(U).where(inArray(U.id, userIds));
  if (rows.some((r) => r.deletedAt)) throw new HttpError(409, 'Người này đã xoá tài khoản');
}
