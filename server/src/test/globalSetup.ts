import { execSync } from 'node:child_process';

export function setup() {
  const databaseUrl = process.env.TEST_DATABASE_URL ?? 'file:./test.db';
  const schemaArgs = /^postgres(?:ql)?:\/\//.test(databaseUrl)
    ? '--schema prisma/postgresql/schema.prisma '
    : '';
  execSync(`npx prisma db push ${schemaArgs}--force-reset --skip-generate`, {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
    },
  });
}
