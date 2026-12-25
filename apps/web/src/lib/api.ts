import { resolveImageUrl, type ApiErrorBody } from '@sangtay/shared';

export const API_URL: string =
  import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:4000`;

/** Phát ra khi máy chủ từ chối phiên đang dùng (hết hạn, đổi mật khẩu ở nơi khác, bị khoá) */
export const SESSION_ENDED = 'sangtay:session-ended';

const TOKEN_KEY = 'sangtay.token';
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY),
  /** `remember = false`: phiên đăng nhập mất khi đóng tab */
  set: (t: string | null, remember = true) => {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    if (t) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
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

export async function api<T>(path: string, opts: { method?: string; body?: unknown; query?: Query; form?: FormData } = {}): Promise<T> {
  const url = new URL(`/api${path}`, API_URL);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = {};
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
    throw new ApiError(0, 'Không kết nối được máy chủ. Vui lòng thử lại sau giây lát.');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({ error: 'Có lỗi xảy ra' }))) as ApiErrorBody;
    if (res.status === 401 && token && tokenStore.get() === token) {
      tokenStore.set(null);
      window.dispatchEvent(new CustomEvent(SESSION_ENDED, { detail: body.error }));
    }
    throw new ApiError(res.status, body.error, body.details);
  }
  return res.json() as Promise<T>;
}

export const img = (url: string | null | undefined) => resolveImageUrl(API_URL, url);
