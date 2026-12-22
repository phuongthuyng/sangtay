import { defineConfig } from 'tsup';

export default defineConfig({
  // đặt tất cả ở dist/ (cùng cấp) để env.ts tính đúng thư mục gốc
  entry: { server: 'src/server.ts', migrate: 'src/db/migrate.ts', seed: 'src/seed/seed.ts' },
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  // package dùng chung viết bằng TS → gộp vào bundle
  noExternal: ['@sangtay/shared'],
});
