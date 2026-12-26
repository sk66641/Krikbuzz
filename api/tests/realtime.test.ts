import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, closeTestContext, connectWs, createTestContext, injectBall, TestContext, WsClient } from './helpers';

let ctx: TestContext;
let admin: string;

beforeAll(async () => {
  ctx = await createTestContext();
  admin = await adminToken(ctx.base);
});

afterAll(async () => {
  await closeTestContext(ctx);
});

function ballSeqs(client: WsClient): number[] {
  return client.messages.filter((m) => m.type === 'ball').map((m) => m.seq as number);
}

describe('realtime WebSocket hub', () => {
  it('broadcasts a live ball to 50 concurrent clients in under 1000ms', async () => {
    const clients = await Promise.all(Array.from({ length: 50 }, () => connectWs(ctx.wsUrl, { matchId: 'demo', since: 0 })));
    await Promise.all(clients.map((c) => c.waitFor((m) => m.type === 'replay_complete', 10000)));

    const started = Date.now();
    const injected = await injectBall(ctx.base, admin, { runs: 4, extraType: null });
    const seq = injected.ball.seq as number;
    await Promise.all(clients.map((c) => c.waitFor((m) => m.type === 'ball' && m.seq === seq, 3000)));
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(1000);
    for (const client of clients) {
      const event = client.messages.find((m) => m.type === 'ball' && m.seq === seq)!;
      expect(event).toMatchObject({
        type: 'ball',
        seq,
        matchId: 'demo',
        runs: 4,
        isWicket: false,
        scoreboard: expect.any(Object),
      });
      expect(event.scoreboard).toHaveProperty('runs');
      expect(event.scoreboard).toHaveProperty('overs');
      expect(event.scoreboard).toHaveProperty('runRate');
    }
    clients.forEach((c) => c.close());
  });

  it('replays missed balls in order with no duplicates before the next live ball', async () => {
    // Establish the lastSeq these fans saw.
    const first = await Promise.all(Array.from({ length: 10 }, () => connectWs(ctx.wsUrl, { matchId: 'demo', since: 0 })));
    await Promise.all(first.map((c) => c.waitFor((m) => m.type === 'replay_complete', 10000)));
    const lastSeq = Math.max(...ballSeqs(first[0]));
    first.forEach((c) => c.close());
    expect(lastSeq).toBeGreaterThan(0);

    // 5 balls land while the fans are offline.
    for (let i = 0; i < 5; i += 1) await injectBall(ctx.base, admin, { runs: 1, extraType: null });

    // Reconnect with since=<lastSeq>; a live ball arrives during the flush.
    const reconnected = await Promise.all(
      Array.from({ length: 10 }, () => connectWs(ctx.wsUrl, { matchId: 'demo', since: lastSeq })),
    );
    const liveBallPromise = (async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      return injectBall(ctx.base, admin, { runs: 6, extraType: null });
    })();

    await Promise.all(reconnected.map((c) => c.waitFor((m) => m.type === 'replay_complete', 10000)));
    const live = await liveBallPromise;
    const liveSeq = live.ball.seq as number;
    await Promise.all(reconnected.map((c) => c.waitFor((m) => m.type === 'ball' && m.seq === liveSeq, 3000)));

    for (const client of reconnected) {
      const seqs = ballSeqs(client);
      const unique = [...new Set(seqs)];
      expect(seqs).toEqual(unique); // zero duplicates
      expect(seqs).toEqual([...seqs].sort((a, b) => a - b)); // strictly ascending
      // All 5 missed balls + the live ball, none from before since.
      expect(seqs.every((s) => s > lastSeq)).toBe(true);
      expect(seqs.filter((s) => s <= lastSeq + 5)).toEqual(
        Array.from({ length: 5 }, (_, i) => lastSeq + 1 + i),
      );
      expect(seqs).toContain(liveSeq);
      const replayComplete = client.messages.find((m) => m.type === 'replay_complete')!;
      expect(replayComplete.lastSeq).toBeGreaterThanOrEqual(lastSeq + 5);
    }
    reconnected.forEach((c) => c.close());
  });

  it('streams AI commentary updates on the same socket', async () => {
    const client = await connectWs(ctx.wsUrl, { matchId: 'demo', since: 0 });
    await client.waitFor((m) => m.type === 'replay_complete', 10000);
    const injected = await injectBall(ctx.base, admin, { runs: 6, extraType: null });
    const commentary = await client.waitFor(
      (m) => m.type === 'commentary_update' && m.seq === (injected.ball.seq as number),
      10000,
    );
    expect(String(commentary.commentary).length).toBeGreaterThan(5);
    client.close();
  });
});
