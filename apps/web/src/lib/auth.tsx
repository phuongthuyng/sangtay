import type { LoginInput, Me, RegisterInput } from '@sangtay/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from '@/components/Toaster';
import { api, SESSION_ENDED, tokenStore } from './api';

interface AuthCtx {
  user: Me | null;
  loading: boolean;
  token: string | null;
  /** Không lấy được thông tin tài khoản dù phiên vẫn còn (máy chủ lỗi, mất mạng) */
  error: Error | null;
  retry: () => void;
  login: (input: LoginInput, remember?: boolean) => Promise<Me>;
  register: (input: RegisterInput) => Promise<Me>;
  /** Đăng nhập bằng Google ID token (credential của Google Identity Services) */
  loginWithGoogle: (idToken: string) => Promise<Me>;
  /** Nhận phiên đăng nhập trả về từ API (vd. sau khi đặt lại mật khẩu) */
  acceptSession: (res: { token: string; user: Me }) => Me;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [token, setToken] = useState(tokenStore.get());
  const me = useQuery({
    queryKey: ['me', token],
    queryFn: () => api<Me>('/auth/me'),
    enabled: Boolean(token),
    staleTime: 60_000,
  });

  const accept = useCallback((res: { token: string; user: Me }, remember = true) => {
    tokenStore.set(res.token, remember);
    setToken(res.token);
    qc.setQueryData(['me', res.token], res.user);
    void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    return res.user;
  }, [qc]);

  const logout = useCallback(() => {
    tokenStore.set(null);
    setToken(null);
    qc.clear();
  }, [qc]);
  useEffect(() => {
    const ended = (e: Event) => { logout(); toast((e as CustomEvent<string>).detail, 'info'); };
    window.addEventListener(SESSION_ENDED, ended);
    return () => window.removeEventListener(SESSION_ENDED, ended);
  }, [logout]);

  const { data, isLoading, error, refetch } = me;
  const value = useMemo<AuthCtx>(() => ({
    user: token ? (data ?? null) : null,
    loading: Boolean(token) && isLoading,
    token,
    error: data ? null : error,
    retry: () => void refetch(),
    login: async (input, remember) => accept(await api('/auth/login', { body: input }), remember),
    register: async (input) => accept(await api('/auth/register', { body: input })),
    loginWithGoogle: async (idToken) => accept(await api('/auth/google', { body: { idToken } })),
    acceptSession: accept,
    logout,
  }), [token, data, isLoading, error, refetch, accept, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth phải nằm trong AuthProvider');
  return v;
}
