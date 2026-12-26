/**
 * Krikbuzz cricket domain engine.
 *
 * Pure functions that turn a delivery into a fully-updated match state.
 * Legal balls are tracked separately from deliveries so wides/no-balls never
 * advance the over. Sequence numbers are monotonic for the life of a match.
 */

export const MAX_LEGAL_BALLS = 120; // T20 innings
export const MAX_WICKETS = 10;

export const BUCKETS = ['0-5', '6-10', '11+'] as const;
export type Bucket = (typeof BUCKETS)[number];
export type ExtraType = 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | null;

export interface BatterState {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissal: string | null;
}

export interface BowlerState {
  name: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
}

export interface FallOfWicket {
  wicket: number;
  runs: number;
  over: string;
  batter: string;
}

export interface BallChip {
  label: string;
  runs: number;
  isWicket: boolean;
  isLegal: boolean;
}

export interface InningsState {
  number: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number };
  batters: BatterState[];
  nextBatter: number;
  striker: number;
  nonStriker: number;
  bowlers: BowlerState[];
  bowlerIndex: number;
  fow: FallOfWicket[];
  overRuns: number[];
  currentOverRuns: number;
  currentOverBalls: BallChip[];
  partnership: { runs: number; balls: number };
  target: number | null;
  closed: boolean;
}

export interface MatchState {
  matchId: string;
  seq: number;
  inningsNumber: number;
  innings: InningsState;
  firstInnings: InningsState | null;
  completedInnings: InningsState[];
  paused: boolean;
  speedMs: number;
  lastBallAt: string | null;
}

export interface DeliveryInput {
  runs: number;
  extraType: ExtraType;
  wicketType: string | null;
}

export interface Scoreboard {
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
}

export interface BallRecord {
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  isLegal: boolean;
  runs: number;
  extras: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string | null;
  batsman: string;
  nonStriker: string;
  bowler: string;
  commentary: string | null;
  scoreboard: Scoreboard;
  timestamp: string;
}

export interface DeliveryResult {
  state: MatchState;
  ball: BallRecord;
  overCompleted: { innings: number; over: number; runs: number } | null;
  inningsEnded: InningsState | null;
}

interface TeamInfo {
  name: string;
  code: string;
  flag: string;
  batters: string[];
  bowlers: string[];
}

export const TEAMS: Record<string, TeamInfo> = {
  India: {
    name: 'India',
    code: 'IND',
    flag: '🇮🇳',
    batters: [
      'R. Sharma',
      'S. Gill',
      'V. Kohli',
      'S. Iyer',
      'K. Rahul',
      'H. Pandya',
      'R. Jadeja',
      'A. Patel',
      'K. Yadav',
      'J. Bumrah',
      'M. Siraj',
    ],
    bowlers: ['J. Bumrah', 'M. Siraj', 'A. Patel', 'R. Jadeja', 'H. Pandya'],
  },
  Australia: {
    name: 'Australia',
    code: 'AUS',
    flag: '🇦🇺',
    batters: [
      'D. Warner',
      'T. Head',
      'M. Marsh',
      'S. Smith',
      'G. Maxwell',
      'M. Wade',
      'T. David',
      'P. Cummins',
      'M. Starc',
      'A. Zampa',
      'J. Hazlewood',
    ],
    bowlers: ['M. Starc', 'P. Cummins', 'J. Hazlewood', 'A. Zampa', 'G. Maxwell'],
  },
};

export function oversString(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function runRate(runs: number, legalBalls: number): number {
  return legalBalls > 0 ? Number(((runs / legalBalls) * 6).toFixed(2)) : 0;
}

export function bowlerOvers(balls: number): string {
  return oversString(balls);
}

export function bowlerEconomy(runs: number, balls: number): number {
  return balls > 0 ? Number(((runs / balls) * 6).toFixed(2)) : 0;
}

export function strikeRate(runs: number, balls: number): number {
  return balls > 0 ? Number(((runs / balls) * 100).toFixed(2)) : 0;
}

export function bucketForRuns(runs: number): Bucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

const BUCKET_ORDER: Record<Bucket, number> = { '0-5': 0, '6-10': 1, '11+': 2 };

/** 10 points exact bucket, 3 points adjacent bucket, 0 otherwise. */
export function predictionPoints(predicted: string, actualRuns: number): number {
  if (!BUCKETS.includes(predicted as Bucket)) return 0;
  const actual = bucketForRuns(actualRuns);
  if (predicted === actual) return 10;
  return Math.abs(BUCKET_ORDER[predicted as Bucket] - BUCKET_ORDER[actual]) === 1 ? 3 : 0;
}

export function currentOver(innings: InningsState): number {
  return Math.floor(innings.legalBalls / 6);
}

export function scoreboardOf(innings: InningsState): Scoreboard {
  return {
    runs: innings.runs,
    wickets: innings.wickets,
    overs: oversString(innings.legalBalls),
    runRate: runRate(innings.runs, innings.legalBalls),
  };
}

function makeBatters(players: string[]): BatterState[] {
  return players.map((name) => ({
    name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissal: null,
  }));
}

function makeBowlers(players: string[]): BowlerState[] {
  return players.map((name) => ({ name, balls: 0, runs: 0, wickets: 0, maidens: 0 }));
}

export function createInnings(
  number: number,
  battingTeam: string,
  bowlingTeam: string,
  target: number | null = null,
): InningsState {
  const batting = TEAMS[battingTeam];
  const bowling = TEAMS[bowlingTeam];
  const batters = makeBatters(batting.batters);
  return {
    number,
    battingTeam,
    bowlingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    batters,
    nextBatter: 2,
    striker: 0,
    nonStriker: 1,
    bowlers: makeBowlers(bowling.bowlers),
    bowlerIndex: 0,
    fow: [],
    overRuns: [],
    currentOverRuns: 0,
    currentOverBalls: [],
    partnership: { runs: 0, balls: 0 },
    target,
    closed: false,
  };
}

export function createDemoMatchState(matchId = 'demo'): MatchState {
  return {
    matchId,
    seq: 0,
    inningsNumber: 1,
    innings: createInnings(1, 'India', 'Australia'),
    firstInnings: null,
    completedInnings: [],
    paused: false,
    speedMs: 3000,
    lastBallAt: null,
  };
}

function chipFor(input: DeliveryInput, total: number): BallChip {
  const isLegal = input.extraType !== 'WIDE' && input.extraType !== 'NO_BALL';
  let label: string;
  if (input.wicketType) label = 'W';
  else if (input.extraType === 'WIDE') label = 'WD';
  else if (input.extraType === 'NO_BALL') label = 'NB';
  else if (input.extraType === 'BYE') label = 'B';
  else if (input.extraType === 'LEG_BYE') label = 'LB';
  else label = String(total);
  return { label, runs: total, isWicket: Boolean(input.wicketType), isLegal };
}

export function advanceInnings(state: MatchState): void {
  const finished = state.innings;
  finished.closed = true;
  if (state.inningsNumber === 1) {
    state.firstInnings = finished;
    state.inningsNumber = 2;
    state.innings = createInnings(2, finished.bowlingTeam, finished.battingTeam, finished.runs + 1);
  } else {
    state.completedInnings = [...state.completedInnings, finished].slice(-4);
    state.firstInnings = null;
    state.inningsNumber = 1;
    state.innings = createInnings(1, 'India', 'Australia');
  }
}

/**
 * Apply one delivery. Returns a new state (the input is not mutated) and the
 * canonical ball event that is persisted and broadcast.
 */
export function deliver(current: MatchState, input: DeliveryInput): DeliveryResult {
  const state: MatchState = structuredClone(current);
  const ing = state.innings;
  const striker = ing.batters[ing.striker];
  const nonStriker = ing.batters[ing.nonStriker];
  const bowler = ing.bowlers[ing.bowlerIndex];

  const over = Math.floor(ing.legalBalls / 6);
  const ballInOver = (ing.legalBalls % 6) + 1;
  const isWide = input.extraType === 'WIDE';
  const isNoBall = input.extraType === 'NO_BALL';
  const isBye = input.extraType === 'BYE';
  const isLegBye = input.extraType === 'LEG_BYE';
  const isLegal = !isWide && !isNoBall;

  const rawRuns = Math.max(0, Math.round(input.runs));
  let batRuns = 0;
  let extraRuns = 0;
  if (isWide) extraRuns = Math.max(1, rawRuns);
  else if (isNoBall) {
    extraRuns = 1;
    batRuns = Math.max(0, rawRuns - 1);
  } else if (isBye || isLegBye) extraRuns = rawRuns;
  else batRuns = rawRuns;
  const total = batRuns + extraRuns;

  ing.runs += total;
  if (isWide) ing.extras.wides += extraRuns;
  else if (isNoBall) ing.extras.noBalls += extraRuns;
  else if (isBye) ing.extras.byes += extraRuns;
  else if (isLegBye) ing.extras.legByes += extraRuns;

  const conceded = isBye || isLegBye ? 0 : total;
  bowler.runs += conceded;
  if (isLegal) bowler.balls += 1;

  if (isLegal) striker.balls += 1;
  striker.runs += batRuns;
  if (batRuns === 4) striker.fours += 1;
  if (batRuns === 6) striker.sixes += 1;

  ing.partnership.runs += total;
  if (isLegal) ing.partnership.balls += 1;

  if (isLegal) ing.legalBalls += 1;
  ing.currentOverRuns += total;
  ing.currentOverBalls.push(chipFor(input, total));

  const wicketType = input.wicketType;
  if (wicketType) {
    striker.out = true;
    striker.dismissal = `${wicketType} ${isBye || isLegBye ? 'run out' : `b ${bowler.name}`}`.trim();
    if (wicketType !== 'run out') bowler.wickets += 1;
    ing.wickets += 1;
    ing.fow.push({
      wicket: ing.wickets,
      runs: ing.runs,
      over: oversString(ing.legalBalls),
      batter: striker.name,
    });
    ing.partnership = { runs: 0, balls: 0 };
    if (ing.wickets < MAX_WICKETS && ing.nextBatter < ing.batters.length) {
      ing.striker = ing.nextBatter;
      ing.nextBatter += 1;
    }
  }

  // Strike rotation (odd runs, byes/leg-byes change ends).
  const battingRuns = batRuns + (isBye || isLegBye ? extraRuns : 0);
  if (!isWide && battingRuns % 2 === 1) {
    const t = ing.striker;
    ing.striker = ing.nonStriker;
    ing.nonStriker = t;
  } else if (isWide && extraRuns > 1) {
    const t = ing.striker;
    ing.striker = ing.nonStriker;
    ing.nonStriker = t;
  }

  const inningsEnded = ing.wickets >= MAX_WICKETS || ing.legalBalls >= MAX_LEGAL_BALLS || (ing.target !== null && ing.runs >= ing.target);

  let overCompleted: DeliveryResult['overCompleted'] = null;
  if (isLegal && ing.legalBalls % 6 === 0 && !inningsEnded) {
    overCompleted = { innings: ing.number, over, runs: ing.currentOverRuns };
    if (ing.currentOverRuns - ing.extras.byes - ing.extras.legByes === 0) bowler.maidens += 1;
    ing.overRuns.push(ing.currentOverRuns);
    ing.currentOverRuns = 0;
    ing.currentOverBalls = [];
    const t = ing.striker;
    ing.striker = ing.nonStriker;
    ing.nonStriker = t;
    ing.bowlerIndex = (ing.bowlerIndex + 1) % ing.bowlers.length;
  } else if (inningsEnded && ing.currentOverBalls.length > 0) {
    overCompleted = { innings: ing.number, over, runs: ing.currentOverRuns };
    ing.overRuns.push(ing.currentOverRuns);
  }

  const scoreboard = scoreboardOf(ing);
  const seq = state.seq + 1;
  state.seq = seq;
  const timestamp = new Date().toISOString();
  state.lastBallAt = timestamp;

  const ball: BallRecord = {
    matchId: state.matchId,
    seq,
    innings: ing.number,
    over,
    ballInOver,
    isLegal,
    runs: total,
    extras: extraRuns,
    extraType: input.extraType,
    isWicket: Boolean(wicketType),
    wicketType,
    batsman: striker.name,
    nonStriker: nonStriker.name,
    bowler: bowler.name,
    commentary: null,
    scoreboard,
    timestamp,
  };

  const ended = inningsEnded ? structuredClone(ing) : null;
  if (inningsEnded) advanceInnings(state);

  return { state, ball, overCompleted, inningsEnded: ended };
}

export function formatInnings(ing: InningsState) {
  return {
    number: ing.number,
    battingTeam: ing.battingTeam,
    bowlingTeam: ing.bowlingTeam,
    runs: ing.runs,
    wickets: ing.wickets,
    overs: oversString(ing.legalBalls),
    legalBalls: ing.legalBalls,
    runRate: runRate(ing.runs, ing.legalBalls),
    extras: { ...ing.extras, total: ing.extras.wides + ing.extras.noBalls + ing.extras.byes + ing.extras.legByes },
    target: ing.target,
    closed: ing.closed,
    partnership: ing.partnership,
    overRuns: ing.overRuns,
    currentOver: ing.currentOverBalls,
    batters: ing.batters.map((b) => ({
      ...b,
      strikeRate: strikeRate(b.runs, b.balls),
      onStrike: !b.out && ing.batters.indexOf(b) === ing.striker,
    })),
    bowlers: ing.bowlers.map((b) => ({
      ...b,
      overs: bowlerOvers(b.balls),
      economy: bowlerEconomy(b.runs, b.balls),
    })),
    fow: ing.fow,
  };
}
