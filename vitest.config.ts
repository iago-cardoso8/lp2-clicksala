import { defineConfig } from 'vitest/config';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATABASE_URL ??= `file:${join(tmpdir(), `clicksala-unit-${process.pid}.sqlite`)}`;
process.env.JWT_SECRET ??= 'clicksala-unit-test-only-secret';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/api/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage/server',
      include: [
        'src/controllers/solicitacoesController.ts',
        'src/schemas/authSchemas.ts',
        'src/schemas/solicitacoesSchemas.ts',
        'src/config/horarios.ts',
        'src/utils/authToken.ts',
        'src/utils/token.ts',
      ],
      thresholds: {
        lines: 85,
        functions: 85,
        statements: 85,
        branches: 75,
      },
    },
  },
});
