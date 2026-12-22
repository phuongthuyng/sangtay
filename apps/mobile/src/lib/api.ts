import { resolveImageUrl, type ApiErrorBody } from '@sangtay/shared';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Địa chỉ API:
 * 1. EXPO_PUBLIC_API_URL nếu có (ví dụ khi deploy)
 * 2. Khi chạy Expo Go trong LAN: lấy IP máy dev từ hostUri, cổng 4000
 * 3. Fallback: localhost (web) / 10.0.2.2 (Android emulator)
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:4000`;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export const API_URL = resolveApiUrl();

const TOKEN_KEY = 'sangtay.token';
let memoryToken: string | null = null;

export const tokenStore = {
  async load(): Promise<string | null> {
    try {
      memoryToken = Platform.OS === 'web' ? localStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
      memoryToken = null;
    }
    return memoryToken;
  },
  get: () => memoryToken,
  async set(t: string | null) {
    memoryToken = t;
    if (Platform.OS === 'web') {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
      return;
    }
    if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

export class ApiError extends Error {
  status: number;
  details?: Record<string, string>;
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; query?: Query; form?: FormData } = {},
): Promise<T> {
  const qs = Object.entries(opts.query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  const url = `${API_URL}/api${path}${qs ? `?${qs}` : ''}`;
  const headers: Record<string, string> = { accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
  } catch {
    throw new ApiError(0, `Không kết nối được máy chủ (${API_URL}).`);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({ error: 'Có lỗi xảy ra' }))) as ApiErrorBody;
    if (res.status === 401) await tokenStore.set(null);
    throw new ApiError(res.status, body.error, body.details);
  }
  return res.json() as Promise<T>;
}

export const img = (url: string | null | undefined) => resolveImageUrl(API_URL, url);
