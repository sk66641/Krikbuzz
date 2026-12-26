import { generateText } from '../ai/gemini';
import { FactSheet } from './facts';

const OUT_OF_SCOPE = [
  'weather',
  'temperature',
  'rain',
  'age',
  'how old',
  'born',
  'birthday',
  'height',
  'wife',
  'girlfriend',
  'salary',
  'net worth',
  'history',
  'historically',
  'record',
  'highest ever',
  'world cup',
  'tomorrow',
  'future',
  'predict who will win',
  'who will win',
  'will win',
  'win probability',
  'odds',
  'betting',
  'stadium capacity',
  'attendance',
  'toss',
  'pitch report',
];

export const REFUSAL =
  'The match data does not contain that information, so I cannot answer it. I can only answer questions about the live scorecard, batters, bowlers, overs and wickets in this match.';

export function isOutOfScope(question: string): boolean {
  const q = question.toLowerCase();
  return OUT_OF_SCOPE.some((term) => q.includes(term));
}

function scoreLine(fs: FactSheet): string {
  return `${fs.battingTeam} are ${fs.score.runs}/${fs.score.wickets} after ${fs.score.overs} overs`;
}

/**
 * Deterministic intent handlers. These guarantee zero-hallucination answers for
 * the most common stats questions even when Gemini is unavailable.
 */
export function deterministicAnswer(question: string, fs: FactSheet): string | null {
  const q = question.toLowerCase().replace(/\s+/g, ' ').trim();
  if (isOutOfScope(q)) return REFUSAL;

  if (/(top scorer|most runs|highest scorer|leading run)/.test(q)) {
    if (!fs.topScorer) return 'No batter has faced a ball yet in this innings.';
    const t = fs.topScorer;
    return `${t.name} is the top scorer for ${fs.battingTeam} with ${t.runs} runs from ${t.balls} balls, including ${t.fours} fours and ${t.sixes} sixes.`;
  }
  if (/(most wickets|top wicket|highest wicket|best bowler|leading wicket)/.test(q)) {
    if (!fs.topWicketTaker) return 'No wickets have been taken in this innings yet.';
    const t = fs.topWicketTaker;
    return `${t.name} is the top wicket-taker with ${t.wickets} wicket(s), conceding ${t.runs} runs from ${t.overs} overs.`;
  }
  if (/(economy|economical)/.test(q)) {
    if (!fs.bestEconomy) return 'No bowler has completed an over yet.';
    const b = fs.bestEconomy;
    return `${b.name} has the best economy rate at ${b.economy} runs per over, with ${b.wickets} wicket(s) from ${b.overs} overs.`;
  }
  if (/(run rate|runrate|\bcrr\b|required rate)/.test(q)) {
    if (fs.target !== null) {
      const need = fs.target - fs.score.runs;
      return `The current run rate is ${fs.score.runRate}. ${fs.battingTeam} need ${need} more runs from ${fs.ballsRemaining} balls to reach the target of ${fs.target}.`;
    }
    return `${fs.battingTeam}'s current run rate is ${fs.score.runRate} after ${fs.score.overs} overs.`;
  }
  if (/(target|chase|need to win|required)/.test(q)) {
    if (fs.target === null) return 'There is no target yet. The first innings is still in progress.';
    return `${fs.battingTeam} need ${Math.max(0, fs.target - fs.score.runs)} runs from ${fs.ballsRemaining} balls. The target is ${fs.target}.`;
  }
  if (/(extras)/.test(q)) {
    const e = fs.extras;
    return `There are ${e.total} extras: ${e.wides} wides, ${e.noBalls} no-balls, ${e.byes} byes and ${e.legByes} leg-byes.`;
  }
  if (/(partnership)/.test(q)) {
    return `The current partnership is ${fs.partnership.runs} runs from ${fs.partnership.balls} balls.`;
  }
  if (/(fall of wicket|wickets fell|wicket fell)/.test(q)) {
    if (!fs.fallOfWickets.length) return 'No wickets have fallen in this innings.';
    const list = fs.fallOfWickets.map((w) => `${w.wicket}-${w.runs} (${w.batter}, ${w.over} ov)`).join('; ');
    return `Fall of wickets: ${list}.`;
  }
  if (/(last 5 overs|last five overs|recent overs)/.test(q) && /(wicket|run)/.test(q)) {
    return `In the last five overs, ${fs.lastFiveOvers.runs} runs were scored and ${fs.lastFiveOvers.wickets} wicket(s) fell.`;
  }
  if (/(who is batting|who's batting|on strike|batsmen|batting now)/.test(q)) {
    const onStrike = fs.batters.find((b) => b.onStrike);
    const notOut = fs.batters.filter((b) => !b.out && b.balls > 0 && !b.onStrike);
    const other = notOut[notOut.length - 1];
    if (!onStrike) return 'No batter is at the crease right now.';
    return `${onStrike.name} is on strike with ${onStrike.runs} runs from ${onStrike.balls} balls${other ? `, and ${other.name} is at the other end on ${other.runs} from ${other.balls}` : ''}.`;
  }
  if (/(sixes|fours|boundaries)/.test(q)) {
    const fours = fs.batters.reduce((s, b) => s + b.fours, 0);
    const sixes = fs.batters.reduce((s, b) => s + b.sixes, 0);
    return `${fs.battingTeam} have hit ${fours} fours and ${sixes} sixes in this innings.`;
  }
  if (/(current bowler|who is bowling|bowling now)/.test(q)) {
    const current = fs.bowlers.find((b) => b.current);
    if (!current) return 'No bowler has bowled yet in this innings.';
    if (current.overs === '0.0') return `${current.name} is set to bowl the current over; no balls have been bowled yet.`;
    return `${current.name} has figures of ${current.wickets}/${current.runs} from ${current.overs} overs, with an economy of ${current.economy}.`;
  }
  if (/(balls remaining|overs remaining|how many overs)/.test(q)) {
    return `${fs.battingTeam} have ${fs.ballsRemaining} balls remaining in this innings (${fs.score.overs} overs bowled).`;
  }
  if (/(current score|what is the score|what's the score|score|how many runs)/.test(q)) {
    return `${scoreLine(fs)}. ${fs.topScorer ? `${fs.topScorer.name} has ${fs.topScorer.runs} runs.` : ''}`.trim();
  }
  return null;
}

const NUMERIC = /\d+(?:\.\d+)?/g;

/** Reject LLM answers that contain numbers absent from the fact sheet. */
export function isGrounded(answer: string, fs: FactSheet): boolean {
  const source = JSON.stringify(fs);
  const allowed = new Set(source.match(NUMERIC) ?? []);
  const tokens = answer.match(NUMERIC) ?? [];
  return tokens.every((token) => allowed.has(token));
}

export function summaryFallback(fs: FactSheet): string {
  return `${scoreLine(fs)}, with a run rate of ${fs.score.runRate}. Ask me about the top scorer, bowlers, extras, partnerships or the last five overs.`;
}

export async function answerQuestion(question: string, fs: FactSheet): Promise<string> {
  if (isOutOfScope(question)) return REFUSAL;

  const deterministic = deterministicAnswer(question, fs);
  if (deterministic) return deterministic;

  const answer = await generateText({
    prompt: `QUESTION: ${question}\n\nMATCH_DATA:\n${JSON.stringify(fs)}`,
    systemInstruction:
      'You are Krikbuzz AI, the live cricket match assistant. Answer ONLY using the provided MATCH_DATA JSON. NEVER invent, estimate or extrapolate any number, player or event that is not explicitly present in MATCH_DATA. If the question asks for something not in MATCH_DATA (weather, player age, historical records, future outcomes, predictions, odds), refuse and state that the match data does not contain that information. Keep the answer to at most 2 short sentences and use the exact numbers from MATCH_DATA.',
    temperature: 0.1,
    maxOutputTokens: 180,
    timeoutMs: 8000,
  });

  if (!answer) return summaryFallback(fs);
  if (!isGrounded(answer, fs)) return summaryFallback(fs);
  return answer;
}
