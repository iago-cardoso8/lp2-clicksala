import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (!process.env.DATABASE_URL) {
  const databasePath = join(tmpdir(), `clicksala-e2e-${process.pid}.sqlite`);
  process.env.DATABASE_URL = `file:${databasePath}`;
  process.env.CLICKSALA_E2E_DATABASE_PATH = databasePath;
}

export default defineConfig({
  testDir: './tests/e2e',
  globalTeardown: './tests/e2e/global-teardown.js',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run e2e:server',
    url: 'http://127.0.0.1:4173',
    env: {
      NODE_ENV: 'test',
      EMAIL_ENABLED: 'false',
      JWT_SECRET: 'clicksala-e2e-only-secret',
      PORT: '4173',
      HOST: '127.0.0.1',
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
