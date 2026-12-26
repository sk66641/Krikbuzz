import { Bucket, MatchState } from '../cricket/engine';

export interface UserRow {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'fan' | 'admin';
}

export interface ChatRow {
  id: string;
  matchId: string;
  userId: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface PredictionRow {
  id: string;
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: Bucket;
  points: number;
  createdAt: string;
}

export interface BallRow {
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  isLegal: boolean;
  runs: number;
  extras: number;
  extraType: string | null;
  isWicket: boolean;
  wicketType: string | null;
  batsman: string;
  nonStriker: string;
  bowler: string;
  commentary: string | null;
  scoreRuns: number;
  scoreWickets: number;
  scoreOvers: string;
  runRate: number;
  timestamp: string;
}

export interface LeaderRow {
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  totalPredictions: number;
  rank: number;
}

export interface MatchRow {
  id: string;
  name: string;
  status: string;
  simState: MatchState | null;
}

export interface Store {
  init(): Promise<void>;
  close(): Promise<void>;
  createUser(input: { email: string; name: string; passwordHash: string; role?: 'fan' | 'admin' }): Promise<UserRow>;
  findUserByEmail(email: string): Promise<UserRow | null>;
  findUserById(id: string): Promise<UserRow | null>;
  upsertAdmin(input: { email: string; name: string; passwordHash: string }): Promise<void>;
  ensureMatch(input: { id: string; name: string; simState: MatchState }): Promise<void>;
  getMatch(id: string): Promise<MatchRow | null>;
  saveMatchState(id: string, state: MatchState): Promise<void>;
  insertBall(ball: BallRow): Promise<void>;
  ballsAfter(matchId: string, since: number): Promise<BallRow[]>;
  lastBall(matchId: string): Promise<BallRow | null>;
  ballsInOver(matchId: string, innings: number, over: number): Promise<BallRow[]>;
  setCommentary(matchId: string, seq: number, commentary: string): Promise<void>;
  createPrediction(input: {
    userId: string;
    matchId: string;
    innings: number;
    over: number;
    bucket: Bucket;
  }): Promise<PredictionRow | null>;
  predictionsForOver(matchId: string, innings: number, over: number): Promise<PredictionRow[]>;
  setPredictionPoints(id: string, points: number): Promise<void>;
  predictionsForUser(matchId: string, userId: string): Promise<PredictionRow[]>;
  leaderboard(matchId: string): Promise<LeaderRow[]>;
  addChat(input: Omit<ChatRow, 'id' | 'createdAt'>): Promise<ChatRow>;
  chatHistory(matchId: string, limit?: number): Promise<ChatRow[]>;
  saveSummary(matchId: string, innings: number, highlights: string[]): Promise<void>;
  summaries(matchId: string): Promise<{ innings: number; highlights: string[]; createdAt: string }[]>;
}
