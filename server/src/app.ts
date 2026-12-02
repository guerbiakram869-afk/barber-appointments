import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { barberAppointmentsRouter } from './modules/barber/appointments.routes.js';
import { barberSettingsRouter } from './modules/barber/settings.routes.js';
import { ownerRouter } from './modules/owner/owner.routes.js';
import { createPublicRouter } from './modules/public/public.routes.js';

export interface CreateAppOptions {
  bookingRateLimitMax?: number;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(currentDir, '../../client/dist');

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'barber-appointments-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/barber', barberSettingsRouter);
  app.use('/api/barber', barberAppointmentsRouter);
  app.use('/api/owner', ownerRouter);
  app.use('/api/public', createPublicRouter({ bookingRateLimitMax: options.bookingRateLimitMax }));

  if (env.NODE_ENV === 'production' && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
