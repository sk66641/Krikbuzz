import dotenv from 'dotenv';

dotenv.config();

function num(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function resolveDbMode(): 'mongo' | 'memory' {
  const explicit = (process.env.DB_MODE ?? '').toLowerCase();
  if (explicit === 'memory') return 'memory';
  if (explicit === 'mongo' || explicit === 'mongodb') return 'mongo';
  // Auto-detect: a Mongo URI means persistent mode, otherwise pure memory.
  return process.env.MONGODB_URI ? 'mongo' : 'memory';
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: num(process.env.PORT, 4000),
  dbMode: resolveDbMode(),
  mongoUri: process.env.MONGODB_URI ?? '',
  // Upstash gives a TCP URL (rediss://) and a REST pair. The TCP URL drives
  // pub/sub, the lock and the limiter; REST is the serverless fallback.
  redisUrl: process.env.REDIS_URL || process.env.UPSTASH_REDIS_URL || '',
  upstashRestUrl: process.env.UPSTASH_REDIS_REST_URL ?? '',
  upstashRestToken: process.env.UPSTASH_REDIS_REST_TOKEN ?? '',
  jwtSecret: process.env.JWT_SECRET ?? 'krikbuzz-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@krikbuzz.live').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'Admin@123',
  adminName: process.env.ADMIN_NAME ?? 'Krikbuzz Admin',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  geminiTimeoutMs: num(process.env.GEMINI_TIMEOUT_MS, 8000),
  // Free tier allows a handful of requests per minute. Keep every AI call under this.
  geminiRpm: num(process.env.GEMINI_RPM, 10),
  geminiCacheTtlMs: num(process.env.GEMINI_CACHE_TTL_MS, 600_000),
  geminiQueueWaitMs: num(process.env.GEMINI_QUEUE_WAIT_MS, 3_000),
  simEnabled: (process.env.SIM_ENABLED ?? 'true') !== 'false',
  simIntervalMs: num(process.env.SIM_INTERVAL_MS, 3000),
  demoMatchId: process.env.MATCH_ID ?? 'demo',
  // ── CricAPI (cricketdata.org) live scores ────────────────────────────────
  cricapiKey: process.env.CRICAPI_KEY ?? '',
  cricapiBaseUrl: process.env.CRICAPI_BASE_URL ?? 'https://api.cricapi.com/v1',
  cricapiTimeoutMs: num(process.env.CRICAPI_TIMEOUT_MS, 6000),
  // 5 minutes = 12 requests/hour. With 95 usable calls/day this lasts ~8 hours.
  cricapiPollMs: num(process.env.CRICAPI_POLL_MS, 300_000),
  cricapiDailyLimit: num(process.env.CRICAPI_DAILY_LIMIT, 100),
  // Stop before the hard limit so the demo match never loses its feed.
  cricapiBuffer: num(process.env.CRICAPI_BUFFER, 5),
  // ── Google Sign-In (optional) ────────────────────────────────────────────
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  isTest: process.env.NODE_ENV === 'test',
};

export type AppConfig = typeof config;
