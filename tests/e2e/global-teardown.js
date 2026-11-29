import { rm } from 'node:fs/promises';

export default async function globalTeardown() {
  const databasePath = process.env.CLICKSALA_E2E_DATABASE_PATH;
  if (!databasePath) return;

  await Promise.all(
    ['', '-journal', '-shm', '-wal'].map((suffix) => rm(`${databasePath}${suffix}`, { force: true })),
  );
}
