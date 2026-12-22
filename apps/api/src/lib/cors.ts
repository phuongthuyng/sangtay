import { env } from '../env';

/** Origin trong CORS_ORIGINS (hỗ trợ wildcard "https://*.vercel.app" cho preview) + mạng nội bộ khi dev */
export function isAllowedOrigin(origin: string | undefined) {
  if (!origin) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin)) return !env.isProd || env.corsOrigins.includes(origin);
  return env.corsOrigins.some((o) => o === origin || (o.includes('*') && new RegExp(`^${o.replace(/[.]/g, '\\.').replace('*', '[a-z0-9-]+')}$`).test(origin)));
}
