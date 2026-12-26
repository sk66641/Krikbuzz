import request from 'supertest';
import { WebSocket } from 'ws';
import { MemoryStore } from '../src/store/memory';
import { buildServer, BuiltServer } from '../src/server';
import { bootstrap } from '../src/services/bootstrap';

export interface TestContext {
  store: MemoryStore;
  built: BuiltServer;
  base: string;
  wsUrl: string;
}

export async function createTestContext(): Promise<TestContext> {
  const store = new MemoryStore();
  await bootstrap(store);
  const built = buildServer(store, { simulator: false });
  const port = await built.start();
  return {
    store,
    built,
    base: `http://127.0.0.1:${port}`,
    wsUrl: `ws://127.0.0.1:${port}/ws`,
  };
}

export async function closeTestContext(ctx: TestContext): Promise<void> {
  await ctx.built.close();
  await ctx.store.close();
}

export async function signup(base: string, name = 'Fan', email?: string, password = 'secret123') {
  const mail = email ?? `${name.toLowerCase().replace(/\s+/g, '')}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.live`;
  const res = await request(base).post('/api/auth/signup').send({ email: mail, password, name });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token as string, user: res.body.user, email: mail, password };
}

export async function adminToken(base: string): Promise<string> {
  const res = await request(base)
    .post('/api/auth/login')
    .send({ email: 'admin@krikbuzz.live', password: 'Admin@123' });
  if (res.status !== 200) throw new Error(`admin login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token as string;
}

export async function injectBall(base: string, token: string, body: Record<string, unknown>) {
  const res = await request(base)
    .post('/api/matches/demo/simulate')
    .set('Authorization', `Bearer ${token}`)
    .send({ action: 'ball', ...body });
  if (res.status !== 200) throw new Error(`inject failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

export interface WsClient {
  ws: WebSocket;
  messages: Record<string, unknown>[];
  waitFor(predicate: (msg: Record<string, unknown>) => boolean, timeoutMs?: number): Promise<Record<string, unknown>>;
  close(): void;
}

export function connectWs(
  wsUrl: string,
  params: { matchId?: string; since?: number } = {},
): Promise<WsClient> {
  const query = new URLSearchParams({ matchId: params.matchId ?? 'demo', since: String(params.since ?? 0) });
  const ws = new WebSocket(`${wsUrl}?${query.toString()}`);
  const messages: Record<string, unknown>[] = [];
  const waiters: { predicate: (m: Record<string, unknown>) => boolean; resolve: (m: Record<string, unknown>) => void }[] = [];

  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
    messages.push(msg);
    for (let i = waiters.length - 1; i >= 0; i -= 1) {
      if (waiters[i].predicate(msg)) {
        const waiter = waiters.splice(i, 1)[0];
        waiter.resolve(msg);
      }
    }
  });

  const client: WsClient = {
    ws,
    messages,
    waitFor(predicate, timeoutMs = 5000) {
      const existing = messages.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('waitFor timed out')), timeoutMs);
        waiters.push({
          predicate,
          resolve: (msg) => {
            clearTimeout(timer);
            resolve(msg);
          },
        });
      });
    },
    close() {
      ws.close();
    },
  };

  return new Promise((resolve, reject) => {
    ws.once('open', () => resolve(client));
    ws.once('error', reject);
  });
}
