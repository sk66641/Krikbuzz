import express, { type Express } from 'express';
import cors from 'cors';
import { createRouter } from './routes';
import { Store } from './store/types';

export function createApp(store: Store): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createRouter(store));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((error: Error & { type?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
    console.error('[api] unhandled error', error);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
