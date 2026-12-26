import { describe, expect, it } from 'vitest';
import {
  BUCKETS,
  DeliveryInput,
  bucketForRuns,
  createDemoMatchState,
  currentOver,
  deliver,
  oversString,
  predictionPoints,
  runRate,
} from '../src/cricket/engine';
import { buildFactSheet } from '../src/services/facts';
import { REFUSAL, deterministicAnswer, isGrounded, isOutOfScope } from '../src/services/ask';
import { BallRow } from '../src/store/types';

function apply(state: ReturnType<typeof createDemoMatchState>, inputs: DeliveryInput[]) {
  let current = state;
  const rows: BallRow[] = [];
  let last = null as ReturnType<typeof deliver> | null;
  for (const input of inputs) {
    last = deliver(current, input);
    current = last.state;
    rows.push({
      matchId: 'demo',
      seq: last.ball.seq,
      innings: last.ball.innings,
      over: last.ball.over,
      ballInOver: last.ball.ballInOver,
      isLegal: last.ball.isLegal,
      runs: last.ball.runs,
      extras: last.ball.extras,
      extraType: last.ball.extraType,
      isWicket: last.ball.isWicket,
      wicketType: last.ball.wicketType,
      batsman: last.ball.batsman,
      nonStriker: last.ball.nonStriker,
      bowler: last.ball.bowler,
      commentary: null,
      scoreRuns: last.ball.scoreboard.runs,
      scoreWickets: last.ball.scoreboard.wickets,
      scoreOvers: last.ball.scoreboard.overs,
      runRate: last.ball.scoreboard.runRate,
      timestamp: last.ball.timestamp,
    });
  }
  return { state: current, rows, last: last! };
}

const dot: DeliveryInput = { runs: 0, extraType: null, wicketType: null };
const single: DeliveryInput = { runs: 1, extraType: null, wicketType: null };
const four: DeliveryInput = { runs: 4, extraType: null, wicketType: null };
const six: DeliveryInput = { runs: 6, extraType: null, wicketType: null };
const wide: DeliveryInput = { runs: 1, extraType: 'WIDE', wicketType: null };
const noBall: DeliveryInput = { runs: 2, extraType: 'NO_BALL', wicketType: null };
const bye: DeliveryInput = { runs: 1, extraType: 'BYE', wicketType: null };
const legBye: DeliveryInput = { runs: 1, extraType: 'LEG_BYE', wicketType: null };

describe('cricket math', () => {
  it('formats overs from legal balls only', () => {
    expect(oversString(0)).toBe('0.0');
    expect(oversString(6)).toBe('1.0');
    expect(oversString(14)).toBe('2.2');
    expect(oversString(39)).toBe('6.3');
  });

  it('computes run rate as runs per over from legal balls', () => {
    expect(runRate(0, 0)).toBe(0);
    expect(runRate(50, 12)).toBe(25);
    expect(runRate(54, 39)).toBe(8.31);
  });

  it('wides add runs but do not advance the over or charge the batter', () => {
    const { state, last } = apply(createDemoMatchState(), [wide]);
    const ing = state.innings;
    expect(ing.runs).toBe(1);
    expect(ing.legalBalls).toBe(0);
    expect(oversString(ing.legalBalls)).toBe('0.0');
    expect(ing.batters[0].balls).toBe(0);
    expect(ing.batters[0].runs).toBe(0);
    expect(ing.bowlers[0].runs).toBe(1);
    expect(ing.bowlers[0].balls).toBe(0);
    expect(ing.extras.wides).toBe(1);
    expect(last.ball.isLegal).toBe(false);
    expect(last.ball.ballInOver).toBe(1);
    expect(ing.currentOverBalls[0].label).toBe('WD');
  });

  it('no-balls add a penalty and bat runs without advancing the over', () => {
    const { state, last } = apply(createDemoMatchState(), [noBall]);
    const ing = state.innings;
    expect(ing.runs).toBe(2);
    expect(ing.legalBalls).toBe(0);
    expect(ing.batters[0].runs).toBe(1);
    expect(ing.batters[0].balls).toBe(0);
    expect(ing.bowlers[0].runs).toBe(2);
    expect(ing.bowlers[0].balls).toBe(0);
    expect(ing.extras.noBalls).toBe(1);
    expect(last.ball.extraType).toBe('NO_BALL');
  });

  it('byes and leg-byes count as legal balls without crediting batter or bowler', () => {
    const { state } = apply(createDemoMatchState(), [bye, legBye]);
    const ing = state.innings;
    expect(ing.legalBalls).toBe(2);
    expect(ing.extras.byes).toBe(1);
    expect(ing.extras.legByes).toBe(1);
    expect(ing.batters[0].runs + ing.batters[1].runs).toBe(0);
    expect(ing.batters[0].balls + ing.batters[1].balls).toBe(2);
    expect(ing.bowlers[0].runs).toBe(0);
    expect(ing.bowlers[0].balls).toBe(2);
    expect(ing.runs).toBe(2);
  });

  it('a full over needs six legal balls and mixes extras correctly', () => {
    const { state, rows } = apply(createDemoMatchState(), [single, wide, four, noBall, dot, single, six, bye]);
    // Legal balls: 1, 4, 0, 1, 6, bye = 6 -> over complete
    const ing = state.innings;
    expect(ing.legalBalls).toBe(6);
    expect(oversString(ing.legalBalls)).toBe('1.0');
    // runs: 1 + 1 + 4 + 2 + 0 + 1 + 6 + 1 = 16
    expect(ing.runs).toBe(16);
    expect(ing.overRuns).toEqual([16]);
    expect(ing.currentOverBalls).toHaveLength(0);
    expect(rows).toHaveLength(8);
    expect(rows.map((r) => r.ballInOver)).toEqual([1, 2, 2, 3, 3, 4, 5, 6]);
    expect(rows[3].over).toBe(0);
    expect(rows[7].over).toBe(0); // last ball of the over still belongs to over 0
    // bowler changed at the end of the over
    expect(state.innings.bowlerIndex).toBe(1);
  });

  it('keeps seq strictly monotonic across innings and resets', () => {
    const inputs: DeliveryInput[] = Array.from({ length: 30 }, (_, i) => (i % 3 === 0 ? four : single));
    const { state, rows } = apply(createDemoMatchState(), inputs);
    for (let i = 1; i < rows.length; i += 1) expect(rows[i].seq).toBe(rows[i - 1].seq + 1);
    expect(rows[rows.length - 1].seq).toBe(30);
    expect(state.seq).toBe(30);
  });

  it('tracks wickets and fall of wickets', () => {
    const wicket: DeliveryInput = { runs: 0, extraType: null, wicketType: 'bowled' };
    const { state, last } = apply(createDemoMatchState(), [four, wicket]);
    expect(last.ball.isWicket).toBe(true);
    expect(last.ball.batsman).toBe('R. Sharma');
    expect(state.innings.wickets).toBe(1);
    expect(state.innings.bowlers[0].wickets).toBe(1);
    expect(state.innings.fow[0]).toMatchObject({ wicket: 1, runs: 4, batter: 'R. Sharma' });
    expect(state.innings.batters[0].out).toBe(true);
    expect(state.innings.batters[state.innings.striker].name).toBe('V. Kohli');
    expect(last.ball.scoreboard).toMatchObject({ runs: 4, wickets: 1, overs: '0.2' });
  });

  it('ends the innings at 10 wickets and starts the second innings with a target', () => {
    const wicket: DeliveryInput = { runs: 0, extraType: null, wicketType: 'bowled' };
    const inputs = Array.from({ length: 10 }, () => wicket);
    const { state, last } = apply(createDemoMatchState(), inputs);
    expect(last.inningsEnded).not.toBeNull();
    expect(last.inningsEnded?.wickets).toBe(10);
    expect(state.inningsNumber).toBe(2);
    expect(state.innings.battingTeam).toBe('Australia');
    expect(state.innings.target).toBe(1);
    expect(state.seq).toBe(10);
  });

  it('ends the innings at 120 legal balls', () => {
    const inputs = Array.from({ length: 120 }, () => single);
    const { state, last } = apply(createDemoMatchState(), inputs);
    expect(last.inningsEnded).not.toBeNull();
    expect(last.inningsEnded?.legalBalls).toBe(120);
    expect(last.inningsEnded?.runs).toBe(120);
    expect(state.inningsNumber).toBe(2);
    expect(state.innings.target).toBe(121);
  });

  it('reports the current over index used for predictions', () => {
    const base = createDemoMatchState();
    expect(currentOver(base.innings)).toBe(0);
    const { state } = apply(base, Array.from({ length: 6 }, () => dot));
    expect(currentOver(state.innings)).toBe(1);
  });
});

describe('prediction scoring', () => {
  it('buckets runs correctly at the boundaries', () => {
    expect(BUCKETS).toEqual(['0-5', '6-10', '11+']);
    expect(bucketForRuns(0)).toBe('0-5');
    expect(bucketForRuns(5)).toBe('0-5');
    expect(bucketForRuns(6)).toBe('6-10');
    expect(bucketForRuns(10)).toBe('6-10');
    expect(bucketForRuns(11)).toBe('11+');
    expect(bucketForRuns(24)).toBe('11+');
  });

  it('awards 10 for exact, 3 for adjacent, 0 otherwise', () => {
    expect(predictionPoints('0-5', 3)).toBe(10);
    expect(predictionPoints('6-10', 9)).toBe(10);
    expect(predictionPoints('11+', 11)).toBe(10);
    expect(predictionPoints('0-5', 7)).toBe(3);
    expect(predictionPoints('6-10', 4)).toBe(3);
    expect(predictionPoints('6-10', 14)).toBe(3);
    expect(predictionPoints('11+', 8)).toBe(3);
    expect(predictionPoints('0-5', 12)).toBe(0);
    expect(predictionPoints('11+', 2)).toBe(0);
    expect(predictionPoints('bogus', 2)).toBe(0);
  });
});

describe('AI fact sheet grounding', () => {
  it('builds exact stats from the deterministic engine', () => {
    const { state, rows } = apply(createDemoMatchState(), [four, six, single, dot, wide, single, single]);
    const facts = buildFactSheet(state, rows);
    expect(facts.score).toEqual({ runs: 14, wickets: 0, overs: '1.0', runRate: 14 });
    expect(facts.topScorer).toMatchObject({ name: 'R. Sharma', runs: 12, balls: 4, fours: 1, sixes: 1 });
    expect(facts.extras.total).toBe(1);
    expect(facts.last12Balls).toHaveLength(7);
    expect(facts.batters.find((b) => b.name === 'S. Gill')).toMatchObject({ runs: 1, balls: 2 });

    const top = deterministicAnswer('Who is the top scorer?', facts);
    expect(top).toContain('R. Sharma');
    expect(top).toContain('12 runs');
    const score = deterministicAnswer('What is the current score?', facts);
    expect(score).toContain('14/0');
    expect(score).toContain('1.0');
    const rate = deterministicAnswer('What is the run rate?', facts);
    expect(rate).toContain('14');
  });

  it('answers top wicket-taker and economy exactly', () => {
    const wicket: DeliveryInput = { runs: 0, extraType: null, wicketType: 'bowled' };
    const { state, rows } = apply(createDemoMatchState(), [wicket, single, dot, dot, dot, dot]);
    const facts = buildFactSheet(state, rows);
    const top = deterministicAnswer('Who has the most wickets?', facts);
    expect(top).toContain('M. Starc');
    expect(top).toContain('1 wicket');
    expect(top).toContain('1.0 overs');
    const eco = deterministicAnswer('Which bowler has the best economy?', facts);
    expect(eco).toContain('M. Starc');
    expect(eco).toContain('1');
  });

  it('does not name a top scorer or wicket-taker before either exists and identifies the current bowler', () => {
    const state = createDemoMatchState();
    const facts = buildFactSheet(state, []);
    expect(facts.topScorer).toBeNull();
    expect(facts.topWicketTaker).toBeNull();
    expect(deterministicAnswer('Who is the top scorer?', facts)).toContain('No batter has faced a ball');
    expect(deterministicAnswer('Who has the most wickets?', facts)).toContain('No wickets have been taken');
    expect(deterministicAnswer('Who is bowling now?', facts)).toContain('M. Starc is set to bowl');
  });

  it('refuses questions outside the match data', () => {
    const { state, rows } = apply(createDemoMatchState(), [four]);
    const facts = buildFactSheet(state, rows);
    expect(isOutOfScope('What is the weather in Mumbai?')).toBe(true);
    expect(isOutOfScope('How old is Virat Kohli?')).toBe(true);
    expect(isOutOfScope('Who will win the match?')).toBe(true);
    expect(deterministicAnswer('What is the weather?', facts)).toBe(REFUSAL);
    expect(deterministicAnswer('Who will win?', facts)).toContain('match data does not contain');
  });

  it('grounding post-check rejects numbers absent from the fact sheet', () => {
    const { state, rows } = apply(createDemoMatchState(), [four, single]);
    const facts = buildFactSheet(state, rows);
    expect(isGrounded('R. Sharma has 5 runs from 2 balls.', facts)).toBe(true);
    expect(isGrounded('R. Sharma has 99 runs from 2 balls.', facts)).toBe(false);
    expect(isGrounded('The run rate is 18.75 and the target is 213.', facts)).toBe(false);
  });
});
