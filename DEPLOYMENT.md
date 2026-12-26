# Krikbuzz Live — Deployment Guide

This guide puts the app on public URLs so judges can run the 50-client test against a live link.

Topology in production:

```
Browser ── https://krikbuzz-web.vercel.app ──► Vercel (Next.js)
   │
   ├── REST  ──► https://<api-host> ──► API container ──► MongoDB Atlas
   └── WS    ──► wss://<api-host>/ws ─► API container ──► Redis (managed)
```

The API can run as one container or two. With two containers and Redis, every node runs the simulator, and the Redis lock `kb:ingest:demo` lets exactly one node deliver each ball. Redis Pub/Sub carries each event to both nodes, so all WebSocket clients see the same ball.

---

## 1. Local full stack (Docker Compose)

```bash
cp .env.example .env
# Optional keys in .env: GEMINI_API_KEY=..., CRICAPI_KEY=...
# Set a real secret: JWT_SECRET=...
docker compose up --build
```

Compose starts `mongo:7`, `redis:7`, two API nodes and Nginx. The API creates its Mongoose indexes on boot, then seeds the admin user and the `demo` match in `bootstrap()`. No migration or seed step is needed.

- Web UI: http://localhost:3000
- API gateway (Nginx, 2 API nodes): http://localhost:8080
- Health check: `curl http://localhost:8080/api/health` → `{"status":"ok"}`
- Data source: `curl http://localhost:8080/api/quota`

Nginx proxies `/ws` with `proxy_http_version 1.1`, `Upgrade`, `Connection "upgrade"` and `proxy_read_timeout 3600s`, so WebSockets stay open and do not drop after 60 s.

---

## 2. Deploy the API + MongoDB + Redis (Railway)

Railway gives always-on containers and managed MongoDB/Redis on the same private network.

1. Create a Railway project from this repository. Set the **root directory** to `api`. Railway detects `api/Dockerfile`.
2. Click **New → Database → MongoDB**, then **New → Database → Redis**.
3. Open the API service → **Variables**:

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | `${{MongoDB.MONGO_URL}}` (reference the MongoDB service) |
   | `REDIS_URL` | `${{Redis.REDIS_URL}}` |
   | `DB_MODE` | `mongo` |
   | `JWT_SECRET` | a long random string |
   | `ADMIN_EMAIL` | `admin@krikbuzz.live` |
   | `ADMIN_PASSWORD` | `Admin@123` (change it for a public demo) |
   | `GEMINI_API_KEY` | your Google AI Studio key (optional; fallbacks work without it) |
   | `GEMINI_MODEL` | `gemini-2.5-flash` |
   | `GEMINI_TIMEOUT_MS` | `8000` |
   | `CRICAPI_KEY` | your cricketdata.org key (optional; without it the app runs on the simulator) |
   | `CRICAPI_POLL_MS` | `90000` |
   | `CRICAPI_DAILY_LIMIT` | `100` |
   | `CRICAPI_BUFFER` | `5` |
   | `SIM_ENABLED` | `true` |
   | `SIM_INTERVAL_MS` | `3000` |
   | `MATCH_ID` | `demo` |
   | `NODE_ENV` | `production` |

   Do not set `PORT`. Railway injects it, and the app reads `PORT`.
4. **Settings → Networking → Generate Domain**. Copy the URL, for example `https://krikbuzz-api.up.railway.app`.
5. Check it: `curl https://krikbuzz-api.up.railway.app/api/health`.
6. For 2 API nodes: **Settings → Scale** → set replicas to 2. Both nodes run the simulator; the Redis lock keeps one ball per 3 s.

Notes:
- The Dockerfile `CMD` is `node dist/index.js`. It needs no extra start command.
- MongoDB Atlas needs the caller IP on the allow list. Add `0.0.0.0/0` for a demo, or the Railway egress IP.
- CORS is open (`origin: '*'`), so the Vercel frontend can call the API from any domain.

---

## 3. Deploy the web app (Vercel)

1. Import this repository in Vercel. Set **Root Directory** to `web`. Framework preset: Next.js. Build command `npm run build`.
2. Add Environment Variables **before** the first build. `NEXT_PUBLIC_*` values are baked into the bundle at build time:

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | `https://krikbuzz-api.up.railway.app` |
   | `NEXT_PUBLIC_WS_URL` | `wss://krikbuzz-api.up.railway.app` |

3. Click **Deploy**.
4. If you change either URL later, **Redeploy** so the new value is compiled into the client bundle.

Use `https://` for the API URL and `wss://` for the WebSocket URL. Mixed content is blocked by browsers.

---

## 4. Other hosts (short notes)

**Render**
- API: New → Web Service → Docker, root `api`. Add MongoDB Atlas (`MONGODB_URI`) and a Key Value (Redis) instance. Use the Starter plan: free services sleep and add a cold-start delay for the judges.
- Web: New → Static/Web Service with root `web`.

**Fly.io**
- `fly launch` inside `api/` (Dockerfile present). Use MongoDB Atlas and Upstash Redis; set the same variables with `fly secrets set`. Set `min_machines_running = 1` and run 2 machines to use the Redis lock. For the web app, build `web/Dockerfile` and set the two `NEXT_PUBLIC_*` build args.

---

## 5. Verify the live deployment

Run these after both URLs are live.

```bash
# 1. Health
curl https://<api-host>/api/health

# 2. Match feed is moving
curl "https://<api-host>/api/matches/demo/balls?since=0"

# 3. Data source and quota state
curl https://<api-host>/api/quota

# 4. 50 WebSocket clients, latency budget 1000 ms, 3 live balls
cd api
node scripts/load-test.mjs https://<api-host> 50
```

The load test prints `p50`, `p95` and `max` latency per ball and exits `0` when all 50 clients receive every ball under the budget. Ball latency is measured against the ball's server timestamp, so it includes real network time.

Open the Vercel URL in a browser and check:
- The score updates every 3 seconds and the connection pill shows **Live**.
- The header pill shows `CricAPI n/100` or `Simulator Mode`.
- DevTools → Application → Service Workers shows `/sw.js` activated; the **Offline** checkbox keeps the last scorecard visible.
- The bell button asks for notification permission; an admin wicket shows a system notification.
- **Ask** → the mic button uses the browser speech API; typed questions always work.

---

## 6. Security checklist before a public demo

- Change `JWT_SECRET` and `ADMIN_PASSWORD` from the defaults.
- Admin signup is impossible from the client: `POST /api/auth/signup` always creates role `fan`.
- Keep `.env` out of git (it is in `.gitignore`).
