import { Platform } from 'react-native';

/**
 * Đăng nhập Google native (@react-native-google-signin) → trả về ID token để API xác thực (POST /auth/google).
 * EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = OAuth client loại "Web application" (token phát cho client này);
 * Android client (package vn.sangtay.app + SHA-1 của bản build EAS) cũng phải được tạo trong cùng Google Cloud project.
 */
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
export const googleEnabled = Platform.OS !== 'web' && Boolean(GOOGLE_WEB_CLIENT_ID);

let configured = false;

export async function googleSignIn(): Promise<string | null> {
  // Nạp lười: Expo Go không có module native này, tránh crash khi chỉ chạy thử giao diện
  const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
  if (!configured) {
    GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined });
    configured = true;
  }
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null; // người dùng huỷ
  return res.data.idToken;
}

export async function googleSignOut() {
  if (!googleEnabled) return;
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  } catch { /* bỏ qua */ }
}
