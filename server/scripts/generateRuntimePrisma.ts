import dotenv from 'dotenv';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// Neon CLI writes deployment credentials to the repository root. Load them
// before the server-local .env, which is intended for local SQLite development.
dotenv.config({ path: path.resolve(process.cwd(), '../.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const databaseUrl = process.env.DATABASE_URL ?? 'file:./dev.db';
if (!/^(postgres|postgresql):\/\//i.test(databaseUrl)) {
  process.exit(0);
}

execFileSync(
  process.execPath,
  [
    path.resolve(process.cwd(), '../node_modules/prisma/build/index.js'),
    'generate',
    '--schema',
    'prisma/postgresql/schema.prisma',
  ],
  { cwd: process.cwd(), stdio: 'inherit' },
);
