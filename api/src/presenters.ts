import { TEAMS, formatInnings, bowlerEconomy, bowlerOvers, currentOver } from './cricket/engine';
import { MatchRow, Store } from './store/types';

export function teamBadge(name: string) {
  const team = TEAMS[name];
  return { name, code: team?.code ?? name.slice(0, 3).toUpperCase(), flag: team?.flag ?? '🏏' };
}

export function matchSummary(match: MatchRow) {
  const state = match.simState;
  if (!state) {
    return { id: match.id, name: match.name, status: match.status, lastSeq: 0 };
  }
  const ing = state.innings;
  const first = state.firstInnings;
  const current = teamBadge(ing.battingTeam);
  const opponent = teamBadge(ing.bowlingTeam);
  const currentBowler = ing.bowlers[ing.bowlerIndex];

  return {
    id: match.id,
    name: match.name,
    status: match.status,
    format: 'T20',
    venue: 'Wankhede Stadium, Mumbai',
    innings: ing.number,
    overIndex: currentOver(ing),
    lastSeq: state.seq,
    paused: state.paused,
    speedMs: state.speedMs,
    target: ing.target,
    battingTeam: current,
    bowlingTeam: opponent,
    runs: ing.runs,
    wickets: ing.wickets,
    overs: `${Math.floor(ing.legalBalls / 6)}.${ing.legalBalls % 6}`,
    runRate: ing.legalBalls > 0 ? Number(((ing.runs / ing.legalBalls) * 6).toFixed(2)) : 0,
    score: `${ing.runs}/${ing.wickets}`,
    teams: [
      {
        ...current,
        innings: ing.number,
        runs: ing.runs,
        wickets: ing.wickets,
        overs: `${Math.floor(ing.legalBalls / 6)}.${ing.legalBalls % 6}`,
        score: `${ing.runs}/${ing.wickets}`,
        active: true,
      },
      {
        ...opponent,
        innings: first?.number ?? null,
        runs: first?.runs ?? 0,
        wickets: first?.wickets ?? 0,
        overs: first ? `${Math.floor(first.legalBalls / 6)}.${first.legalBalls % 6}` : '0.0',
        score: first ? `${first.runs}/${first.wickets}` : '—',
        active: false,
      },
    ],
    currentBatters: [ing.batters[ing.striker], ing.batters[ing.nonStriker]]
      .filter(Boolean)
      .map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(2)) : 0,
        onStrike: ing.batters.indexOf(b) === ing.striker,
      })),
    currentBowler: currentBowler
      ? {
          name: currentBowler.name,
          overs: bowlerOvers(currentBowler.balls),
          runs: currentBowler.runs,
          wickets: currentBowler.wickets,
          economy: bowlerEconomy(currentBowler.runs, currentBowler.balls),
        }
      : null,
    currentOver: ing.currentOverBalls,
    partnership: ing.partnership,
    result:
      state.completedInnings.length > 0
        ? state.completedInnings[state.completedInnings.length - 1].closed
        : null,
  };
}

export async function buildScorecard(store: Store, matchId: string) {
  const match = await store.getMatch(matchId);
  if (!match?.simState) return null;
  const state = match.simState;
  const innings = [state.firstInnings, state.innings].filter((x) => x !== null).map((x) => formatInnings(x!));
  const summaries = await store.summaries(matchId);
  return { match: matchSummary(match), innings, summaries };
}
