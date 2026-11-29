import 'dotenv/config';

import { pathToFileURL } from 'node:url';
import app from './app.js';
import Migration from './database/migration.js';
import Seed from './database/seeders.js';

export async function startServer() {
  await Migration.up();
  await Seed.up();

  const PORT = process.env.PORT || 3000;
  const HOST = process.env.HOST || 'localhost';
  const NODE_ENV = process.env.NODE_ENV || 'development';
  const CORS_ORIGIN = process.env.CORS_ORIGIN || `http://localhost:${PORT}`;

  return app.listen(PORT, () => {
    console.log(`✅ Servidor rodando em http://${HOST}:${PORT}`);
    console.log(`🌍 Ambiente: ${NODE_ENV}`);
    console.log(`📍 CORS Origin: ${CORS_ORIGIN}`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startServer();
}

export default app;
