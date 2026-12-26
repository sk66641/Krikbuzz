import http, { type Server } from 'http';
import type { Express } from 'express';
import { createApp } from './app';
import { RealtimeHub } from './realtime/hub';
import { DemoSimulator } from './realtime/simulator';
import { ingestDelivery } from './services/ingest';
import { Store } from './store/types';

export interface BuiltServer {
  app: Express;
  server: Server;
  hub: RealtimeHub;
  simulator: DemoSimulator | null;
  start(): Promise<number>;
  close(): Promise<void>;
}

export function buildServer(store: Store, options: { simulator?: boolean } = {}): BuiltServer {
  const app = createApp(store);
  const server = http.createServer(app);
  const hub = new RealtimeHub(store);
  hub.attach(server);
  const simulator =
    options.simulator === false
      ? null
      : new DemoSimulator(store, (matchId, input) => ingestDelivery(store, matchId, input));

  return {
    app,
    server,
    hub,
    simulator,
    start(): Promise<number> {
      return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          simulator?.start();
          const address = server.address();
          resolve(typeof address === 'object' && address ? address.port : 0);
        });
      });
    },
    close(): Promise<void> {
      simulator?.stop();
      hub.close();
      return new Promise((resolve) => {
        server.close(() => resolve());
      });
    },
  };
}
