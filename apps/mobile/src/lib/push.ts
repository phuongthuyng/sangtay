import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from './api';

/**
 * Expo Notifications: đăng ký Expo push token với API (POST /auth/push-token) sau khi đăng nhập.
 * Server gửi qua Expo Push Service khi có tin nhắn mới / đơn hàng mới; bấm thông báo → mở đúng màn hình.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

let currentToken: string | null = null;

async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Mặc định', importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 200, 120, 200], lightColor: '#FF5A1F',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null; // chưa chạy `eas init` → chưa có projectId, bỏ qua push
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** Dữ liệu `data` server gắn vào push: { type: 'message', conversationId } | { type: 'order', orderId } */
function openFromData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  if (data.type === 'message' && typeof data.conversationId === 'string') router.push({ pathname: '/chat/[id]', params: { id: data.conversationId } });
  else if (data.type === 'order' && typeof data.orderId === 'string') router.push({ pathname: '/order/[id]', params: { id: data.orderId } });
}

export function usePushNotifications(token: string | null) {
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getToken()
      .then(async (t) => {
        if (!t || cancelled) return;
        currentToken = t;
        await api('/auth/push-token', { body: { token: t, platform: Platform.OS === 'ios' ? 'ios' : 'android' } });
      })
      .catch(() => { /* không có quyền / chưa cấu hình FCM: app vẫn chạy bình thường */ });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const last = Notifications.getLastNotificationResponse();
    if (last) openFromData(last.notification.request.content.data);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => openFromData(r.notification.request.content.data));
    return () => sub.remove();
  }, []);
}

/** Gọi trước khi đăng xuất để thiết bị không nhận thông báo của tài khoản cũ */
export async function unregisterPush() {
  if (!currentToken) return;
  await api('/auth/push-token', { method: 'DELETE', body: { token: currentToken } }).catch(() => {});
  currentToken = null;
}
