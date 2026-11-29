import { rm } from 'node:fs/promises';

// O Playwright executa este teardown depois da suite E2E. Ele remove o banco
// temporario e os arquivos auxiliares SQLite para que a proxima execucao seja isolada.
export default async function globalTeardown() {
  const databasePath = process.env.CLICKSALA_E2E_DATABASE_PATH;
  if (!databasePath) return;

  await Promise.all(
    ['', '-journal', '-shm', '-wal'].map((suffix) => rm(`${databasePath}${suffix}`, { force: true })),
  );
}
