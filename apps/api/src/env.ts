import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = (v: string | undefined, fallback = '') => (v || fallback).split(',').map((s) => s.trim()).filter(Boolean);
const str = (v: string | undefined) => (v ?? '').trim();

/** Khoá mặc định nằm công khai trong repo: dùng nó ở production thì ai cũng tự ký được phiên đăng nhập */
export function jwtSecret(source: NodeJS.ProcessEnv = process.env) {
  if (source.JWT_SECRET) return source.JWT_SECRET;
  if (source.NODE_ENV === 'production') throw new Error('Thiếu JWT_SECRET');
  return 'dev-secret-sangtay';
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  /** URL công khai của API (Render) — dùng cho link ảnh, return URL của VNPay */
  publicUrl: str(process.env.PUBLIC_API_URL) || `http://localhost:${process.env.PORT ?? 4000}`,
  /** URL website (Vercel) — dùng cho link trong email, redirect sau thanh toán */
  webUrl: str(process.env.WEB_URL) || 'http://localhost:5173',

  /** Neon/Postgres. Bỏ trống → PGlite (Postgres nhúng) */
  databaseUrl: process.env.DATABASE_URL || '',
  /** Thư mục dữ liệu PGlite khi không có DATABASE_URL. "memory://" dùng cho test */
  pgliteDir: process.env.PGLITE_DIR || path.join(root, 'data', 'pglite'),
  jwtSecret: jwtSecret(),
  corsOrigins: list(process.env.CORS_ORIGINS, 'http://localhost:5173'),
  uploadsDir: path.join(root, 'uploads'),
  seedAssetsDir: path.join(root, 'seed-assets'),
  migrationsDir: path.join(root, 'src', 'db', 'migrations'),

  /** cloudinary://<api_key>:<api_secret>@<cloud_name> — bỏ trống → lưu ảnh ra ổ đĩa */
  cloudinaryUrl: str(process.env.CLOUDINARY_URL),
  cloudinaryFolder: str(process.env.CLOUDINARY_FOLDER) || 'sangtay',

  /** Resend — gửi email. Bỏ trống → in nội dung email ra console */
  resendApiKey: str(process.env.RESEND_API_KEY),
  mailFrom: str(process.env.MAIL_FROM) || 'Sang Tay <onboarding@resend.dev>',

  /** Sentry DSN của API */
  sentryDsn: str(process.env.SENTRY_DSN),

  /** Các OAuth client ID của Google được chấp nhận, ngăn cách bằng dấu phẩy */
  googleClientIds: list(process.env.GOOGLE_CLIENT_IDS),

  /** VNPay sandbox: https://sandbox.vnpayment.vn/devreg */
  vnpay: {
    tmnCode: str(process.env.VNPAY_TMN_CODE),
    hashSecret: str(process.env.VNPAY_HASH_SECRET),
    payUrl: str(process.env.VNPAY_URL) || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  },

  /** Tài khoản nhận chuyển khoản (VietQR). bankId: mã BIN hoặc tên viết tắt (VCB, MB, TCB, ...) */
  vietqr: {
    bankId: str(process.env.VIETQR_BANK_ID),
    accountNo: str(process.env.VIETQR_ACCOUNT_NO),
    accountName: str(process.env.VIETQR_ACCOUNT_NAME),
    template: str(process.env.VIETQR_TEMPLATE) || 'compact2',
  },
  /** Khoá bí mật cho webhook đối soát chuyển khoản (SePay/Casso) */
  bankWebhookKey: str(process.env.BANK_WEBHOOK_KEY),

  /** Goong REST API key (geocode, autocomplete) */
  goongApiKey: str(process.env.GOONG_API_KEY),

  /** Bật nút "Giả lập đã thanh toán". Mặc định bật khi chưa cấu hình VNPay/VietQR */
  demoPayments: process.env.DEMO_PAYMENTS ? process.env.DEMO_PAYMENTS === 'true' : undefined,
};

export const features = () => {
  const vnpay = Boolean(env.vnpay.tmnCode && env.vnpay.hashSecret);
  const vietqr = Boolean(env.vietqr.bankId && env.vietqr.accountNo);
  return {
    vnpay,
    vietqr,
    google: env.googleClientIds.length > 0,
    email: Boolean(env.resendApiKey),
    goong: Boolean(env.goongApiKey),
    demoPayments: env.demoPayments ?? !(vnpay && vietqr),
  };
};
