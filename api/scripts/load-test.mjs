#!/usr/bin/env node
/**
 * Krikbuzz Live 50-client realtime load test.
 *
 * Usage:
 *   node scripts/load-test.mjs                       # local http://127.0.0.1:4000
 *   node scripts/load-test.mjs https://api.example.com
 *   node scripts/load-test.mjs wss://api.example.com 50
 *
 * The script reads the current lastSeq, opens N WebSocket clients on
 * /ws?matchId=demo&since=<lastSeq>, waits for every replay to finish, then
 * measures live balls only:
 *   latency = client receive time - ball.timestamp (server generation time)
 * It prints p50/p95/max and exits 0 when all clients get every ball under
 * LATENCY_BUDGET_MS (default 1000 ms).
 */
const target = process.argv[2] ?? 'http://127.0.0.1:4000';
const clientCount = Number(process.argv[3] ?? 50);
const matchId = process.env.MATCH_ID ?? 'demo';
const budgetMs = Number(process.env.LATENCY_BUDGET_MS ?? 1000);
const SEQUENCES = 3;

const httpBase = new URL(target);
// Accept http(s):// or ws(s):// targets; REST discovery always uses http(s).
httpBase.protocol = /^(https|wss):$/.test(httpBase.protocol) ? 'https:' : 'http:';

let ready = 0;
let watchingStarted = false;
let watchingSince = 0;
let finished = false;
const latencies = [];
const seenBySeq = new Map();
const sockets = [];

function wsEndpoint(since) {
  const url = new URL(target);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${url.origin}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

function finish() {
  if (finished) return;
  finished = true;
  const sorted = [...latencies].sort((a, b) => a - b);
  const summary = {
    clients: clientCount,
    replayed: ready,
    ballsMeasured: sorted.length,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    max: sorted[sorted.length - 1] ?? 0,
    budgetMs,
  };
  console.log('\nResult:', JSON.stringify(summary, null, 2));
  const passed = ready === clientCount && sorted.length >= SEQUENCES && summary.max < budgetMs;
  console.log(
    passed
      ? `PASS: ${clientCount} clients received every ball in under ${budgetMs} ms.`
      : 'FAIL: see the summary above.',
  );
  for (const socket of sockets) socket.close();
  process.exit(passed ? 0 : 1);
}

async function lastSeq() {
  try {
    const res = await fetch(`${httpBase.origin}/api/matches`);
    const body = await res.json();
    return Number(body?.matches?.[0]?.lastSeq ?? 0);
  } catch {
    return 0;
  }
}

const since = await lastSeq();
const endpoint = wsEndpoint(since);
console.log(`Connecting ${clientCount} clients to ${endpoint}`);

for (let i = 0; i < clientCount; i += 1) {
  const ws = new WebSocket(endpoint);
  sockets.push(ws);

  ws.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.type === 'replay_complete') {
      ready += 1;
      if (ready === clientCount) {
        // Small grace so a ball already in flight is not half-counted.
        watchingSince = Date.now() + 100;
        watchingStarted = true;
        console.log(`All ${clientCount} clients replayed and are live. Watching balls…`);
      }
      return;
    }
    if (msg.type !== 'ball' || !watchingStarted) return;
    const received = Date.now();
    if (received < watchingSince) return;
    const list = seenBySeq.get(msg.seq) ?? [];
    list.push(received - Date.parse(msg.timestamp));
    seenBySeq.set(msg.seq, list);
    if (list.length < clientCount) return;
    latencies.push(Math.max(...list));
    console.log(`ball seq=${msg.seq} reached ${clientCount} clients, max latency ${latencies.at(-1)} ms`);
    if (latencies.length >= SEQUENCES) finish();
  });

  ws.addEventListener('error', () => {
    /* counted by the timeout below */
  });
}

setTimeout(() => {
  console.error(`Timed out after 60 s: ${ready}/${clientCount} clients replayed, ${latencies.length} balls measured.`);
  finish();
}, 60_000).unref?.();
