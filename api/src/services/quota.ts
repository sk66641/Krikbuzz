import { config } from '../config';

export type QuotaMode = 'live_api' | 'simulator_fallback';

export interface QuotaSnapshot {
  provider: 'cricapi';
  used: number;
  limit: number;
  remaining: number;
  buffer: number;
  mode: QuotaMode;
  fallbackActive: boolean;
  reason: string | null;
  lastSyncedAt: string | null;
}

export function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Daily request budget. The counter stops `buffer` requests before the hard
 * limit, so a burst of retries can never exceed the provider quota and break
 * the always-live demo match.
 */
export class QuotaGuard {
  private used = 0;
  private dateKey = utcDateKey();
  private fallback = false;
  private reason: string | null = null;
  private lastSyncedAt: string | null = null;

  constructor(
    private limit = config.cricapiDailyLimit,
    private buffer = config.cricapiBuffer,
  ) {}

  private rollDate(): void {
    const today = utcDateKey();
    if (today !== this.dateKey) {
      this.dateKey = today;
      this.used = 0;
      this.fallback = false;
      this.reason = null;
    }
  }

  get usedCount(): number {
    this.rollDate();
    return this.used;
  }

  /** Reserve one request. False means the caller must use the simulator. */
  reserve(): boolean {
    this.rollDate();
    if (this.used >= Math.max(0, this.limit - this.buffer)) {
      this.activateFallback('Daily CricAPI quota reached');
      return false;
    }
    this.used += 1;
    return true;
  }

  activateFallback(reason: string): void {
    this.fallback = true;
    this.reason = reason;
  }

  clearFallback(): void {
    this.fallback = false;
    this.reason = null;
  }

  markSynced(at = new Date()): void {
    this.lastSyncedAt = at.toISOString();
  }

  get date(): string {
    this.rollDate();
    return this.dateKey;
  }

  snapshot(): QuotaSnapshot {
    this.rollDate();
    const available = Math.max(0, this.limit - this.used);
    return {
      provider: 'cricapi',
      used: this.used,
      limit: this.limit,
      remaining: available,
      buffer: this.buffer,
      mode: this.fallback ? 'simulator_fallback' : 'live_api',
      fallbackActive: this.fallback,
      reason: this.reason,
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  reset(): void {
    this.used = 0;
    this.dateKey = utcDateKey();
    this.fallback = false;
    this.reason = null;
    this.lastSyncedAt = null;
  }
}
