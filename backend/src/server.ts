import { env } from './config/env.js';
import { prisma } from './config/database.js';
import app from './app.js';

const server = app.listen(env.PORT, () => {
  console.info(`HTTP server listening on port ${env.PORT}`);
});

async function shutdown(signal: string): Promise<void> {
  console.info(`Received ${signal}; shutting down`);
  server.close(async (error) => {
    if (error) {
      console.error('HTTP server shutdown failed', error);
      process.exitCode = 1;
    }

    await prisma.$disconnect();
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
