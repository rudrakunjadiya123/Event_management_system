import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Settings } from '../config/settings';
import { authController } from '../controllers/auth';
import { requireAuth, requireTrustedOrigin } from '../middlewares/auth';
import type { AuthService } from '../services/auth';

export function authRouter(auth: AuthService, settings: Settings) {
  const router = Router();
  const controller = authController(auth, settings);
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' } },
  });
  const sessionLimit = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many session requests. Try again later.' } },
  });

  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.post('/register', requireTrustedOrigin(settings, false), loginLimit, controller.register);
  router.post('/login', requireTrustedOrigin(settings, false), loginLimit, controller.login);
  router.post('/refresh', requireTrustedOrigin(settings, true), sessionLimit, controller.refresh);
  router.post('/logout', requireTrustedOrigin(settings, true), sessionLimit, controller.logout);
  router.get('/me', requireAuth(auth, settings.JWT_SECRET), controller.me);
  return router;
}
