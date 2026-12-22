import fs from 'node:fs';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { env } from '../env';
import * as schema from './schema';

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;
export { schema };

/**
 * DATABASE_URL có giá trị → Postgres thật (node-postgres) — Neon khi deploy, Docker khi dev.
 * Không có → PGlite: Postgres chạy bằng WASM ngay trong tiến trình Node, dữ liệu lưu ra file.
 * Nhờ vậy clone repo về là chạy được, không cần cài database.
 */
async function connect(): Promise<{ db: DB; driver: 'pg' | 'pglite'; close: () => Promise<void> }> {
  if (env.databaseUrl) {
    const { Pool } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    // Neon yêu cầu SSL (?sslmode=require trong chuỗi kết nối). Gói free tự ngủ khi rảnh → giữ pool nhỏ.
    const pool = new Pool({ connectionString: env.databaseUrl, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 15_000 });
    return { db: drizzle(pool, { schema }) as unknown as DB, driver: 'pg', close: () => pool.end() };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  if (!env.pgliteDir.startsWith('memory://')) fs.mkdirSync(env.pgliteDir, { recursive: true });
  const client = new PGlite(env.pgliteDir);
  return { db: drizzle(client, { schema }) as unknown as DB, driver: 'pglite', close: () => client.close() };
}

const conn = await connect();
export const db = conn.db;
export const dbDriver = conn.driver;
export const closeDb = conn.close;

export async function runMigrations() {
  if (dbDriver === 'pg') {
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    await migrate(db as never, { migrationsFolder: env.migrationsDir });
  } else {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    await migrate(db as never, { migrationsFolder: env.migrationsDir });
  }
}
