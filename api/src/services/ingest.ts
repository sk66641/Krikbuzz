import {
  BallRecord,
  DeliveryInput,
  InningsState,
  MatchState,
  advanceInnings,
  currentOver,
  deliver,
  predictionPoints,
} from '../cricket/engine';
import { redis } from '../redis';
import { publishEvent } from '../realtime/bus';
import { ballEvent } from '../realtime/hub';
import { BallRow, Store } from '../store/types';
import { generateCommentary, generateInningsSummary } from './aiText';

export interface IngestResult {
  seq: number;
  state: MatchState;
  ball: BallRecord;
}

function toRow(ball: BallRecord): BallRow {
  return {
    matchId: ball.matchId,
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ballInOver: ball.ballInOver,
    isLegal: ball.isLegal,
    runs: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    batsman: ball.batsman,
    nonStriker: ball.nonStriker,
    bowler: ball.bowler,
    commentary: ball.commentary,
    scoreRuns: ball.scoreboard.runs,
    scoreWickets: ball.scoreboard.wickets,
    scoreOvers: ball.scoreboard.overs,
    runRate: ball.scoreboard.runRate,
    timestamp: ball.timestamp,
  };
}

async function scoreOver(store: Store, matchId: string, innings: number, over: number, runs: number): Promise<void> {
  const predictions = await store.predictionsForOver(matchId, innings, over);
  for (const prediction of predictions) {
    const points = predictionPoints(prediction.bucket, runs);
    if (points !== prediction.points) await store.setPredictionPoints(prediction.id, points);
  }
  const leaderboard = await store.leaderboard(matchId);
  await publishEvent({ type: 'leaderboard_update', matchId, over: { innings, over, runs }, leaderboard });
}

export async function summariseInnings(store: Store, matchId: string, innings: InningsState): Promise<void> {
  const highlights = await generateInningsSummary(innings);
  await store.saveSummary(matchId, innings.number, highlights);
  await publishEvent({ type: 'innings_summary', matchId, innings: innings.number, highlights });
}

function publishPredictionLock(state: MatchState): void {
  const ing = state.innings;
  const lockAt = new Date(Date.now() + state.speedMs).toISOString();
  void publishEvent({
    type: 'prediction_locked',
    matchId: state.matchId,
    innings: ing.number,
    over: currentOver(ing),
    lockAt,
  });
}

/**
 * Persist one delivery, broadcast it immediately, then do all slow work
 * (AI commentary, innings summary) off the hot path. The ball never waits for
 * an LLM call.
 */
export async function ingestDelivery(
  store: Store,
  matchId: string,
  input: DeliveryInput,
  options: { skipCommentary?: boolean } = {},
): Promise<IngestResult | null> {
  const release = await redis.acquireLock(`kb:ingest:${matchId}`, 5000);
  if (!release) return null;

  try {
    const match = await store.getMatch(matchId);
    if (!match?.simState) throw new Error(`Match ${matchId} not found`);

    const state = match.simState;
    // Guarantee a monotonic sequence even if state lagged behind the ball table.
    const last = await store.lastBall(matchId);
    if (last && last.seq > state.seq) state.seq = last.seq;
    if (options.skipCommentary) {
      // no-op marker for administratve/test flows
    }

    const result = deliver(state, input);
    const row = toRow(result.ball);

    await store.insertBall(row);
    await store.saveMatchState(matchId, result.state);
    await publishEvent(ballEvent(row));

    if (!options.skipCommentary) {
      void generateCommentary(result.ball)
        .then(async (commentary) => {
          await store.setCommentary(matchId, row.seq, commentary);
          await publishEvent({ type: 'commentary_update', matchId, seq: row.seq, commentary });
        })
        .catch((error) => console.warn('[commentary] failed', (error as Error).message));
    }

    if (result.overCompleted) {
      const oc = result.overCompleted;
      await scoreOver(store, matchId, oc.innings, oc.over, oc.runs);
      publishPredictionLock(result.state);
    }

    if (result.inningsEnded) {
      const ended = result.inningsEnded;
      void summariseInnings(store, matchId, ended).catch((error) =>
        console.warn('[innings summary] failed', (error as Error).message),
      );
      if (!result.overCompleted) publishPredictionLock(result.state);
    }

    return { seq: row.seq, state: result.state, ball: result.ball };
  } finally {
    await release();
  }
}

/**
 * Admin control (pause/resume/speed) under the same distributed lock as ball
 * ingestion, so a command from one API node cannot overwrite a ball that the
 * other node is delivering at the same moment.
 */
export async function controlSim(
  store: Store,
  matchId: string,
  mutate: (state: MatchState) => void,
): Promise<MatchState | null> {
  const release = await redis.acquireLock(`kb:ingest:${matchId}`, 5000);
  if (!release) return null;
  try {
    const match = await store.getMatch(matchId);
    if (!match?.simState) return null;
    const state: MatchState = structuredClone(match.simState);
    mutate(state);
    await store.saveMatchState(matchId, state);
    await publishEvent({ type: 'sim_state', matchId, paused: state.paused, speedMs: state.speedMs });
    return state;
  } finally {
    await release();
  }
}

/** Admin: force the current innings to end immediately. */
export async function forceEndInnings(store: Store, matchId: string): Promise<InningsState | null> {
  const release = await redis.acquireLock(`kb:ingest:${matchId}`, 5000);
  if (!release) return null;
  try {
    const match = await store.getMatch(matchId);
    if (!match?.simState) return null;
    const state: MatchState = structuredClone(match.simState);
    const finished: InningsState = structuredClone(state.innings);
    const partialRuns = state.innings.currentOverRuns;
    const partialOver = currentOver(state.innings);

    state.innings.closed = true;
    advanceInnings(state);
    await store.saveMatchState(matchId, state);

    if (finished.currentOverBalls.length > 0) {
      await scoreOver(store, matchId, finished.number, partialOver, partialRuns);
      publishPredictionLock(state);
    }
    void summariseInnings(store, matchId, finished).catch(() => undefined);
    return finished;
  } finally {
    await release();
  }
}

/** Admin: reset the match while keeping seq monotonic for replay safety. */
export async function resetMatch(store: Store, matchId: string): Promise<MatchState | null> {
  const release = await redis.acquireLock(`kb:ingest:${matchId}`, 5000);
  if (!release) return null;
  try {
    const match = await store.getMatch(matchId);
    if (!match) return null;
    const last = await store.lastBall(matchId);
    const seq = Math.max(match.simState?.seq ?? 0, last?.seq ?? 0);
    const { createDemoMatchState } = await import('../cricket/engine');
    const fresh = createDemoMatchState(matchId);
    fresh.seq = seq;
    await store.saveMatchState(matchId, fresh);
    await publishEvent({ type: 'match_reset', matchId, seq });
    publishPredictionLock(fresh);
    return fresh;
  } finally {
    await release();
  }
}
