import { config } from '../config';

/**
 * Global Gemini request gate.
 *
 * The free tier allows a small number of requests per minute, so the simulator
 * must never fire one call per ball. This gate keeps every Gemini call (in one
 * API process) under a sliding one-minute window and honours the cooldown that
 * a 429 response asks for. Callers ask for a slot and fall back to template
 * text when no slot is free in time.
 */
const WINDOW_MS = 60_000;
const timestamps: number[] = [];
let cooldownUntil = 0;
let chain: Promise<unknown> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function prune(now: number): void {
  while (timestamps.length > 0 && now - timestamps[0] >= WINDOW_MS) timestamps.shift();
}

export function geminiLimit(): number {
  return Math.max(1, config.geminiRpm);
}

export function cooldownRemainingMs(now = Date.now()): number {
  return Math.max(0, cooldownUntil - now);
}

/** Stop calling Gemini for a while after a 429 / RESOURCE_EXHAUSTED reply. */
export function noteRateLimit(retryAfterMs: number, now = Date.now()): void {
  const wait = Number.isFinite(retryAfterMs) ? Math.max(retryAfterMs, 1_000) : 1_000;
  cooldownUntil = Math.max(cooldownUntil, now + wait);
}

/** Returns 0 when a slot was taken, otherwise the ms until one is free. */
function take(now: number): number {
  prune(now);
  const cool = cooldownRemainingMs(now);
  if (cool > 0) return cool;
  if (timestamps.length < geminiLimit()) {
    timestamps.push(now);
    return 0;
  }
  return Math.max(1, WINDOW_MS - (now - timestamps[0]));
}

/**
 * Reserve one Gemini call.
 * @param waitMs how long the caller is willing to queue for a slot (0 = do not queue).
 */
export async function acquireGeminiSlot(waitMs = 0): Promise<boolean> {
  const attempt = async (): Promise<boolean> => {
    const wait = take(Date.now());
    if (wait === 0) return true;
    if (waitMs <= 0 || wait > waitMs) return false;
    await sleep(wait);
    return take(Date.now()) === 0;
  };
  const run = chain.then(attempt, attempt);
  chain = run.catch(() => undefined);
  return run;
}

export function throttleStats(now = Date.now()): { used: number; limit: number; cooldownMs: number } {
  prune(now);
  return { used: timestamps.length, limit: geminiLimit(), cooldownMs: cooldownRemainingMs(now) };
}

export function resetThrottle(): void {
  timestamps.length = 0;
  cooldownUntil = 0;
  chain = Promise.resolve();
}
