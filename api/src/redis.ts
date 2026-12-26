import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { config } from './config';
import { upstash } from './upstash';

/**
 * Redis-backed primitives with in-memory fallbacks. Pub/Sub, the distributed
 * simulator lock, and the sliding-window chat limiter all use this service.
 */
class RedisService {
  client: Redis | null = null;
  sub: Redis | null = null;
  available = false;
  private initPromise: Promise<void> | null = null;
  private nodeId = randomUUID();
  private memoryLocks = new Map<string, { owner: string; expiresAt: number }>();
  private memoryWindows = new Map<string, number[]>();

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      if (!config.redisUrl) return;
      try {
        this.client = new Redis(config.redisUrl, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          connectTimeout: 1500,
          retryStrategy: () => null,
        });
        this.client.on('error', () => {});
        await this.client.connect();
        this.sub = this.client.duplicate();
        await this.sub.connect();
        this.available = true;
      } catch (error) {
        console.warn('[redis] unavailable, using in-memory fallbacks:', (error as Error).message);
        this.available = false;
      }
    })();
    return this.initPromise;
  }

  async publish(channel: string, payload: string): Promise<boolean> {
    if (!this.available || !this.client) return false;
    try {
      await this.client.publish(channel, payload);
      return true;
    } catch {
      return false;
    }
  }

  async subscribe(channel: string, handler: (message: string) => void): Promise<boolean> {
    if (!this.available || !this.sub) return false;
    await this.sub.subscribe(channel);
    this.sub.on('message', (incoming: string, message: string) => {
      if (incoming === channel) handler(message);
    });
    return true;
  }

  /** Sliding window limiter. Returns true when the request is allowed. */
  async rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
    const now = Date.now();
    if (this.available && this.client) {
      try {
        const member = `${now}-${randomUUID()}`;
        const results = await this.client
          .multi()
          .zremrangebyscore(key, 0, now - windowMs)
          .zadd(key, now, member)
          .zcard(key)
          .pexpire(key, windowMs)
          .exec();
        const count = Number(results?.[2]?.[1] ?? 0);
        return count <= limit;
      } catch {
        // fall through to memory
      }
    }
    if (!this.available && upstash) {
      // Upstash REST fallback: fixed window per key.
      try {
        const restKey = `rl:${key}`;
        const count = await upstash.incr(restKey);
        if (count === 1) await upstash.pexpire(restKey, windowMs);
        return count <= limit;
      } catch {
        // fall through to memory
      }
    }
    const timestamps = (this.memoryWindows.get(key) ?? []).filter((t) => now - t < windowMs);
    timestamps.push(now);
    this.memoryWindows.set(key, timestamps);
    return timestamps.length <= limit;
  }

  /**
   * Best-effort distributed lock. The simulator calls this on every tick so
   * only one API node generates a ball. Returns an async release function.
   */
  async acquireLock(key: string, ttlMs: number): Promise<(() => Promise<void>) | null> {
    if (this.available && this.client) {
      try {
        const ok = await this.client.set(key, this.nodeId, 'PX', ttlMs, 'NX');
        if (ok !== 'OK') return null;
        return async () => {
          try {
            await this.client?.eval(
              'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end',
              1,
              key,
              this.nodeId,
            );
          } catch {
            /* lock expires on its own */
          }
        };
      } catch {
        /* fall through to memory lock */
      }
    }
    const existing = this.memoryLocks.get(key);
    if (existing && existing.expiresAt > Date.now()) return null;
    const owner = randomUUID();
    this.memoryLocks.set(key, { owner, expiresAt: Date.now() + ttlMs });
    return async () => {
      const lock = this.memoryLocks.get(key);
      if (lock?.owner === owner) this.memoryLocks.delete(key);
    };
  }
}

export const redis = new RedisService();
