import type { Server, IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { WebSocket, WebSocketServer } from 'ws';
import { BallRow, Store } from '../store/types';
import { onEvent, RealtimeEvent } from './bus';

type SocketState = 'REPLAYING' | 'LIVE';

interface Client {
  ws: WebSocket;
  matchId: string;
  state: SocketState;
  lastSentSeq: number;
  buffer: RealtimeEvent[];
}

export function ballEvent(row: BallRow): RealtimeEvent {
  return {
    type: 'ball',
    seq: row.seq,
    matchId: row.matchId,
    innings: row.innings,
    over: row.over,
    ballInOver: row.ballInOver,
    isLegal: row.isLegal,
    runs: row.runs,
    extras: row.extras,
    extraType: row.extraType,
    isWicket: row.isWicket,
    wicketType: row.wicketType,
    batsman: row.batsman,
    nonStriker: row.nonStriker,
    bowler: row.bowler,
    commentary: row.commentary,
    scoreboard: {
      runs: row.scoreRuns,
      wickets: row.scoreWickets,
      overs: row.scoreOvers,
      runRate: row.runRate,
    },
    timestamp: row.timestamp,
  };
}

export function parseSince(value: string | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

/**
 * WebSocket hub with the Buffer-Replay-Flush state machine:
 *   REPLAYING (register subscriber + buffer live events)
 *     -> stream PostgreSQL balls with seq > since
 *     -> flush buffered live events with seq > lastSentSeq
 *     -> LIVE (zero missed balls, zero duplicates)
 */
export class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Map<WebSocket, Client>();
  private byMatch = new Map<string, Set<Client>>();

  constructor(private store: Store) {}

  get clientCount(): number {
    return this.clients.size;
  }

  attach(server: Server): void {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });
    this.wss = wss;

    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      let url: URL;
      try {
        url = new URL(req.url ?? '/', 'http://localhost');
      } catch {
        socket.destroy();
        return;
      }
      if (url.pathname !== '/ws') {
        socket.destroy();
        return;
      }
      const matchId = url.searchParams.get('matchId') || 'demo';
      const since = parseSince(url.searchParams.get('since'));
      wss.handleUpgrade(req, socket, head, (ws) => {
        this.handleConnection(ws, matchId, since);
      });
    });

    onEvent((event) => this.fanout(event));
  }

  private handleConnection(ws: WebSocket, matchId: string, since: number): void {
    const client: Client = {
      ws,
      matchId,
      state: 'REPLAYING',
      lastSentSeq: since,
      buffer: [],
    };
    this.clients.set(ws, client);

    const set = this.byMatch.get(matchId) ?? new Set<Client>();
    set.add(client);
    this.byMatch.set(matchId, set);

    ws.on('close', () => this.removeClient(client));
    ws.on('error', () => this.removeClient(client));

    void this.replay(client);
  }

  private async replay(client: Client): Promise<void> {
    try {
      const match = await this.store.getMatch(client.matchId);
      if (!match) {
        client.ws.close(1008, 'Unknown match');
        return;
      }
      // Step 3: query all missed balls, strictly ordered.
      const missed = await this.store.ballsAfter(client.matchId, client.lastSentSeq);
      for (const row of missed) {
        if (row.seq <= client.lastSentSeq) continue;
        this.send(client, ballEvent(row));
        client.lastSentSeq = row.seq;
      }

      // Step 5: drain events that arrived while the DB query was in flight.
      const buffered = client.buffer
        .splice(0)
        .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
      for (const event of buffered) {
        if (event.type === 'ball') {
          if ((event.seq ?? 0) > client.lastSentSeq) {
            this.send(client, event);
            client.lastSentSeq = event.seq ?? client.lastSentSeq;
          }
        } else {
          this.send(client, event);
        }
      }

      // Step 6: live from here on.
      client.state = 'LIVE';
      this.send(client, { type: 'replay_complete', matchId: client.matchId, lastSeq: client.lastSentSeq });
    } catch (error) {
      console.error('[ws] replay failed', error);
      client.ws.close(1011, 'Replay failed');
    }
  }

  private fanout(event: RealtimeEvent): void {
    const set = this.byMatch.get(event.matchId);
    if (!set) return;
    for (const client of set) {
      if (client.state === 'REPLAYING') {
        if (client.buffer.length < 5000) client.buffer.push(event);
        continue;
      }
      if (event.type === 'ball') {
        const seq = event.seq ?? 0;
        if (seq <= client.lastSentSeq) continue;
        client.lastSentSeq = seq;
      }
      this.send(client, event);
    }
  }

  private send(client: Client, event: unknown): void {
    if (client.ws.readyState !== WebSocket.OPEN) return;
    try {
      client.ws.send(JSON.stringify(event));
    } catch {
      /* socket is closing */
    }
  }

  private removeClient(client: Client): void {
    this.clients.delete(client.ws);
    const set = this.byMatch.get(client.matchId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) this.byMatch.delete(client.matchId);
  }

  close(): void {
    for (const client of this.clients.values()) client.ws.close(1001, 'Server shutting down');
    this.clients.clear();
    this.byMatch.clear();
    this.wss?.close();
  }
}
