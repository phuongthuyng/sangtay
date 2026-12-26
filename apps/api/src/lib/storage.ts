import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '../env';
import { badRequest } from './http';

/**
 * Lưu ảnh người dùng tải lên.
 * - Có CLOUDINARY_URL → đẩy lên Cloudinary (CDN, tự chọn định dạng/chất lượng f_auto,q_auto). Bắt buộc khi deploy
 *   trên Render/Railway vì ổ đĩa của các dịch vụ này bị xoá mỗi lần khởi động lại.
 * - Không có → ghi vào apps/api/uploads (chạy local).
 * Ảnh luôn được xoay đúng chiều (EXIF), thu về tối đa 1600px và nén JPEG trước khi lưu.
 */

interface CloudinaryConfig { cloudName: string; apiKey: string; apiSecret: string }

export function parseCloudinaryUrl(url: string): CloudinaryConfig | null {
  // hay dán nhầm cả "CLOUDINARY_URL=" hoặc dấu < > từ trang quản trị của Cloudinary
  const m = /^cloudinary:\/\/([^:/@]+):([^:/@]+)@([\w-]+)/.exec(url.replace(/^\s*CLOUDINARY_URL\s*=/, '').replace(/[<>"'\s]/g, ''));
  return m ? { apiKey: m[1]!, apiSecret: m[2]!, cloudName: m[3]! } : null;
}

const cloud = env.cloudinaryUrl ? parseCloudinaryUrl(env.cloudinaryUrl) : null;
if (env.cloudinaryUrl && !cloud) console.warn('⚠️  CLOUDINARY_URL không đúng định dạng cloudinary://key:secret@cloud_name');

export const storageMisconfigured = Boolean(env.cloudinaryUrl) && !cloud;
export const storageDriver = cloud ? 'cloudinary' : 'disk';

/** Chữ ký Cloudinary: sha1 của các tham số sắp xếp theo tên + api_secret */
export function cloudinarySignature(params: Record<string, string | number>, apiSecret: string) {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(toSign + apiSecret).digest('hex');
}

/** Chèn biến đổi f_auto,q_auto vào URL Cloudinary để CDN tự phục vụ WebP/AVIF cỡ nhỏ */
export const optimizeCloudinaryUrl = (url: string) =>
  url.includes('/image/upload/') && !url.includes('/f_auto') ? url.replace('/image/upload/', '/image/upload/f_auto,q_auto/') : url;

async function uploadToCloudinary(buf: Buffer, opts: { folder: string; publicId?: string }) {
  const c = cloud!;
  const params: Record<string, string | number> = { folder: opts.folder, timestamp: Math.floor(Date.now() / 1000) };
  if (opts.publicId) Object.assign(params, { public_id: opts.publicId, overwrite: 'false' });
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append('api_key', c.apiKey);
  form.append('signature', cloudinarySignature(params, c.apiSecret));
  form.append('file', new Blob([new Uint8Array(buf)], { type: 'image/jpeg' }), 'image.jpg');
  const r = await fetch(`https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`, { method: 'POST', body: form });
  const body = (await r.json()) as { secure_url?: string; error?: { message: string } };
  if (!r.ok || !body.secure_url) throw new Error(`Cloudinary: ${body.error?.message ?? r.status}`);
  return optimizeCloudinaryUrl(body.secure_url);
}

/** Tệp nhỏ vẫn có thể bung ra ảnh khổng lồ và làm hết bộ nhớ */
const MAX_PIXELS = 120_000_000;

export async function compressImage(input: Buffer, maxSize = 1600) {
  return sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

/** Nén + lưu một ảnh, trả về URL (tuyệt đối với Cloudinary, tương đối "/uploads/..." khi lưu đĩa) */
export async function saveImage(input: Buffer, opts: { folder?: string; publicId?: string; maxSize?: number } = {}) {
  const buf = await compressImage(input, opts.maxSize).catch(() => { throw badRequest('Ảnh bị hỏng hoặc định dạng không hỗ trợ'); });
  if (cloud) return uploadToCloudinary(buf, { folder: `${env.cloudinaryFolder}/${opts.folder ?? 'listings'}`, publicId: opts.publicId });
  const month = new Date().toISOString().slice(0, 7);
  const dir = path.join(env.uploadsDir, month);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}.jpg`;
  await fs.writeFile(path.join(dir, name), buf);
  return `/uploads/${month}/${name}`;
}
