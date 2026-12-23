import { formatPrice, type Wallet, type WalletTransaction } from '@sangtay/shared';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, schema, type DB } from '../db';
import { HttpError } from './http';
import { iso } from './queries';

const { users: U, orders: O, walletTransactions: WT, withdrawals: W } = schema;

/**
 * Cộng/trừ ví và ghi sổ trong cùng transaction của nghiệp vụ gọi nó.
 * Điều kiện số dư nằm trong UPDATE nên hai lần trừ cùng lúc không thể làm ví âm.
 */
export async function moveMoney(tx: DB, p: { userId: string; type: WalletTransaction['type']; amount: number; note: string; orderId?: string }) {
  if (p.amount === 0) return;
  const [u] = await tx.update(U).set({ walletBalance: sql`${U.walletBalance} + ${p.amount}` })
    .where(and(eq(U.id, p.userId), sql`${U.walletBalance} + ${p.amount} >= 0`)).returning({ balance: U.walletBalance });
  if (!u) throw new HttpError(409, 'Số dư ví không đủ');
  await tx.insert(WT).values({ userId: p.userId, type: p.type, amount: p.amount, balanceAfter: u.balance, note: p.note, orderId: p.orderId ?? null });
}

export async function getWallet(userId: string): Promise<Wallet> {
  const [[u], transactions, withdrawals, [held]] = await Promise.all([
    db.select({ balance: U.walletBalance }).from(U).where(eq(U.id, userId)),
    db.select().from(WT).where(eq(WT.userId, userId)).orderBy(desc(WT.createdAt)).limit(100),
    db.select().from(W).where(eq(W.userId, userId)).orderBy(desc(W.createdAt)).limit(50),
    db.select({ sum: sql<string>`coalesce(sum(${O.amount} + ${O.shippingFee}), 0)` }).from(O)
      .where(and(eq(O.sellerId, userId), ne(O.paymentMethod, 'cod'), inArray(O.status, ['paid', 'shipping', 'disputed']))),
  ]);
  return {
    balance: u?.balance ?? 0,
    held: Number(held?.sum ?? 0),
    transactions: transactions.map((t) => ({ id: t.id, type: t.type, amount: t.amount, balanceAfter: t.balanceAfter, note: t.note, orderId: t.orderId, createdAt: iso(t.createdAt) })),
    withdrawals: withdrawals.map((w) => ({ id: w.id, amount: w.amount, bankName: w.bankName, accountNo: w.accountNo, accountName: w.accountName, status: w.status, createdAt: iso(w.createdAt) })),
  };
}

/** Trừ tiền ngay khi yêu cầu để số dư không bị tiêu hai lần trong lúc chờ duyệt */
export async function requestWithdrawal(userId: string, p: { amount: number; bankName: string; accountNo: string; accountName: string }) {
  await db.transaction(async (tx) => {
    await moveMoney(tx, { userId, type: 'withdrawal', amount: -p.amount, note: `Rút ${formatPrice(p.amount)} về ${p.bankName} ••${p.accountNo.slice(-4)}` });
    await tx.insert(W).values({ userId, ...p });
  });
}
