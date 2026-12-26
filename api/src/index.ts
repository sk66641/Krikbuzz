import { config } from './config';
import { buildServer } from './server';
import { initBus } from './realtime/bus';
import { bootstrap } from './services/bootstrap';
import { getStore } from './store';
import { startCricApiPoller, stopCricApiPoller } from './services/cricapi';

async function main(): Promise<void> {
  const store = await getStore();
  await initBus();
  await bootstrap(store);

  const built = buildServer(store, { simulator: config.simEnabled });
  await new Promise<void>((resolve) => built.server.listen(config.port, '0.0.0.0', resolve));
  built.simulator?.start();
  startCricApiPoller();

  console.log(
    `[krikbuzz] api listening on :${config.port} (db=${config.dbMode}, redis=${config.redisUrl ? 'tcp' : config.upstashRestUrl ? 'rest' : 'off'}, simulator=${config.simEnabled ? 'on' : 'off'})`,
  );

  const shutdown = async (signal: string) => {
    console.log(`[krikbuzz] ${signal} received, shutting down`);
    built.simulator?.stop();
    stopCricApiPoller();
    built.hub.close();
    await new Promise<void>((resolve) => built.server.close(() => resolve()));
    await store.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('[krikbuzz] fatal startup error', error);
  process.exit(1);
});
