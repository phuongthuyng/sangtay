import { and, eq, or } from 'drizzle-orm';
import { db, schema, type DB } from '../db';
import { forbidden } from './http';

const { blocks: B } = schema;

/** Một bên đã chặn thì cả hai đều không nhắn tin hay đặt mua của nhau được */
export async function assertNotBlocked(a: string, b: string, tx: DB = db) {
  const [row] = await tx.select({ id: B.blockerId }).from(B)
    .where(or(and(eq(B.blockerId, a), eq(B.blockedId, b)), and(eq(B.blockerId, b), eq(B.blockedId, a)))).limit(1);
  if (row) throw forbidden('Bạn không thể liên hệ với người này');
}
