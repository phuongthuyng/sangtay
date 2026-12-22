import type { LoginInput, Me, RegisterInput } from '@sangtay/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore } from './api';
import { googleSignOut } from './google';
import { unregisterPush } from './push';

interface AuthCtx {
  ready: boolean;
  user: Me | null;
  token: string | null;
  login: (input: LoginInput) => Promise<Me>;
  register: (input: RegisterInput) => Promise<Me>;
  loginWithGoogle: (idToken: string) => Promise<Me>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    void tokenStore.load().then((t) => {
      setToken(t);
      setReady(true);
    });
  }, []);

  const me = useQuery({
    queryKey: ['me', token],
    queryFn: () => api<Me>('/auth/me'),
    enabled: Boolean(token),
    retry: false,
    staleTime: 60_000,
  });

  const accept = useCallback(
    async (res: { token: string; user: Me }) => {
      await tokenStore.set(res.token);
      setToken(res.token);
      qc.setQueryData(['me', res.token], res.user);
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      return res.user;
    },
    [qc],
  );

  const value = useMemo<AuthCtx>(
    () => ({
      ready,
      user: token ? (me.data ?? null) : null,
      token,
      login: async (input) => accept(await api('/auth/login', { body: input })),
      register: async (input) => accept(await api('/auth/register', { body: input })),
      loginWithGoogle: async (idToken) => accept(await api('/auth/google', { body: { idToken } })),
      logout: async () => {
        await unregisterPush();
        void googleSignOut();
        await tokenStore.set(null);
        setToken(null);
        qc.clear();
      },
    }),
    [ready, token, me.data, accept, qc],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth phải nằm trong AuthProvider');
  return v;
}
