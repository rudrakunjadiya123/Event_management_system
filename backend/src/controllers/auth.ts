import type { CookieOptions, Request } from 'express';
import type { Settings } from '../config/settings';
import { currentUser } from '../middlewares/auth';
import { validated } from '../middlewares/validation';
import { demoLoginSchema, loginSchema, registerSchema } from '../models/auth';
import type { AuthService } from '../services/auth';
import { refreshLifetimeMs } from '../utils/tokens';
import type { RequestHandler, Response } from 'express';

const refreshCookie = 'afterlight_refresh';
type Session = Awaited<ReturnType<AuthService['register']>>;

function incomingCookie(request: Request) {
  const value: unknown = request.cookies[refreshCookie];
  return typeof value === 'string' && /^[\w-]{43}$/.test(value) ? value : undefined;
}

export function authController(auth: AuthService, settings: Settings) {
  const cookieOptions: CookieOptions = { httpOnly: true, secure: settings.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth' };

  function sendSession(response: Response, status: number, session: Session) {
    const { refreshToken, ...payload } = session;
    response.cookie(refreshCookie, refreshToken, { ...cookieOptions, maxAge: refreshLifetimeMs });
    response.status(status).json(payload);
  }

  return {
    async register(request, response) {
      sendSession(response, 201, await auth.register(validated(registerSchema, request.body)));
    },
    async login(request, response) {
      sendSession(response, 200, await auth.login(validated(loginSchema, request.body)));
    },
    async demo(request, response) {
      sendSession(response, 200, await auth.demoLogin(validated(demoLoginSchema, request.body).role));
    },
    async refresh(request, response) {
      sendSession(response, 200, await auth.refresh(incomingCookie(request)));
    },
    async logout(request, response) {
      await auth.logout(incomingCookie(request));
      response.clearCookie(refreshCookie, cookieOptions).status(204).end();
    },
    me(request, response) {
      response.json({ user: currentUser(request) });
    },
  } satisfies Record<string, RequestHandler>;
}
