import { closeDb, dbDriver, runMigrations } from './index';

await runMigrations();
console.log(`✔ Đã chạy migration (${dbDriver})`);
await closeDb();
