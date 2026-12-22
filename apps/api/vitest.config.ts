import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test', PGLITE_DIR: 'memory://', DATABASE_URL: '', JWT_SECRET: 'test', CLOUDINARY_URL: '',
      // khoá giả để kiểm thử chữ ký VNPay và webhook chuyển khoản (không gọi ra ngoài)
      VNPAY_TMN_CODE: 'TESTTMN1', VNPAY_HASH_SECRET: 'TESTSECRETKEY1234567890', PUBLIC_API_URL: 'https://api.test',
      WEB_URL: 'https://web.test', VIETQR_BANK_ID: 'MB', VIETQR_ACCOUNT_NO: '0123456789', VIETQR_ACCOUNT_NAME: 'SANG TAY',
      BANK_WEBHOOK_KEY: 'test-webhook-key', GOOGLE_CLIENT_IDS: 'test-client.apps.googleusercontent.com', DEMO_PAYMENTS: 'false',
    },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
