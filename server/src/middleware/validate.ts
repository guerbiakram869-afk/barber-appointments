import { z } from 'zod';
import { HttpError } from '../utils/httpError.js';

export const idParamSchema = z.object({
  id: z.string().trim().min(1),
});

export function parseWithSchema<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  data: unknown,
): z.infer<TSchema> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, 'Validation failed', {
      code: 'VALIDATION_ERROR',
      details: result.error.flatten(),
    });
  }
  return result.data;
}
