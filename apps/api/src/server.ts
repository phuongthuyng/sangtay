import './instrument';
import http from 'node:http';
import { count } from 'drizzle-orm';
import { closeDb, db, dbDriver, runMigrations, schema } from './db';
import { env, features } from './env';
import { createApp } from './app';
import { storageDriver } from './lib/storage';
import { expirePromotions } from './lib/listings';
import { runOrderDeadlines, shipForDemoSellers } from './lib/orders';
import { notifyShipments } from './lib/shipments';
import { attachRealtime } from './realtime';
import { addPastSales, keepDemoFresh } from './seed/demo';

await runMigrations();

// SEED_ON_EMPTY=true: lần khởi động đầu tiên trên database trống (vd. Neon mới tạo) tự nạp dữ liệu mẫu — không cần chạy seed từ máy cá nhân
if (process.env.SEED_ON_EMPTY === 'true') {
  const [row] = await db.select({ n: count() }).from(schema.users);
  if (!row?.n) {
    console.log('Database trống → nạp dữ liệu mẫu…');
    const { seed } = await import('./seed/seed');
    await seed();
  }
}
await addPastSales().catch((e) => console.error('demo', e));

const server = http.createServer(createApp());
attachRealtime(server);
server.listen(env.port, () => {
  const f = Object.entries(features()).filter(([, on]) => on).map(([k]) => k).join(', ') || 'không';
  console.log(`🛒 Sang Tay API chạy tại http://localhost:${env.port} (DB: ${dbDriver}, ảnh: ${storageDriver}, tích hợp: ${f})`);
});

const sweep = () => void Promise.all([runOrderDeadlines(), expirePromotions(), keepDemoFresh(), notifyShipments(), shipForDemoSellers()]).catch((e) => console.error('sweep', e));
sweep();
const timer = setInterval(sweep, 5 * 60_000);

const shutdown = () => {
  clearInterval(timer);
  server.close(() => void closeDb().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
