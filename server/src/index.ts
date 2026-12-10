import { createApp } from './app';
import { getConfig } from './config/env';
import { closeDb, getDb } from './db/connection';

const config = getConfig();
getDb();

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(
    `[coliving-server] listening on http://localhost:${config.port} (env=${config.nodeEnv})`
  );
});

function shutdown(signal: string) {
  console.log(`[coliving-server] received ${signal}, shutting down gracefully...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
