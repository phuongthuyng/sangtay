import * as Sentry from '@sentry/react-native';

/** Sentry cho app: chỉ bật khi có EXPO_PUBLIC_SENTRY_DSN (bản build EAS), không gửi gì khi dev */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const sentryEnabled = Boolean(dsn) && !__DEV__;

if (sentryEnabled) {
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? 'production',
    tracesSampleRate: 0.2,
    enableLogs: true,
  });
}

export { Sentry };
