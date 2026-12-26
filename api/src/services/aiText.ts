import { BallRecord } from '../cricket/engine';
import { generateJson, generateText } from '../ai/gemini';
import { buildInningsFactSheet, ballToFact } from './facts';
import { InningsState } from '../cricket/engine';

const COMMENTARY_SYSTEM =
  'You are a world-class T20 cricket broadcast commentator. Write ONE punchy broadcast-style commentary line (maximum 22 words) strictly from the ball JSON provided. Never invent match history, scores, players or numbers that are not in the input JSON. No quotes, no emojis, no preamble.';

/** Deterministic grounded lines used when Gemini is unavailable. */
export function fallbackCommentary(ball: BallRecord): string {
  const { batsman, bowler, runs, extraType, wicketType, isWicket } = ball;
  const overBall = `${ball.over}.${ball.ballInOver}`;
  if (isWicket) return `WICKET at ${overBall}! ${bowler} gets ${batsman} ${wicketType ? `with a ${wicketType}` : ''} — a huge breakthrough.`;
  if (extraType === 'WIDE') return `Wide called at ${overBall}, ${bowler} sprays it down the leg side.`;
  if (extraType === 'NO_BALL') return `No-ball at ${overBall}! ${bowler} oversteps, and ${runs} run(s) come off it.`;
  if (extraType === 'BYE') return `Byes at ${overBall}, ${runs} run(s) as the keeper misses.`;
  if (extraType === 'LEG_BYE') return `Leg byes at ${overBall}, ${runs} run(s) added.`;
  if (runs === 6) return `BOOM! ${batsman} launches ${bowler} over the ropes for SIX at ${overBall}.`;
  if (runs === 4) return `CRACK! ${batsman} drills ${bowler} through the gap for FOUR at ${overBall}.`;
  if (runs === 0) return `Dot ball at ${overBall}, ${bowler} keeps ${batsman} quiet.`;
  return `${batsman} takes ${runs} run(s) off ${bowler} at ${overBall}.`;
}

/**
 * Not every ball needs an AI line. Wickets, boundaries and the last ball of
 * each over get one; other balls reuse the fast template so the free-tier
 * request budget is never spent on ordinary deliveries.
 */
export function shouldUseAiCommentary(ball: BallRecord): boolean {
  if (ball.isWicket || ball.runs >= 4) return true;
  if (ball.extraType) return true;
  return ball.ballInOver >= 6;
}

export async function generateCommentary(ball: BallRecord): Promise<string> {
  if (!shouldUseAiCommentary(ball)) return fallbackCommentary(ball);

  const text = await generateText({
    prompt: JSON.stringify(ballToFact(ball)),
    systemInstruction: COMMENTARY_SYSTEM,
    temperature: 0.9,
    maxOutputTokens: 80,
    timeoutMs: 6000,
    // Never queue a ball's commentary: if no slot is free, use the template now.
    queueWaitMs: 0,
  });
  if (!text) return fallbackCommentary(ball);
  const words = text.replace(/^["']|["']$/g, '').split(/\s+/).slice(0, 22);
  return words.join(' ');
}

export function fallbackInningsSummary(ing: InningsState): string[] {
  const fs = buildInningsFactSheet(ing);
  const bullets: string[] = [];
  bullets.push(
    `${fs.battingTeam} finished on ${fs.runs}/${fs.wickets} after ${fs.overs} overs at a run rate of ${fs.runRate}.`,
  );
  if (fs.topScorer) {
    bullets.push(`${fs.topScorer.name} top-scored with ${fs.topScorer.runs} runs from ${fs.topScorer.balls} balls, hitting ${fs.topScorer.fours} fours and ${fs.topScorer.sixes} sixes.`);
  } else {
    bullets.push('No batter faced a delivery in this innings.');
  }
  if (fs.topWicketTaker) {
    bullets.push(`${fs.topWicketTaker.name} led the bowling with ${fs.topWicketTaker.wickets} wicket(s) for ${fs.topWicketTaker.runs} runs from ${fs.topWicketTaker.overs} overs.`);
  } else {
    bullets.push('No wickets fell in this innings.');
  }
  return bullets;
}

/**
 * Three-bullet AI innings summary, strictly grounded in the innings fact sheet.
 * Runs off the hot path; the ball feed never waits for it.
 */
export async function generateInningsSummary(ing: InningsState): Promise<string[]> {
  const fs = buildInningsFactSheet(ing);
  const result = await generateJson<{ highlights?: string[] }>({
    prompt: `INNINGS_DATA:\n${JSON.stringify(fs)}`,
    systemInstruction:
      'You are Krikbuzz AI. Write exactly 3 short innings highlight bullets for a T20 broadcast. Use ONLY facts and numbers present in INNINGS_DATA. Never invent a player, number or event. Reply as JSON: {"highlights": ["...", "...", "..."]}. Each bullet is at most 18 words.',
    temperature: 0.4,
  });
  const highlights = result?.highlights?.filter((line) => typeof line === 'string' && line.trim()).slice(0, 3);
  if (!highlights || highlights.length < 3) {
    const fallback = fallbackInningsSummary(ing);
    return [...(highlights ?? []), ...fallback].slice(0, 3);
  }
  return highlights;
}
