import { GoogleOAuthProvider } from '@react-oauth/google';
import * as Sentry from '@sentry/react';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './App';
import { toastError } from './components/Toaster';
import { ApiError } from './lib/api';
import { AuthProvider } from './lib/auth';
import { GOOGLE_CLIENT_ID } from './lib/meta';
import './index.css';

// Sentry: chỉ bật khi có DSN (bản deploy). Ghi lỗi JS + 10% trace hiệu năng.
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.1,
  });
}

const isServerDown = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status >= 500;

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (e) => { if (isServerDown(e)) toastError(e); } }),
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: (count, e) => isServerDown(e) && count < 2 } },
});

const Google = ({ children }: { children: ReactNode }) =>
  GOOGLE_CLIENT_ID ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{children}</GoogleOAuthProvider> : <>{children}</>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<p style={{ padding: 32 }}>Có lỗi xảy ra, vui lòng tải lại trang.</p>}>
      <Google>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </QueryClientProvider>
      </Google>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
