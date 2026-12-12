import type { PrismaClient } from '@prisma/client';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { Settings } from './config/settings';
import { requireAuth } from './middlewares/auth';
import { sendError } from './middlewares/errors';
import { AppError } from './models/errors';
import { authRouter } from './routes/auth';
import { bookingsRouter } from './routes/bookings';
import { eventImagesRouter } from './routes/event-images';
import { eventsRouter } from './routes/events';
import { authService } from './services/auth';
import { bookingService } from './services/bookings';
import { eventService } from './services/events';
import { createImageStorage } from './services/image-storage';
import { eventImagePath } from './models/event-image';

export interface AppOptions {
  db: PrismaClient;
  settings: Settings;
  clock?: () => Date;
}

export function createApp({ db, settings, clock = () => new Date() }: AppOptions) {
  const app = express();
  if (settings.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use('/api', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  app.use(cors({
    credentials: true,
    origin(origin, done) {
      done(null, !!origin && settings.FRONTEND_ORIGINS.includes(origin));
    },
  }));
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  const auth = authService(db, settings);
  const authenticate = requireAuth(auth, settings.JWT_SECRET);
  const bookings = bookingService(db, clock);
  const imageStorage = createImageStorage(settings);
  app.use('/api/auth', authRouter(auth, settings));
  app.use('/api/events', eventsRouter(authenticate, eventService(db, clock, imageStorage), bookings));
  app.use(eventImagePath, eventImagesRouter(imageStorage));
  app.use('/api/bookings', bookingsRouter(authenticate, bookings));
  app.get('/api/health', async (_request, response) => {
    try {
      await db.$queryRaw`SELECT 1`;
      response.json({ status: 'ok' });
    } catch {
      response.status(503).json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is unavailable.' } });
    }
  });

  app.use((_request, _response, next) => next(new AppError(404, 'NOT_FOUND', 'The requested route was not found.')));
  app.use(sendError);
  return app;
}
