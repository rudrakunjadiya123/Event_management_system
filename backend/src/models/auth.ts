import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const bcryptPassword = z.string().refine((password) => Buffer.byteLength(password, 'utf8') <= 72,
  'Use a password with at most 72 UTF-8 bytes.');
export const registerSchema = z.strictObject({
  email,
  name: z.string().trim().min(1).max(100),
  password: z.string().min(12).pipe(bcryptPassword),
});
export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1).pipe(bcryptPassword),
});
export const demoLoginSchema = z.strictObject({
  role: z.enum(['USER', 'ADMIN']),
});

export type Registration = z.infer<typeof registerSchema>;
export type Credentials = z.infer<typeof loginSchema>;
export type DemoLogin = z.infer<typeof demoLoginSchema>;
