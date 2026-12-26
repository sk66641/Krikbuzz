export type Bucket = '0-5' | '6-10' | '11+';

export interface Scoreboard {
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
}

export interface BallEvent {
  type: 'ball';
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
  scoreboard: Scoreboard;
  timestamp: string;
}

export interface BallChip {
  label: string;
  runs: number;
  isWicket: boolean;
  isLegal: boolean;
}

export interface BatterLine {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  out: boolean;
  dismissal: string | null;
  onStrike: boolean;
}

export interface BowlerLine {
  name: string;
  balls: number;
  overs: string;
  runs: number;
  wickets: number;
  maidens: number;
  economy: number;
}

export interface InningsLine {
  number: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  legalBalls: number;
  runRate: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; total: number };
  target: number | null;
  closed: boolean;
  partnership: { runs: number; balls: number };
  overRuns: number[];
  currentOver: BallChip[];
  batters: BatterLine[];
  bowlers: BowlerLine[];
  fow: { wicket: number; runs: number; over: string; batter: string }[];
}

export interface TeamBadge {
  name: string;
  code: string;
  flag: string;
}

export interface TeamSummary extends TeamBadge {
  innings: number | null;
  runs: number;
  wickets: number;
  overs: string;
  score: string;
  active: boolean;
}

export interface MatchSummary {
  id: string;
  name: string;
  status: string;
  format: string;
  venue: string;
  innings: number;
  overIndex: number;
  lastSeq: number;
  paused: boolean;
  speedMs: number;
  target: number | null;
  battingTeam: TeamBadge;
  bowlingTeam: TeamBadge;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  score: string;
  teams: TeamSummary[];
  currentBatters: {
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    onStrike: boolean;
  }[];
  currentBowler: {
    name: string;
    overs: string;
    runs: number;
    wickets: number;
    economy: number;
  } | null;
  currentOver: BallChip[];
  partnership: { runs: number; balls: number };
}

export interface Summary {
  innings: number;
  highlights: string[];
  createdAt: string;
}

export interface ScorecardResponse {
  match: MatchSummary;
  innings: InningsLine[];
  summaries: Summary[];
}

export interface LeaderboardRow {
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  totalPredictions: number;
  rank: number;
}

export interface Prediction {
  id: string;
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: Bucket;
  points: number;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface RealtimeMessage {
  type: string;
  matchId?: string;
  seq?: number;
  lastSeq?: number;
  innings?: number;
  over?: number;
  lockAt?: string;
  commentary?: string;
  message?: ChatMessage;
  leaderboard?: LeaderboardRow[];
  highlights?: string[];
  paused?: boolean;
  speedMs?: number;
  [key: string]: unknown;
}

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export type MatchState = 'live' | 'upcoming' | 'ended';

/** Normalised card shape for the ticker, hub grid and match header. */
export interface MatchCard {
  id: string;
  name: string;
  state: MatchState;
  status: string;
  source: 'cricapi' | 'simulator';
  format: string;
  venue: string;
  teams: { name: string; code: string; flag: string; img?: string; score: string; overs: string }[];
  score: string;
  overs: string;
  updatedAt: string | null;
  /** Live extras, present for the simulated match. */
  crr?: number;
  target?: number | null;
  currentOver?: BallChip[];
  batters?: { name: string; runs: number; balls: number; onStrike: boolean }[];
}
