import { PrismaClient } from '@prisma/client';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const projectRoot = process.cwd();
function resolveDatabaseUrl(rawUrl?: string) {
  if (!rawUrl) {
    return `file:${resolve(projectRoot, 'src', 'database', 'db.sqlite')}`;
  }

  if (!rawUrl.startsWith('file:')) {
    return rawUrl;
  }

  const relativePath = rawUrl.slice('file:'.length);

  if (!relativePath || relativePath.startsWith('/')) {
    return rawUrl;
  }

  return `file:${resolve(projectRoot, relativePath)}`;
}

const databaseUrl = resolveDatabaseUrl(process.env.DATABASE_URL);

if (databaseUrl.startsWith('file:')) {
  const configuredPath = databaseUrl.slice('file:'.length);
  const dbFilePath = configuredPath.startsWith('/')
    ? configuredPath
    : resolve(projectRoot, configuredPath);
  mkdirSync(dirname(dbFilePath), { recursive: true });
  if (!existsSync(dbFilePath)) {
    writeFileSync(dbFilePath, '');
  }
}

console.log(`📦 Banco de dados: ${databaseUrl}`);

export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl,
    },
  },
});