import type { RequestHandler } from 'express';
import type { Settings } from '../config/settings';
import { AppError } from '../models/errors';
import type { AuthService, PublicUser } from '../services/auth';
import { verifyAccess } from '../utils/tokens';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'A valid access token is required.');

export function requireAuth(auth: AuthService, secret: string): RequestHandler {
  return async (request, _response, next) => {
    const token = /^Bearer ([^\s]+)$/i.exec(request.get('Authorization') ?? '')?.[1];
    if (!token) throw unauthorized();
    let userId: string;
    try {
      userId = verifyAccess(token, secret);
    } catch {
      throw unauthorized();
    }
    const user = await auth.user(userId);
    if (!user) throw unauthorized();
    request.user = user;
    next();
  };
}

export function currentUser(request: Express.Request) {
  if (!request.user) throw unauthorized();
  return request.user;
}

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (currentUser(request).role !== 'ADMIN') throw new AppError(403, 'FORBIDDEN', 'Administrator access is required.');
  next();
};

export function requireTrustedOrigin(settings: Settings, required: boolean): RequestHandler {
  return (request, _response, next) => {
    const origin = request.get('Origin');
    if ((origin && !settings.FRONTEND_ORIGINS.includes(origin)) || (!origin && required)) {
      throw new AppError(403, 'UNTRUSTED_ORIGIN', 'This browser origin is not allowed.');
    }
    next();
  };
}
