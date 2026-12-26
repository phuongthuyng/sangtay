import { CATEGORIES, PROVINCES } from '@sangtay/shared';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, features } from './env';
import { Sentry } from './instrument';
import { isAllowedOrigin } from './lib/cors';
import { errorHandler, notFound } from './lib/http';
import { storageDriver, storageMisconfigured } from './lib/storage';
import { limitWrites, RateLimiter } from './lib/rateLimit';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { conversationsRouter } from './routes/conversations';
import { listingsRouter } from './routes/listings';
import { geoRouter } from './routes/geo';
import { notificationsRouter } from './routes/notifications';
import { ordersRouter } from './routes/orders';
import { paymentsRouter } from './routes/payments';
import { uploadsRouter } from './routes/uploads';
import { meRouter, usersRouter } from './routes/users';
import { walletRouter } from './routes/wallet';
import { wantedRouter } from './routes/wanted';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Render/Vercel đứng sau proxy → lấy đúng IP người dùng (VNPay yêu cầu vnp_IpAddr)
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: (origin, cb) => cb(null, isAllowedOrigin(origin)) }));
  app.use(express.json({ limit: '1mb' }));

  // Ảnh: ảnh người dùng tải lên + ảnh mẫu (seed)
  app.use('/uploads/seed', express.static(env.seedAssetsDir, { maxAge: '7d', immutable: true }));
  app.use('/uploads', express.static(env.uploadsDir, { maxAge: '7d' }));

  if (!env.isTest) app.use('/api', limitWrites(new RateLimiter(120, 60_000, 'Bạn thao tác quá nhanh.')));
  app.get('/api/health', (_req, res) => { res.json({ ok: true, name: 'Sang Tay API', images: storageMisconfigured ? 'cloudinary-url-invalid' : storageDriver }); });
  app.get('/api/meta', (_req, res) => { res.json({ categories: CATEGORIES, provinces: PROVINCES, features: features() }); });
  app.use('/api/admin', adminRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/listings', listingsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/me', meRouter);
  app.use('/api/wallet', walletRouter);
  app.use('/api/wanted', wantedRouter);
  app.use('/api/conversations', conversationsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/geo', geoRouter);

  app.use('/api', (_req, _res, next) => next(notFound('API không tồn tại')));
  if (env.sentryDsn) Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);
  return app;
}
