import { randomUUID } from 'crypto';
import { Bucket, MatchState } from '../cricket/engine';
import { BallRow, ChatRow, LeaderRow, MatchRow, PredictionRow, Store, UserRow } from './types';

interface StoredMatch {
  id: string;
  name: string;
  status: string;
  simState: MatchState | null;
}

/**
 * In-memory store. Same contract as the MongoDB store; used for
 * local development and the automated test suite when no database is available.
 */
export class MemoryStore implements Store {
  private users = new Map<string, UserRow>();
  private matches = new Map<string, StoredMatch>();
  private balls = new Map<string, BallRow[]>();
  private predictions = new Map<string, PredictionRow>();
  private chats = new Map<string, ChatRow[]>();
  private inningsSummaries = new Map<string, { innings: number; highlights: string[]; createdAt: string }[]>();

  async init(): Promise<void> {}
  async close(): Promise<void> {}

  async createUser(input: { email: string; name: string; passwordHash: string; role?: 'fan' | 'admin' }): Promise<UserRow> {
    const user: UserRow = {
      id: randomUUID(),
      email: input.email.toLowerCase(),
      name: input.name,
      passwordHash: input.passwordHash,
      role: input.role ?? 'fan',
    };
    this.users.set(user.id, user);
    return user;
  }

  async findUserByEmail(email: string): Promise<UserRow | null> {
    const target = email.toLowerCase();
    for (const user of this.users.values()) if (user.email === target) return user;
    return null;
  }

  async findUserById(id: string): Promise<UserRow | null> {
    return this.users.get(id) ?? null;
  }

  async upsertAdmin(input: { email: string; name: string; passwordHash: string }): Promise<void> {
    const existing = await this.findUserByEmail(input.email);
    if (existing) {
      existing.role = 'admin';
      existing.passwordHash = input.passwordHash;
      existing.name = input.name;
      return;
    }
    await this.createUser({ ...input, role: 'admin' });
  }

  async ensureMatch(input: { id: string; name: string; simState: MatchState }): Promise<void> {
    if (!this.matches.has(input.id)) {
      this.matches.set(input.id, {
        id: input.id,
        name: input.name,
        status: 'live',
        simState: input.simState,
      });
    }
  }

  async getMatch(id: string): Promise<MatchRow | null> {
    return this.matches.get(id) ?? null;
  }

  async saveMatchState(id: string, state: MatchState): Promise<void> {
    const match = this.matches.get(id);
    if (match) match.simState = state;
  }

  async insertBall(ball: BallRow): Promise<void> {
    const list = this.balls.get(ball.matchId) ?? [];
    if (list.some((b) => b.seq === ball.seq)) return;
    list.push({ ...ball });
    list.sort((a, b) => a.seq - b.seq);
    this.balls.set(ball.matchId, list);
  }

  async ballsAfter(matchId: string, since: number): Promise<BallRow[]> {
    return (this.balls.get(matchId) ?? []).filter((b) => b.seq > since).map((b) => ({ ...b }));
  }

  async lastBall(matchId: string): Promise<BallRow | null> {
    const list = this.balls.get(matchId) ?? [];
    return list.length ? { ...list[list.length - 1] } : null;
  }

  async ballsInOver(matchId: string, innings: number, over: number): Promise<BallRow[]> {
    return (this.balls.get(matchId) ?? []).filter((b) => b.innings === innings && b.over === over).map((b) => ({ ...b }));
  }

  async setCommentary(matchId: string, seq: number, commentary: string): Promise<void> {
    const ball = (this.balls.get(matchId) ?? []).find((b) => b.seq === seq);
    if (ball) ball.commentary = commentary;
  }

  async createPrediction(input: {
    userId: string;
    matchId: string;
    innings: number;
    over: number;
    bucket: Bucket;
  }): Promise<PredictionRow | null> {
    const key = `${input.userId}:${input.matchId}:${input.innings}:${input.over}`;
    if (this.predictions.has(key)) return null;
    const row: PredictionRow = {
      id: randomUUID(),
      ...input,
      points: 0,
      createdAt: new Date().toISOString(),
    };
    this.predictions.set(key, row);
    return { ...row };
  }

  async predictionsForOver(matchId: string, innings: number, over: number): Promise<PredictionRow[]> {
    return [...this.predictions.values()]
      .filter((p) => p.matchId === matchId && p.innings === innings && p.over === over)
      .map((p) => ({ ...p }));
  }

  async setPredictionPoints(id: string, points: number): Promise<void> {
    for (const p of this.predictions.values()) {
      if (p.id === id) {
        p.points = points;
        return;
      }
    }
  }

  async predictionsForUser(matchId: string, userId: string): Promise<PredictionRow[]> {
    return [...this.predictions.values()]
      .filter((p) => p.matchId === matchId && p.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => ({ ...p }));
  }

  async leaderboard(matchId: string): Promise<LeaderRow[]> {
    const byUser = new Map<string, LeaderRow>();
    for (const p of this.predictions.values()) {
      if (p.matchId !== matchId) continue;
      const user = this.users.get(p.userId);
      if (!user) continue;
      const row = byUser.get(p.userId) ?? {
        userId: p.userId,
        name: user.name,
        points: 0,
        exactHits: 0,
        totalPredictions: 0,
        rank: 0,
      };
      row.points += p.points;
      row.exactHits += p.points === 10 ? 1 : 0;
      row.totalPredictions += 1;
      byUser.set(p.userId, row);
    }
    return [...byUser.values()]
      .sort((a, b) => b.points - a.points || b.exactHits - a.exactHits || a.name.localeCompare(b.name))
      .map((row, index) => ({ ...row, rank: index + 1 }));
  }

  async addChat(input: Omit<ChatRow, 'id' | 'createdAt'>): Promise<ChatRow> {
    const row: ChatRow = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
    const list = this.chats.get(input.matchId) ?? [];
    list.push(row);
    if (list.length > 300) list.splice(0, list.length - 300);
    this.chats.set(input.matchId, list);
    return { ...row };
  }

  async chatHistory(matchId: string, limit = 100): Promise<ChatRow[]> {
    return (this.chats.get(matchId) ?? []).slice(-limit).map((c) => ({ ...c }));
  }

  async saveSummary(matchId: string, innings: number, highlights: string[]): Promise<void> {
    const list = this.inningsSummaries.get(matchId) ?? [];
    list.push({ innings, highlights, createdAt: new Date().toISOString() });
    this.inningsSummaries.set(matchId, list);
  }

  async summaries(matchId: string): Promise<{ innings: number; highlights: string[]; createdAt: string }[]> {
    return (this.inningsSummaries.get(matchId) ?? []).map((s) => ({ ...s }));
  }
}
