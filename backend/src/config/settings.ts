import { z } from 'zod';

const originList = z.string().transform((value) => value.split(',').map((part) => part.trim()))
  .refine((origins) => origins.every((origin) => {
    try {
      const url = new URL(origin);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === origin;
    } catch {
      return false;
    }
  }), 'Use exact, comma-separated HTTP(S) origins without trailing slashes.');

const environment = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DIRECT_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  JWT_SECRET: z.string().min(32),
  FRONTEND_ORIGINS: originList,
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export function loadSettings(env: NodeJS.ProcessEnv) {
  const parsed = environment.safeParse(env);
  if (!parsed.success) {
    throw new Error('Invalid environment variables: ' + [...new Set(parsed.error.issues.map((issue) => issue.path[0]))].join(', '));
  }
  if (parsed.data.NODE_ENV === 'production' &&
      (parsed.data.JWT_SECRET.startsWith('replace-') || parsed.data.FRONTEND_ORIGINS.some((origin) => !origin.startsWith('https://')))) {
    throw new Error('Production requires a configured JWT secret and HTTPS frontend origins.');
  }
  return parsed.data;
}

export type Settings = ReturnType<typeof loadSettings>;
