import { OAuth2Client } from 'google-auth-library';
import { env } from '../env';

export interface GoogleProfile { sub: string; email: string; emailVerified: boolean; name: string; picture: string | null }

/**
 * Xác thực Google ID token (Google Identity Services trên web, expo-auth-session trên mobile).
 * Chấp nhận nhiều client ID (web/android/ios) vì mỗi nền tảng có một client ID riêng.
 */
const client = new OAuth2Client();

let verifier = async (idToken: string): Promise<GoogleProfile | null> => {
  if (!env.googleClientIds.length) return null;
  const ticket = await client.verifyIdToken({ idToken, audience: env.googleClientIds });
  const p = ticket.getPayload();
  if (!p?.sub || !p.email) return null;
  return { sub: p.sub, email: p.email.toLowerCase(), emailVerified: Boolean(p.email_verified), name: p.name ?? p.email.split('@')[0]!, picture: p.picture ?? null };
};

export const verifyGoogleIdToken = (t: string) => verifier(t).catch(() => null);

/** Cho phép test thay thế việc gọi Google */
export function setGoogleVerifier(fn: typeof verifier) {
  verifier = fn;
}
