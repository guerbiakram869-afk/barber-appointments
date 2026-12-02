import './src/config/loadEnv.js';
import { defineConfig } from 'vitest/config';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl || !/^postgres(?:ql)?:\/\//.test(testDatabaseUrl)) {
  throw new Error(
    'Set TEST_DATABASE_URL to a disposable PostgreSQL database before running PostgreSQL tests.',
  );
}

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    fileParallelism: false,
    globalSetup: ['src/test/globalSetup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars',
      CLIENT_ORIGIN: 'http://localhost:5173',
    },
  },
});
