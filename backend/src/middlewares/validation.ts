import type { ZodType } from 'zod';
import { AppError } from '../models/errors';

export function validated<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.map(String).join('.') || '_root';
    (fields[field] ??= []).push(issue.message);
  }
  throw new AppError(400, 'INVALID_INPUT', 'Check the submitted fields and try again.', fields);
}
