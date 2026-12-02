import './loadEnv.js';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  DATABASE_URL: z.string().min(1).default('file:./dev.db'),
  JWT_SECRET: z.string().min(16).optional(),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
});

const parsedEnv = envSchema.parse(process.env);

if (
  parsedEnv.NODE_ENV === 'production' &&
  (!parsedEnv.JWT_SECRET || parsedEnv.JWT_SECRET.length < 32)
) {
  throw new Error('JWT_SECRET must be explicitly set to at least 32 characters in production');
}

export const env = {
  ...parsedEnv,
  JWT_SECRET: parsedEnv.JWT_SECRET ?? 'dev-only-secret-change-in-production',
};
