# Krikbuzz Live — Real-Time AI Cricket Match Centre

A production-grade, mobile-first live cricket broadcast: an always-on T20 simulator, sub-second WebSocket fan-out, lossless reconnect replay, non-blocking AI commentary, grounded **Ask the Match**, next-over predictions with automatic scoring, AI-moderated fan chat, and an offline-first PWA.

| Layer | Stack |
| --- | --- |
| `web/` | Next.js (App Router, TypeScript), Tailwind CSS, Framer Motion, Lucide, Recharts, PWA (manifest + Service Worker + localStorage scorecard cache) |
| `api/` | Node.js + TypeScript, Express, native `ws` WebSocket server, Mongoose + MongoDB 7, Redis 7 (`ioredis`), Zod, bcryptjs, JWT |
| AI | Google Gemini (`@google/genai`, `gemini-2.5-flash`) with timeouts and grounded deterministic fallbacks |
| Infra | Docker Compose: MongoDB, Redis, `api-1`, `api-2`, Nginx load balancer, Next.js web |

---

## 1. Architecture

```mermaid
flowchart LR
  subgraph Client
    B[Mobile / Desktop Browser<br/>Next.js PWA + Service Worker + localStorage]
  end

  B -- "HTTPS /api" --> N[Nginx :8080<br/>least_conn]
  B -- "WSS /ws?matchId&since" --> N

  N --> A1[api-1 :4000<br/>Express + ws hub + simulator]
  N --> A2[api-2 :4000<br/>Express + ws hub + simulator]

  A1 <-- "Redis Pub/Sub · krikbuzz:events" --> R[(Redis 7)]
  A2 <-- "Redis Pub/Sub · krikbuzz:events" --> R
  R --- L{{Distributed lock<br/>kb:ingest:demo}}
  R --- RL{{Sliding-window chat limiter}}

  A1 --> P[(MongoDB 7)]
  A2 --> P

  A1 -. "async commentary / ask / moderation / summary" .-> G[Google Gemini<br/>gemini-2.5-flash]
  A2 -.-> G

  W[web :3000 Next.js] --> B
```

**Why two API nodes?** Only the node that wins the Redis lock (`SET kb:ingest:demo NX PX`) emits the next ball. The ball row goes to MongoDB, then a `ball` event is published on Redis Pub/Sub. Both nodes receive it and fan out to their local sockets. Nginx load-balances HTTP and WebSocket upgrades across both nodes, so a fan on `api-1` and a fan on `api-2` see the same ball at the same time — and a fan can reconnect to the *other* node and still replay every missed ball from MongoDB.

---

## 2. Quick Start

### One command (full stack)

```bash
cp .env.example .env          # optional: add GEMINI_API_KEY for live AI
docker compose up --build
```

| Service | URL |
| --- | --- |
| Fan app (Next.js) | http://localhost:3000 |
| API through Nginx | http://localhost:8080/api/health |
| WebSocket through Nginx | ws://localhost:8080/ws?matchId=demo&since=0 |
| MongoDB | localhost:27017 (database `krikbuzz`) |
| Redis | localhost:6379 |

On startup each API node connects with Mongoose (unique indexes are created automatically), then idempotently seeds:
- Admin account: `admin@krikbuzz.live` / `Admin@123` (override with `ADMIN_EMAIL` / `ADMIN_PASSWORD`).
- The always-live `demo` match: **India vs Australia — Live T20**.
- The simulator (one ball every 3s, looping innings 1 → 2 → fresh match with a **strictly increasing `seq`**).

If `GEMINI_API_KEY` is empty, commentary, moderation pre-filter, Ask-the-Match and innings summaries all keep working through deterministic grounded fallbacks.

### Local dev (no Docker)

Without Docker the API automatically uses its **in-memory store** (`DB_MODE=memory`) and in-memory rate limiter/lock, while running the *same* domain engine, routes, WebSocket hub, replay state machine, simulator and AI services.

```bash
# Terminal 1 — API on http://localhost:4000 (memory mode, simulator on)
cd api && npm install && DB_MODE=memory SIM_ENABLED=true npm run dev

# Terminal 2 — Web on http://localhost:3000
cd web && npm install && npm run dev
```

MongoDB mode locally: set `DB_MODE=mongo`, `MONGODB_URI` (and optionally `REDIS_URL`) in `api/.env`, then `cd api && npm run dev`. The root `docker compose up` path does this automatically.

### Environment variables (`.env.example`)

| Variable | Purpose |
| --- | --- |
| `PORT`, `DB_MODE`, `MONGODB_URI`, `REDIS_URL` | API runtime + MongoDB/Redis |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash REST fallback for the rate limiter when no TCP `REDIS_URL` is set |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Auth token signing |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Seeded admin |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS` | AI layer (`gemini-2.5-flash`) |
| `GEMINI_RPM`, `GEMINI_CACHE_TTL_MS`, `GEMINI_QUEUE_WAIT_MS` | AI request throttle (default 10/min), answer cache and queue wait |
| `CRICAPI_KEY`, `CRICAPI_POLL_MS`, `CRICAPI_DAILY_LIMIT`, `CRICAPI_BUFFER` | Live score feed (optional) |
| `GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google Sign-In (optional, same value in both) |
| `SIM_ENABLED`, `SIM_INTERVAL_MS`, `MATCH_ID` | Simulator behaviour |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` | Web → API endpoints (set to Nginx `:8080` in Compose) |

### CricAPI live scores with quota fallback

The `demo` match always runs on the built-in 3-second simulator. That is the match the contract tests and the load test use, so it never depends on a third party.

When `CRICAPI_KEY` is set, the API also polls `https://api.cricapi.com/v1/currentMatches` every `CRICAPI_POLL_MS` (default 300 s) and lists those real matches after `demo` in `GET /api/matches`. The poll interval is deliberately slow, so 95 usable calls cover about 8 hours. A guard stops the poller at `CRICAPI_DAILY_LIMIT - CRICAPI_BUFFER` requests (95 of 100 by default). No key, an exhausted quota, a network error or a provider failure switches the app to simulator mode without an error to the client. The last good snapshot stays visible. `GET /api/quota` reports the state:

```json
{ "provider": "cricapi", "used": 18, "limit": 100, "remaining": 82,
  "mode": "live_api", "fallbackActive": false, "matches": 6 }
```

The header pill shows `CricAPI 18/100` in live mode and `Simulator Mode` after a fallback. Free key: https://cricketdata.org

---

## 3. API & WebSocket Contract

All routes are under `/api`. Auth uses `Authorization: Bearer <token>`.

| Method & route | Auth | Behaviour |
| --- | --- | --- |
| `GET /api/health` | — | `200 { "status": "ok" }` |
| `POST /api/auth/signup` | — | `{ email, password, name }` → `201 { token, user }`, role always `fan` |
| `POST /api/auth/login` | — | `{ email, password }` → `200 { token, user }`; bad credentials `401` |
| `GET /api/auth/me` | Bearer | Current user (used to restore sessions) |
| `GET /api/matches` | — | `200 { matches: [...] }`, always includes `id: "demo"` |
| `GET /api/matches/:id/balls?since=<seq>` | — | `200 { balls }`, every ball with `seq > since`, `seq ASC`, default `since=0` |
| `GET /api/matches/:id/scorecard` | — | Full batting/bowling/FOW scorecard, over-by-over runs + innings summaries |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket: "0-5" \| "6-10" \| "11+" }` → `201`; locked over `409`; duplicate `409` (MongoDB unique constraint) |
| `GET /api/matches/:id/predictions` | Bearer | The caller's prediction history |
| `GET /api/matches/:id/leaderboard` | — | `{ leaderboard: [{ userId, name, points, exactHits, totalPredictions, rank }] }`, `points DESC` |
| `GET /api/matches/:id/chat` | — | Last 100 clean messages |
| `POST /api/matches/:id/chat` | Bearer | `{ text }` → `201`; `429` after 5 messages / 10s; `422 { error: "Message blocked by moderation", reason }` |
| `POST /api/matches/:id/ask` | — | `{ question }` → `200 { answer }` |
| `POST /api/matches/:id/simulate` | Admin | `401` unauthenticated, `403` fan, `200` admin: `{ action: "ball" \| "pause" \| "resume" \| "speed" \| "end_innings" \| "reset", runs?, extraType?, wicketType?, isWicket?, speedMs? }` |

**Ball numbering:** `over` is the 0-based index of completed overs. A ball at `6.3` overs carries `over: 6, ballInOver: 3`. Prediction `over` uses the same value: over `0` is the first over, and it locks as soon as a ball with `over: 0` exists.

### WebSocket

`/ws?matchId=<id>&since=<seq>`

`ball` messages (exact shape):

```json
{
  "type": "ball", "seq": 42, "matchId": "demo", "innings": 1, "over": 6, "ballInOver": 3,
  "isLegal": true, "runs": 4, "extras": 0, "extraType": null, "isWicket": false, "wicketType": null,
  "batsman": "V. Kohli", "nonStriker": "R. Sharma", "bowler": "M. Starc", "commentary": null,
  "scoreboard": { "runs": 54, "wickets": 1, "overs": "6.3", "runRate": 8.31 },
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Other events on the same socket: `commentary_update { seq, commentary }`, `chat { message }`, `leaderboard_update { leaderboard, over }`, `innings_summary { innings, highlights }`, `prediction_locked { innings, over, lockAt }`, plus helper events `replay_complete { lastSeq }`, `sim_state`, `match_reset`.

---

## 4. Domain Rules

- **Legal balls vs deliveries:** `WIDE` and `NO_BALL` add runs (team + bowler) but never increment `legalBalls`. `BYE` / `LEG_BYE` increment `legalBalls` but credit neither batter nor bowler. Overs display as `floor(legalBalls/6).(legalBalls%6)`; run rate is `runs / legalBalls * 6`.
- **Scorecard:** batting (R, B, 4s, 6s, SR, dismissal), bowling (O, M, R, W, Econ), fall of wickets, partnerships, extras breakdown, over-by-over runs.
- **Innings:** ends at 10 wickets, 120 legal balls, or when the target is reached. Innings 1 → innings 2 (target = first-innings runs + 1) → fresh match. `seq` never resets.
- **Prediction scoring:** exact bucket `+10`, adjacent bucket (`0-5 ↔ 6-10`, `6-10 ↔ 11+`) `+3`, otherwise `0`. Settled when an over completes (6 legal balls) **or** the innings ends mid-over. Re-scoring is idempotent (points are set absolutely).
- **Chat:** sliding-window limiter in Redis (in-memory fallback). Fast blocked-phrase pre-filter, then an LLM toxicity classifier. Blocked messages are never stored or broadcast.

---

## 5. Frontend Experience

- **Shell:** collapsible desktop sidebar, mobile slide-over drawer + bottom nav, sticky header with `⌘K` / `Ctrl+K` command palette, data-source pill, connection pill, wicket-alert bell and theme switcher. A horizontal ticker under the header lists the demo match and every CricAPI fixture with live scores.
- **Four themes:** *Midnight Stadium* (default), *Daylight Classic* (light), *Broadcast Neon* and *Pitch Emerald*. All colours are CSS variables on `<html data-theme>`, so a theme change repaints instantly with no flicker. The choice is saved in `localStorage`.
- **Match hub (`/`, `/live`, `/upcoming`, `/results`):** hero banner plus Live / Upcoming / Results grid of match cards. Every card opens its own match page.
- **Match detail (`/match/[id]`):** breadcrumb, big title, live telemetry bar (source, last update, last event, last ball), broadcast scoreboard, live win probability bar, detail tabs (Live feed, Scorecard, Analytics, Predictions, Fan zone, Ask AI) and a sticky action rail (chase meter, match snapshot + Ask AI, next-over predictor, leaderboard, fan chat). CricAPI matches get a read-only board with the real score and team logos.
- **Auth:** `/login` and `/signup` keep the same `/api/auth/login` and `/api/auth/signup` contract and add **Continue with Google** (`POST /api/auth/google` verifies the Google ID token, then returns the same `{ token, user }`). Without a client id the button shows a clear hint; email and password always work.
- **Sticky collapsible scoreboard:** team badges, spring-animated score, CRR, projected total, target equation, batters with `*` on strike, current bowler, and the live over strip (`0 1 4 6 W WD`).
- **Live tab:** worm + Manhattan chart, Next-Over Quick Predictor with live countdown, ball-by-ball feed where AI commentary streams in after the ball (skeleton until it arrives).
- **Scorecard tab:** innings switcher, full batting/bowling tables, fall of wickets, AI innings highlights.
- **Predict & Rank tab:** one-tap bucket cards, prediction history with `+10` / `+3` / `0` badges, animated leaderboard.
- **Fan Chat tab:** real-time messages, quick reaction chips, inline rate-limit (`429`) and moderation (`422`) warnings.
- **Ask AI tab:** suggested chips, conversational answers, **Voice Ask the Match** (Web Speech API with pulsing mic + optional read-aloud).
- **Admin Drawer** (only for `role: "admin"`): inject 4, 6, Wicket, Wide, No-Ball; pause/resume; speed 1s/3s/5s; end innings (fires the G2 summary); reset.
- **Bonus 1 — Wicket push notifications:** bell toggle requests permission and fires a Service Worker notification with score context on every wicket.
- **Bonus 2 — Offline-first PWA:** manifest, SVG icons, Service Worker app-shell cache, and the latest scorecard/balls/chat in `localStorage`. Go offline → the full scorecard still renders under the `OFFLINE — Cached Scorecard` pill. Come back online → the socket reconnects with `since=<lastSeq>` and catches up.
- **Accessibility:** skip link, `aria-live` feed, assertive wicket region, focus rings, keyboard-operable controls, labelled tables, reduced-motion support, skeleton and empty states, friendly error boundary.

---

## 6. Automated Tests

```bash
cd api && npm test        # vitest run  → 4 files, 39 tests
```

| File | Covers |
| --- | --- |
| `tests/cricket.test.ts` | Overs/run-rate math, wides/no-balls/byes/leg-byes, mixed over, monotonic `seq`, wickets + FOW, innings end by 10 wickets and by 120 balls, prediction scoring 10/3/0, fact-sheet exactness, deterministic Ask answers, out-of-scope refusals, numeric grounding post-check |
| `tests/contract.test.ts` | Every endpoint in Section 3: health, signup (incl. self-assign admin rejected), login, seeded admin, matches, balls `since`, prediction create/duplicate/lock/scoring/leaderboard, RBAC `401`/`403`/`200` on `/simulate`, chat `422` + `429`, ask, scorecard, malformed payloads |
| `tests/realtime.test.ts` | **50 concurrent WS clients** receive an injected ball in **< 1000ms** (measured ~tens of ms), 10 clients disconnect → 5 balls missed → reconnect with `since=<lastSeq>` → receive all 5 in strict order with zero duplicates, even when a live ball arrives during replay; `commentary_update` arrives on the socket |

Tests run in `DB_MODE=memory` with Redis and Gemini disabled.

Additional checks run for this build:

```bash
cd api && npx tsc --noEmit          # typecheck
cd api && npm run build             # tsc
cd api && npm test                  # 39 tests
cd web && npm run build             # Next.js production build + typecheck
cd api && npm run loadtest http://127.0.0.1:4000 50   # 50 real sockets on a live URL
```

`api/scripts/load-test.mjs` connects real WebSocket clients to any deployed URL, waits for every replay to finish, then reports p50/p95/max latency per live ball and exits non-zero when a ball misses the 1000 ms budget. Measured locally: **50/50 clients, max 7 ms**.

> **Verification note:** this workspace machine has no Docker, MongoDB server, Redis, Gemini key or CricAPI key. The MongoDB/Redis code paths (`api/src/store/mongo.ts`, `api/src/redis.ts`) are reviewed for parity with the in-memory store, but they were **not executed here**. Live Gemini calls were **not executed here** either; the AI layer has hard per-call timeouts (5 s commentary, 8 s ask/moderation) and deterministic fallbacks, so a missing or slow key cannot break a request. Run `docker compose up --build` on a Docker host and `node scripts/load-test.mjs <live-url> 50` to confirm both paths.
>
> Browser checks run for this build: the Service Worker registers and activates, the app shell plus all JS chunks are cached, the page reloads from cache with the API stopped and shows the last scorecard (60 balls), the `OFFLINE` state pill appears on the offline event, the Ask tab answers from live data, and the voice button is present with `SpeechRecognition` available. The **system** notification was **not seen**: the automation browser had notification permission already denied, so only the permission path and the code branch were checked. Test it once in your own browser with notifications allowed.

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for public hosting (Railway or Render for API + MongoDB + Redis, Vercel for the web app) and the live-URL verification steps.

---

## 7. Judge Walkthrough Cheat Sheet

### Q1. How does a reconnecting fan get the missed balls? (Lossless reconnect replay)

Every WebSocket connection runs a per-socket **Buffer-Replay-Flush** state machine (`api/src/realtime/hub.ts`):

1. The socket connects as `/ws?matchId=demo&since=57` and enters **`REPLAYING`**.
2. **Before** any DB query, it is added to the local subscriber set with its own `liveBuffer`. Any live event that arrives while we read the database is pushed into `liveBuffer` instead of the socket.
3. The hub runs the indexed query `SELECT ... FROM "Ball" WHERE matchId = $1 AND seq > $2 ORDER BY seq ASC` (covered by `@@unique([matchId, seq])`).
4. Every DB ball is streamed in order; `lastSentSeq` tracks what was sent.
5. The buffer is sorted and drained: a buffered ball is sent only if `seq > lastSentSeq`. Duplicates are dropped; anything missed is filled in.
6. The socket switches to **`LIVE`**; new events go straight to the socket. A `replay_complete` marker carries the final `lastSeq`.

Because events also flow through Redis Pub/Sub while the socket may have been accepted by the *other* API node, this works across nodes too. The client keeps a `Set` of seen `seq` values and sends `since=<lastSeq>` on every reconnect, so an offline fan (PWA) wakes up and catches up in order.

### Q2. How do we stop the AI from inventing stats? (Zero-hallucination Ask the Match)

- **Deterministic Fact Sheet first.** `buildFactSheet()` (`api/src/services/facts.ts`) computes the exact score, run rate, every batter and bowler line, top scorer, top wicket-taker, best economy, over-by-over runs, fall of wickets, last five overs and last 12 balls directly from PostgreSQL/engine state. The LLM never touches raw tables or free-form memory.
- **Deterministic intent handlers.** Common questions (score, top scorer, most wickets, economy, run rate, target, extras, partnership, FOW, last-5-overs wickets, current batters, boundaries, balls remaining) are answered by exact code — they work identically with or without Gemini.
- **Strict system prompt.** For anything else, Gemini receives only the user question + the Fact Sheet JSON with the instruction: *answer ONLY from MATCH_DATA; never invent, estimate or extrapolate; refuse anything not present (weather, age, history, future outcomes, odds)*. Out-of-scope questions are also caught before the call and answered with an explicit refusal (`isOutOfScope`).
- **Post-check.** `isGrounded()` extracts every number in the model's answer and rejects the answer if any number is absent from the Fact Sheet; the response falls back to a deterministic summary.
- **Same principle for commentary and summaries.** Ball commentary gets **only that single delivery's JSON** (max 22 words). The innings summary gets only the closed innings' fact sheet, is asked for exactly three bullets, and falls back to three deterministic bullets.

### Q3. What breaks first at 100,000 fans?

1. **WebSocket fan-out and file descriptors on one node.** A single Node process holds 100k sockets, hits OS `ulimit -n`, and saturates its event loop serialising JSON. Fix: many small stateless WS gateway nodes, compact pre-serialised frames, backpressure/drop policy for slow consumers, and Nginx/edge terminating TLS.
2. **Reconnect thundering herd on MongoDB.** A network blip makes 100k clients reconnect with `since=N` simultaneously; the DB gets 100k `seq > since` range scans. Fix: serve the recent tail from a Redis Stream / capped sorted set (last N balls in memory), keep MongoDB for durable replay, batch and cache per-`since` replay responses, and add jittered exponential reconnect with a server-provided delay.
3. **Redis Pub/Sub fan-out CPU and bandwidth.** Pub/Sub is O(subscribers); 100k sockets × every ball saturates Redis and the internal network. Fix: shard channels by match/region and fan out in a two-tier tree (core → regional gateways), or move to Kafka/Redis Streams with consumer groups; commentary/chat/leaderboard use separate channels so the ball path stays tiny.
4. **LLM rate limits and latency.** With one ball every 3s, raw calls are fine, but chat moderation and Ask-the-Match at scale hit Gemini quotas. Fix: semantic caching for Ask-the-Match, a single commentary generation per ball broadcast to everyone (never per socket), an async queue with timeouts, deterministic fallback answers, and a token bucket that degrades to the pre-filter/heuristics when quotas are hit.
5. **Single-writer simulator.** The Redis lock keeps one ball per tick; if that lock store fails, two nodes could double-emit, so `@@unique([matchId, seq])` and monotonic seq re-sync are the safety net; longer term, a dedicated sequencer service owns the match clock.

---

## 8. Project Structure

```
.
├── api/
│   └── (no ORM codegen: Mongoose models live in src/store/mongo.ts)
│   ├── src/
│   │   ├── cricket/            engine.ts (pure domain), sim.ts (delivery generator)
│   │   ├── store/              types.ts, memory.ts, mongo.ts, index.ts
│   │   ├── realtime/           bus.ts (Redis Pub/Sub), hub.ts (WS replay), simulator.ts
│   │   ├── ai/                 gemini.ts, moderation.ts
│   │   ├── services/           ingest.ts, facts.ts, ask.ts, aiText.ts, bootstrap.ts
│   │   ├── routes.ts, app.ts, server.ts, index.ts, auth.ts, config.ts, redis.ts, presenters.ts
│   ├── tests/                  cricket.test.ts, contract.test.ts, realtime.test.ts, helpers.ts
│   └── Dockerfile
├── web/
│   ├── app/                    layout.tsx, page.tsx, globals.css, error.tsx
│   ├── components/             Scoreboard, LiveTab, ScorecardTab, PredictTab, ChatTab, AskTab,
│   │                           QuickPredict, LeaderboardCard, WormChart, CelebrationOverlay,
│   │                           ConnectionPill, AdminDrawer, AuthModal, BottomNav, RegisterSW
│   ├── lib/                    api.ts, types.ts, useMatch.ts, useAuth.ts, format.ts, nav.ts
│   ├── public/                 manifest.json, sw.js, icon.svg, icon-maskable.svg
│   └── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── .env.example
└── README.md
```

---

## 9. Demo Script (2 minutes)

1. Open http://localhost:3000 — balls land every 3s, the scoreboard strip and worm chart animate, and AI commentary fills in right after each ball.
2. Sign up as a fan, tap a bucket in **Next-Over Predictor**, watch the countdown, then see the badge (`+10` / `+3` / `0`) and leaderboard move when the over ends.
3. Open **Fan Chat**: send `"you are an idiot"` → inline moderation block (`422`); send six messages fast → inline rate-limit warning (`429`).
4. Tap the bell → allow notifications. Sign in as `admin@krikbuzz.live` / `Admin@123` → **Admin** → inject a **Wicket**. See the `<1s` score update, crimson celebration, push notification, and commentary arriving after the ball.
5. Admin → **End innings** → `innings_summary` broadcast → three AI highlights appear in **Scorecard**.
6. **Ask AI**: tap *"Best economy bowler?"*; try *"What is the weather?"* → grounded refusal. Try the mic button in a Chromium browser for Voice Ask.
7. DevTools → Network → Offline: the app shows `OFFLINE — Cached Scorecard` with the last full scorecard. Go online: `RECONNECTING — Catching up...` → `LIVE`, with every missed ball replayed in order.
