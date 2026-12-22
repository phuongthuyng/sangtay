/**
 * Sinh ảnh minh hoạ sản phẩm (JPG) và avatar (PNG) cho dữ liệu mẫu.
 * Ảnh được vẽ bằng SVG (icon Lucide + nền gradient theo danh mục) rồi xuất bằng sharp,
 * nên web lẫn app (React Native không hiển thị SVG từ URL) đều dùng được.
 *
 * Chỉ dùng cho tin chưa có ảnh thật (xem seed-assets/CREDITS.md) — tin đã có ảnh thật được bỏ qua.
 * Chạy lại: pnpm --filter @sangtay/api seed:images   (kết quả đã commit sẵn trong seed-assets/)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { categoryBySlug } from '@sangtay/shared';
import { env } from '../env';
import { LISTINGS, USERS } from './data';

const require = createRequire(import.meta.url);
const iconsDir = path.join(path.dirname(require.resolve('lucide-static/package.json')), 'icons');

function iconInner(name: string): string {
  const svg = fs.readFileSync(path.join(iconsDir, `${name}.svg`), 'utf8');
  return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, t: number) => toHex(hex(a).map((x, i) => x + (hex(b)[i]! - x) * t));

function productSvg(icon: string, tint: [string, string], variant: number, seed: number): string {
  const W = 800, H = 600;
  const ink = mix(tint[1], '#141925', 0.62);
  const accent = mix(tint[1], '#ff5a1f', 0.35);
  const surface = mix(tint[0], '#ffffff', 0.35);
  // bố cục khác nhau cho ảnh thứ 1, 2, 3 của cùng tin
  const comps = [
    { size: 330, x: 400, y: 280, rot: 0 },
    { size: 420, x: 430, y: 300, rot: -8 },
    { size: 250, x: 330, y: 300, rot: 6 },
  ];
  const c = comps[variant % comps.length]!;
  const s = c.size / 24;
  const hue = (seed * 37) % 60 - 30; // lệch sáng nhẹ giữa các tin
  const bgTop = mix(tint[0], '#ffffff', 0.25 + (hue > 0 ? 0.1 : 0));
  const inner = iconInner(icon);
  const obj = (stroke: string, width: number, extra = '') =>
    `<g transform="translate(${c.x} ${c.y}) rotate(${c.rot}) scale(${s}) translate(-12 -12)" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bgTop}"/><stop offset="1" stop-color="${tint[1]}"/></linearGradient>
    <radialGradient id="light" cx="0.3" cy="0.2" r="0.8"><stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <linearGradient id="table" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${surface}" stop-opacity="0.9"/><stop offset="1" stop-color="${tint[1]}" stop-opacity="0.9"/></linearGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="${ink}" flood-opacity="0.18"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#light)"/>
  <path d="M0 ${H * 0.7} Q ${W / 2} ${H * 0.64} ${W} ${H * 0.7} L ${W} ${H} L 0 ${H} Z" fill="url(#table)"/>
  <ellipse cx="${c.x}" cy="${c.y + c.size * 0.52}" rx="${c.size * 0.48}" ry="${c.size * 0.07}" fill="${ink}" opacity="0.22" filter="url(#blur)"/>
  <circle cx="${c.x + c.size * 0.42}" cy="${c.y - c.size * 0.38}" r="${c.size * 0.06}" fill="${accent}" opacity="0.55"/>
  ${obj('#ffffff', 3.2, 'opacity="0.85"')}
  <g filter="url(#soft)">${obj(ink, 1.35)}</g>
</svg>`;
}

function avatarSvg(name: string, color: string): string {
  const parts = name.trim().split(/\s+/);
  const initials = (parts.length > 1 ? parts[parts.length - 2]![0]! + parts[parts.length - 1]![0]! : parts[0]!.slice(0, 2)).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(color, '#ffffff', 0.15)}"/><stop offset="1" stop-color="${mix(color, '#141925', 0.2)}"/></linearGradient></defs>
  <rect width="256" height="256" fill="url(#g)"/>
  <text x="128" y="128" dy="0.36em" text-anchor="middle" font-family="Inter, DejaVu Sans, sans-serif" font-weight="700" font-size="100" fill="#ffffff">${initials}</text>
</svg>`;
}

export const listingImagePath = (i: number, n: number) => `/uploads/seed/listings/${String(i).padStart(2, '0')}-${n + 1}.jpg`;
export const avatarPath = (key: string) => `/uploads/seed/avatars/${key}.png`;

async function main() {
  const out = env.seedAssetsDir;
  fs.mkdirSync(path.join(out, 'listings'), { recursive: true });
  fs.mkdirSync(path.join(out, 'avatars'), { recursive: true });
  let count = 0;
  const existing = fs.readdirSync(path.join(out, 'listings'));
  for (const [i, l] of LISTINGS.entries()) {
    if (existing.some((f) => f.startsWith(`${String(i).padStart(2, '0')}-`))) continue;
    const cat = categoryBySlug(l.category)!;
    for (const [n, icon] of l.icons.entries()) {
      const file = path.join(out, listingImagePath(i, n).replace('/uploads/seed/', ''));
      await sharp(Buffer.from(productSvg(icon, cat.tint, n, i))).jpeg({ quality: 84, mozjpeg: true }).toFile(file);
      count++;
    }
  }
  for (const u of USERS) {
    await sharp(Buffer.from(avatarSvg(u.name, u.avatarColor))).png().toFile(path.join(out, 'avatars', `${u.key}.png`));
  }
  console.log(`✔ Đã tạo ${count} ảnh sản phẩm và ${USERS.length} avatar trong ${out}`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) await main();
