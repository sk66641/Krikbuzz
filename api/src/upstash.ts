import { Redis } from '@upstash/redis';
import { config } from './config';

/**
 * Upstash REST client (serverless friendly: works over HTTPS, no TCP socket).
 * Pub/Sub and the distributed lock still use the TCP client in `redis.ts`;
 * this client is the fallback for the rate limiter when TCP is not available.
 */
export const upstash =
  config.upstashRestUrl && config.upstashRestToken
    ? new Redis({ url: config.upstashRestUrl, token: config.upstashRestToken })
    : null;
