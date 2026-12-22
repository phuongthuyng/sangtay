import * as Sentry from '@sentry/node';
import { env } from './env';

/** Sentry phải được khởi tạo trước khi import express để tự động đo request/lỗi */
if (env.sentryDsn) {
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.nodeEnv,
    tracesSampleRate: env.isProd ? 0.2 : 1,
  });
}
export { Sentry };
