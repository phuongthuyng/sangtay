import type { LoginInput, Me, RegisterInput } from '@sangtay/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore } from './api';

interface AuthCtx {
  user: Me | null;
  loading: boolean;
  token: string | null;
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
    retry: false,
    staleTime: 60_000,
  });

  const accept = useCallback((res: { token: string; user: Me }, remember = true) => {
    tokenStore.set(res.token, remember);
    setToken(res.token);
    qc.setQueryData(['me', res.token], res.user);
    void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    return res.user;
  }, [qc]);

  const value = useMemo<AuthCtx>(() => ({
    user: token ? (me.data ?? null) : null,
    loading: Boolean(token) && me.isLoading,
    token,
    login: async (input, remember) => accept(await api('/auth/login', { body: input }), remember),
    register: async (input) => accept(await api('/auth/register', { body: input })),
    loginWithGoogle: async (idToken) => accept(await api('/auth/google', { body: { idToken } })),
    acceptSession: accept,
    logout: () => {
      tokenStore.set(null);
      setToken(null);
      qc.clear();
    },
  }), [token, me.data, me.isLoading, accept, qc]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth phải nằm trong AuthProvider');
  return v;
}
