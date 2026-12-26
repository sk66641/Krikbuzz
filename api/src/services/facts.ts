import {
  BallRecord,
  InningsState,
  MatchState,
  bowlerEconomy,
  bowlerOvers,
  oversString,
  runRate,
  strikeRate,
} from '../cricket/engine';
import { BallRow } from '../store/types';

export interface FactSheet {
  matchId: string;
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  score: { runs: number; wickets: number; overs: string; runRate: number };
  target: number | null;
  ballsRemaining: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number; total: number };
  partnership: { runs: number; balls: number };
  batters: {
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    out: boolean;
    onStrike: boolean;
    dismissal: string | null;
  }[];
  bowlers: { name: string; overs: string; runs: number; wickets: number; economy: number; maidens: number; current: boolean }[];
  topScorer: { name: string; runs: number; balls: number; fours: number; sixes: number } | null;
  topWicketTaker: { name: string; wickets: number; runs: number; overs: string } | null;
  bestEconomy: { name: string; economy: number; wickets: number; overs: string } | null;
  overByOver: { over: number; runs: number }[];
  fallOfWickets: { wicket: number; runs: number; over: string; batter: string }[];
  lastFiveOvers: { runs: number; wickets: number };
  last12Balls: string[];
  previousInnings: {
    battingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    topScorer: { name: string; runs: number } | null;
  } | null;
}

function describeBall(ball: BallRow): string {
  const extras = ball.extraType ? ` (${ball.extraType})` : '';
  if (ball.isWicket) return `${ball.over}.${ball.ballInOver} ${ball.bowler} to ${ball.batsman}: WICKET (${ball.wicketType}), ${ball.runs} run(s)${extras}`;
  return `${ball.over}.${ball.ballInOver} ${ball.bowler} to ${ball.batsman}: ${ball.runs} run(s)${extras}`;
}

export function buildFactSheet(state: MatchState, balls: BallRow[]): FactSheet {
  const ing: InningsState = state.innings;
  const batters = ing.batters.map((b, index) => ({
    name: b.name,
    runs: b.runs,
    balls: b.balls,
    fours: b.fours,
    sixes: b.sixes,
    strikeRate: strikeRate(b.runs, b.balls),
    out: b.out,
    onStrike: index === ing.striker && !b.out,
    dismissal: b.dismissal,
  }));
  const bowlers = ing.bowlers.map((b, index) => ({
    name: b.name,
    overs: bowlerOvers(b.balls),
    runs: b.runs,
    wickets: b.wickets,
    economy: bowlerEconomy(b.runs, b.balls),
    maidens: b.maidens,
    current: index === ing.bowlerIndex,
  }));

  const topScorerRow = [...batters].filter((b) => b.runs > 0 || b.balls > 0).sort((a, b) => b.runs - a.runs)[0] ?? null;
  const wicketRow = [...bowlers].filter((b) => b.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0] ?? null;
  const economyRow =
    [...bowlers].filter((b) => b.overs !== '0.0').sort((a, b) => a.economy - b.economy)[0] ?? null;

  const overByOver = ing.overRuns.map((runs, index) => ({ over: index, runs }));
  if (ing.currentOverRuns > 0) overByOver.push({ over: Math.floor(ing.legalBalls / 6), runs: ing.currentOverRuns });

  const inningsBalls = balls.filter((b) => b.innings === ing.number);
  const recentOvers = [...new Set(inningsBalls.map((b) => b.over))].slice(-5);
  const lastFive = inningsBalls.filter((b) => recentOvers.includes(b.over));

  const first = state.firstInnings;
  const firstTop = first ? [...first.batters].sort((a, b) => b.runs - a.runs)[0] : null;

  return {
    matchId: state.matchId,
    innings: ing.number,
    battingTeam: ing.battingTeam,
    bowlingTeam: ing.bowlingTeam,
    score: {
      runs: ing.runs,
      wickets: ing.wickets,
      overs: oversString(ing.legalBalls),
      runRate: runRate(ing.runs, ing.legalBalls),
    },
    target: ing.target,
    ballsRemaining: Math.max(0, 120 - ing.legalBalls),
    extras: {
      ...ing.extras,
      total: ing.extras.wides + ing.extras.noBalls + ing.extras.byes + ing.extras.legByes,
    },
    partnership: { ...ing.partnership },
    batters,
    bowlers,
    topScorer: topScorerRow
      ? { name: topScorerRow.name, runs: topScorerRow.runs, balls: topScorerRow.balls, fours: topScorerRow.fours, sixes: topScorerRow.sixes }
      : null,
    topWicketTaker: wicketRow ? { name: wicketRow.name, wickets: wicketRow.wickets, runs: wicketRow.runs, overs: wicketRow.overs } : null,
    bestEconomy: economyRow ? { name: economyRow.name, economy: economyRow.economy, wickets: economyRow.wickets, overs: economyRow.overs } : null,
    overByOver,
    fallOfWickets: ing.fow,
    lastFiveOvers: { runs: lastFive.reduce((s, b) => s + b.runs, 0), wickets: lastFive.filter((b) => b.isWicket).length },
    last12Balls: inningsBalls.slice(-12).map(describeBall),
    previousInnings: first
      ? {
          battingTeam: first.battingTeam,
          runs: first.runs,
          wickets: first.wickets,
          overs: oversString(first.legalBalls),
          topScorer: firstTop ? { name: firstTop.name, runs: firstTop.runs } : null,
        }
      : null,
  };
}

/** Innings fact sheet used for the G2 three-bullet summary. */
export function buildInningsFactSheet(ing: InningsState) {
  const batters = ing.batters
    .filter((b) => b.balls > 0)
    .map((b) => ({ name: b.name, runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, strikeRate: strikeRate(b.runs, b.balls), out: b.out }));
  const bowlers = ing.bowlers
    .filter((b) => b.balls > 0)
    .map((b) => ({ name: b.name, overs: bowlerOvers(b.balls), runs: b.runs, wickets: b.wickets, economy: bowlerEconomy(b.runs, b.balls) }));
  return {
    innings: ing.number,
    battingTeam: ing.battingTeam,
    bowlingTeam: ing.bowlingTeam,
    runs: ing.runs,
    wickets: ing.wickets,
    overs: oversString(ing.legalBalls),
    runRate: runRate(ing.runs, ing.legalBalls),
    extras: ing.extras,
    topScorer: [...batters].sort((a, b) => b.runs - a.runs)[0] ?? null,
    topWicketTaker: [...bowlers].sort((a, b) => b.wickets - a.wickets)[0] ?? null,
    bestEconomy: [...bowlers].sort((a, b) => a.economy - b.economy)[0] ?? null,
    overByOver: ing.overRuns,
    fallOfWickets: ing.fow,
  };
}

export function ballToFact(ball: BallRecord) {
  return {
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ballInOver: ball.ballInOver,
    batsman: ball.batsman,
    nonStriker: ball.nonStriker,
    bowler: ball.bowler,
    runs: ball.runs,
    extraType: ball.extraType,
    wicketType: ball.wicketType,
    scoreboard: ball.scoreboard,
  };
}
