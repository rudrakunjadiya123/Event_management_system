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
  EVENT_IMAGE_STORAGE: z.enum(['filesystem', 'supabase']).default('filesystem'),
  EVENT_IMAGE_DIRECTORY: z.string().trim().min(1).default('.event-images'),
  SUPABASE_URL: z.string().trim().optional(),
  SUPABASE_STORAGE_KEY: z.string().trim().optional(),
  SUPABASE_IMAGE_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/).default('event-images'),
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
  if (parsed.data.EVENT_IMAGE_STORAGE === 'supabase') {
    const { SUPABASE_URL, SUPABASE_STORAGE_KEY } = parsed.data;
    const url = SUPABASE_URL && URL.canParse(SUPABASE_URL) ? new URL(SUPABASE_URL) : null;
    const serverKey = SUPABASE_STORAGE_KEY &&
      /^(?:sb_secret_[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+)$/.test(SUPABASE_STORAGE_KEY);
    if (!url || url.protocol !== 'https:' || url.href !== url.origin + '/' || !serverKey) {
      throw new Error('Supabase image storage requires an HTTPS SUPABASE_URL and a server-only SUPABASE_STORAGE_KEY.');
    }
  }
  return parsed.data;
}

export type Settings = ReturnType<typeof loadSettings>;
