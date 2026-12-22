import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Cấu hình động bổ sung cho app.json — chỉ bật các plugin khi có biến môi trường tương ứng
 * để build APK không bị lỗi khi chưa cấu hình Firebase / Google / Sentry.
 *
 *  - EAS_PROJECT_ID              : từ `eas init` (bắt buộc cho Expo push token)
 *  - GOOGLE_SERVICES_JSON        : đường dẫn google-services.json (FCM cho push Android) — biến kiểu "file" trên EAS
 *  - GOOGLE_IOS_URL_SCHEME       : com.googleusercontent.apps.xxx (chỉ cần cho iOS)
 *  - SENTRY_ORG / SENTRY_PROJECT : upload source map (cần thêm SENTRY_AUTH_TOKEN là secret trên EAS)
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const plugins = [...(config.plugins ?? [])];
  if (process.env.GOOGLE_IOS_URL_SCHEME) {
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: process.env.GOOGLE_IOS_URL_SCHEME }]);
  }
  plugins.push(['@sentry/react-native', { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT }]);
  return {
    ...config,
    name: config.name ?? 'Sang Tay',
    slug: config.slug ?? 'sangtay',
    plugins,
    android: {
      ...config.android,
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    },
    extra: {
      ...config.extra,
      ...(process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {}),
    },
  };
};
