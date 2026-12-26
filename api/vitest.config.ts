import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      DB_MODE: 'memory',
      REDIS_URL: '',
      GEMINI_API_KEY: '',
      SIM_ENABLED: 'false',
      SIM_INTERVAL_MS: '3000',
      JWT_SECRET: 'krikbuzz-test-secret',
      ADMIN_EMAIL: 'admin@krikbuzz.live',
      ADMIN_PASSWORD: 'Admin@123',
      MATCH_ID: 'demo',
    },
  },
});
