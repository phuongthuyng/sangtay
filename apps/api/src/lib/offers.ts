import { and, desc, eq, gt } from 'drizzle-orm';
import { schema, type DB } from '../db';

const { conversations: C, messages: M } = schema;

/** Giá hai bên đã chốt trong chat và còn hạn; không bao giờ cao hơn giá đăng nếu người bán giảm giá sau đó */
export async function getAgreedPrice(tx: DB, listing: { id: string; price: number }, buyerId: string): Promise<number | null> {
  const [m] = await tx.select({ amount: M.offerAmount }).from(M).innerJoin(C, eq(C.id, M.conversationId))
    .where(and(eq(C.listingId, listing.id), eq(C.buyerId, buyerId), eq(M.type, 'offer'), eq(M.offerStatus, 'accepted'), gt(M.offerExpiresAt, new Date())))
    .orderBy(desc(M.createdAt)).limit(1);
  return m?.amount == null ? null : Math.min(m.amount, listing.price);
}
