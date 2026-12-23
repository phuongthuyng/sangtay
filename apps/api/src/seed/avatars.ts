/**
 * Tạo avatar chữ cái đầu tên cho người dùng mẫu (SVG → PNG).
 * Chạy lại: pnpm --filter @sangtay/api seed:avatars   (kết quả đã commit sẵn trong seed-assets/)
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../env';
import { USERS } from './data';

/** Nền cam nhạt, chữ cam: cùng kiểu với avatar chữ cái trên web và app */
function avatarSvg(name: string): string {
  const parts = name.trim().split(/\s+/);
  const initials = parts.slice(-2).map((p) => p[0]).join('').toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" fill="#fff1e8"/>
  <text x="128" y="128" dy="0.36em" text-anchor="middle" font-family="Be Vietnam Pro, Inter, DejaVu Sans, sans-serif" font-weight="700" font-size="92" fill="#e8430a">${initials}</text>
</svg>`;
}

export const avatarPath = (key: string) => `/uploads/seed/avatars/${key}.png`;

async function main() {
  const out = path.join(env.seedAssetsDir, 'avatars');
  fs.mkdirSync(out, { recursive: true });
  for (const u of USERS) {
    await sharp(Buffer.from(avatarSvg(u.name))).png().toFile(path.join(out, `${u.key}.png`));
  }
  console.log(`Đã tạo ${USERS.length} avatar trong ${out}`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) await main();
