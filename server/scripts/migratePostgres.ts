import dotenv from 'dotenv';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

dotenv.config({ path: path.resolve(process.cwd(), '../.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Neon provides an unpooled URL for schema changes. Keep DATABASE_URL pooled
// for the app, but use the direct connection while applying Prisma migrations.
const migrationUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!migrationUrl || !/^(postgres|postgresql):\/\//i.test(migrationUrl)) {
  throw new Error('A PostgreSQL DATABASE_URL is required to run PostgreSQL migrations.');
}

execFileSync(
  process.execPath,
  [
    path.resolve(process.cwd(), '../node_modules/prisma/build/index.js'),
    'migrate',
    'deploy',
    '--schema',
    'prisma/postgresql/schema.prisma',
  ],
  {
    cwd: process.cwd(),
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: migrationUrl },
  },
);
