import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/front/**/*.test.js'],
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage/front',
      include: ['public/js/auth.js'],
      thresholds: {
        lines: 90,
        functions: 90,
        statements: 90,
        branches: 80,
      },
    },
  },
});
