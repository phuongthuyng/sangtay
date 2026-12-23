import { voucherDiscount, type Voucher } from '@sangtay/shared';
import { and, asc, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { db, schema, type DB } from '../db';
import { badRequest } from './http';

const { vouchers: V, orders: O } = schema;

const notExpired = () => or(isNull(V.expiresAt), gt(V.expiresAt, new Date()));

async function usedCodes(tx: DB, userId: string) {
  const rows = await tx.select({ code: O.voucherCode }).from(O)
    .where(and(eq(O.buyerId, userId), ne(O.status, 'cancelled'), sql`${O.voucherCode} is not null`));
  return new Set(rows.map((r) => r.code));
}

export async function listVouchers(userId: string): Promise<Voucher[]> {
  const [rows, used] = await Promise.all([
    db.select().from(V).where(notExpired()).orderBy(asc(V.minOrder)),
    usedCodes(db, userId),
  ]);
  return rows.map((v) => ({
    code: v.code, description: v.description, type: v.type, value: v.value, maxDiscount: v.maxDiscount,
    minOrder: v.minOrder, expiresAt: v.expiresAt?.toISOString() ?? null, used: used.has(v.code),
  }));
}

/** Kiểm tra mã trong transaction đặt hàng và trả về số tiền được giảm */
export async function applyVoucher(tx: DB, p: { code: string; userId: string; amount: number; shippingFee: number }) {
  // khoá dòng người mua để hai đơn đặt cùng lúc không dùng chung một mã
  await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, p.userId)).for('update');
  const [v] = await tx.select().from(V).where(and(eq(V.code, p.code), notExpired()));
  if (!v) throw badRequest('Mã giảm giá không tồn tại hoặc đã hết hạn', { voucherCode: 'Mã không hợp lệ' });
  if ((await usedCodes(tx, p.userId)).has(v.code)) throw badRequest('Bạn đã dùng mã giảm giá này', { voucherCode: 'Mã đã được dùng' });
  const discount = voucherDiscount(v, p.amount, p.shippingFee);
  if (discount <= 0) throw badRequest('Đơn hàng chưa đủ điều kiện dùng mã này', { voucherCode: v.description });
  return discount;
}
