import type { ZodType, ZodTypeDef } from 'zod';
import { badRequest, type FieldErrors } from './errors.js';

export function parseWithSchema<TOutput>(
  schema: ZodType<TOutput, ZodTypeDef, unknown>,
  input: unknown,
): TOutput {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  const fieldErrors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    const existing = fieldErrors[key] ?? [];
    existing.push(issue.message);
    fieldErrors[key] = existing;
  }

  throw badRequest('Invalid request data', fieldErrors);
}
