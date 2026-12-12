import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { createApp } from './app';
import { loadSettings } from './config/settings';

config({ quiet: true });
const settings = loadSettings(process.env);
const db = new PrismaClient();

async function start() {
  await db.$connect();
  const server = createApp({ db, settings }).listen(settings.PORT, () => {
    console.info('API listening on port %d', settings.PORT);
  });

  function shutdown() {
    const timeout = setTimeout(() => process.exit(1), 10_000);
    timeout.unref();
    server.close(() => {
      void db.$disconnect().then(() => process.exit(0), () => process.exit(1));
    });
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

void start().catch(async () => {
  console.error('Could not start the API. Verify the database configuration and availability.');
  await db.$disconnect();
  process.exitCode = 1;
});
