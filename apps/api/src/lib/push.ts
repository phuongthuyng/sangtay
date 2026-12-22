import { and, eq, inArray } from 'drizzle-orm';
import { db, schema } from '../db';
import { env } from '../env';

/**
 * Thông báo đẩy qua Expo Push Service (miễn phí): app mobile đăng ký token bằng expo-notifications,
 * server gửi tới https://exp.host/--/api/v2/push/send — Expo chuyển tiếp sang FCM (Android) / APNs (iOS).
 */
export interface PushMessage { title: string; body: string; data?: Record<string, unknown> }

const { pushTokens: PT } = schema;
export const sentPushes: { userIds: string[]; msg: PushMessage }[] = []; // dùng trong test

export async function sendPush(userIds: string[], msg: PushMessage) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  if (env.isTest) {
    sentPushes.push({ userIds: ids, msg });
    return;
  }
  const rows = await db.select({ token: PT.token }).from(PT).where(inArray(PT.userId, ids));
  if (!rows.length) return;
  const messages = rows.map((r) => ({
    to: r.token, title: msg.title, body: msg.body, data: msg.data ?? {}, sound: 'default', channelId: 'default', priority: 'high',
  }));
  try {
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const r = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          accept: 'application/json', 'content-type': 'application/json',
          ...(env.expoAccessToken ? { authorization: `Bearer ${env.expoAccessToken}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
      const body = (await r.json().catch(() => ({}))) as { data?: { status: string; details?: { error?: string } }[] };
      // token không còn hợp lệ (gỡ app, đăng xuất) → xoá để lần sau không gửi nữa
      const dead = (body.data ?? []).map((t, j) => (t.details?.error === 'DeviceNotRegistered' ? chunk[j]!.to : null)).filter(Boolean) as string[];
      if (dead.length) await db.delete(PT).where(inArray(PT.token, dead));
    }
  } catch (e) {
    console.error('Gửi push lỗi', e);
  }
}

export async function savePushToken(userId: string, token: string, platform: string) {
  await db.insert(PT).values({ token, userId, platform })
    .onConflictDoUpdate({ target: PT.token, set: { userId, platform, createdAt: new Date() } });
}

export async function removePushToken(userId: string, token: string) {
  await db.delete(PT).where(and(eq(PT.token, token), eq(PT.userId, userId)));
}
