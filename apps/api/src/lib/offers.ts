import { and, desc, eq } from 'drizzle-orm';
import { schema, type DB } from '../db';

const { conversations: C, messages: M } = schema;

/** Giá hai bên đã chốt qua trả giá trong chat; null khi chưa có đề nghị nào được đồng ý */
export async function getAgreedPrice(tx: DB, listingId: string, buyerId: string): Promise<number | null> {
  const [m] = await tx.select({ amount: M.offerAmount }).from(M).innerJoin(C, eq(C.id, M.conversationId))
    .where(and(eq(C.listingId, listingId), eq(C.buyerId, buyerId), eq(M.type, 'offer'), eq(M.offerStatus, 'accepted')))
    .orderBy(desc(M.createdAt)).limit(1);
  return m?.amount ?? null;
}
