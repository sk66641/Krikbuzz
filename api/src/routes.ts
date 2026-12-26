import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AuthedRequest, authMiddleware, publicUser, requireAdmin, signToken } from './auth';
import { config } from './config';
import { BUCKETS, currentOver } from './cricket/engine';
import { publishEvent } from './realtime/bus';
import { redis } from './redis';
import { answerQuestion } from './services/ask';
import { buildFactSheet } from './services/facts';
import { controlSim, forceEndInnings, ingestDelivery, resetMatch } from './services/ingest';
import { moderateMessage } from './ai/moderation';
import { matchSummary, buildScorecard } from './presenters';
import { DEMO_MATCH_NAME } from './services/bootstrap';
import { liveMatches, quotaSnapshot } from './services/cricapi';
import { Store } from './store/types';
import { verifyGoogleIdToken } from './services/google';

const signupSchema = z.object({
  email: z.string().regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Invalid email').max(160),
  password: z.string().min(6).max(128),
  name: z.string().min(1).max(60),
});

const loginSchema = z.object({
  email: z.string().min(3).max(160),
  password: z.string().min(1).max(128),
});

const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0).max(40),
  bucket: z.enum(BUCKETS),
});

const chatSchema = z.object({ text: z.string().trim().min(1).max(280) });
const askSchema = z.object({ question: z.string().trim().min(1).max(300) });

const simulateSchema = z.object({
  action: z.enum(['ball', 'pause', 'resume', 'speed', 'end_innings', 'reset']).optional(),
  runs: z.number().int().min(0).max(12).optional(),
  extraType: z.enum(['WIDE', 'NO_BALL', 'BYE', 'LEG_BYE']).nullable().optional(),
  wicketType: z.string().max(30).nullable().optional(),
  isWicket: z.boolean().optional(),
  speedMs: z.number().int().min(600).max(30000).optional(),
});

type AuthedHandler = (req: AuthedRequest, res: Response) => Promise<void>;

function handle(fn: AuthedHandler) {
  return (req: AuthedRequest, res: Response): void => {
    fn(req, res).catch((error) => {
      console.error('[api] handler error', error);
      if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
    });
  };
}

function badRequest(res: Response, message = 'Invalid request', details?: unknown): void {
  res.status(400).json({ error: message, ...(details ? { details } : {}) });
}

export function createRouter(store: Store): Router {
  const router = Router();
  const auth = authMiddleware(store);

  router.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // ── Authentication & RBAC ────────────────────────────────────────────────
  router.post(
    '/auth/signup',
    handle(async (req, res) => {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, 'Invalid request', parsed.error.flatten());
      const email = parsed.data.email.toLowerCase();
      const existing = await store.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }
      let user;
      try {
        user = await store.createUser({
          email,
          name: parsed.data.name,
          passwordHash: await bcrypt.hash(parsed.data.password, 10),
          role: 'fan', // clients can never self-assign admin
        });
      } catch (error) {
        // Two concurrent signups for the same email: unique index (Mongo 11000).
        if (['11000', 'P2002'].includes(String((error as { code?: string }).code ?? ''))) {
          res.status(409).json({ error: 'Email already registered' });
          return;
        }
        throw error;
      }
      res.status(201).json({ token: signToken(user), user: publicUser(user) });
    }),
  );

  router.post(
    '/auth/login',
    handle(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, 'Invalid request');
      const user = await store.findUserByEmail(parsed.data.email);
      if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }
      res.status(200).json({ token: signToken(user), user: publicUser(user) });
    }),
  );

  // Google Sign-In: the web app sends the Google ID token (credential).
  router.post(
    '/auth/google',
    handle(async (req, res) => {
      if (!config.googleClientId) {
        res.status(503).json({ error: 'Google sign-in is not configured. Set GOOGLE_CLIENT_ID.' });
        return;
      }
      const credential = typeof req.body?.credential === 'string' ? req.body.credential : '';
      if (!credential) {
        res.status(400).json({ error: 'Missing Google credential' });
        return;
      }
      const profile = await verifyGoogleIdToken(credential, config.googleClientId);
      if (!profile) {
        res.status(401).json({ error: 'Google sign-in failed' });
        return;
      }
      const email = profile.email.toLowerCase();
      let user = await store.findUserByEmail(email);
      if (!user) {
        try {
          user = await store.createUser({
            email,
            name: profile.name.slice(0, 60) || email.split('@')[0],
            // Random unusable password: this account signs in with Google only.
            passwordHash: await bcrypt.hash(`${crypto.randomUUID()}-${Math.random()}`, 10),
            role: 'fan',
          });
        } catch (error) {
          if (['11000', 'P2002'].includes(String((error as { code?: string }).code ?? ''))) {
            user = await store.findUserByEmail(email);
          } else {
            throw error;
          }
        }
      }
      if (!user) {
        res.status(401).json({ error: 'Google sign-in failed' });
        return;
      }
      res.status(200).json({ token: signToken(user), user: publicUser(user) });
    }),
  );

  router.get(
    '/auth/me',
    auth,
    handle(async (req, res) => {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      res.status(200).json({ user: publicUser(req.user) });
    }),
  );

  // ── Matches & ball feed ──────────────────────────────────────────────────
  router.get(
    '/matches',
    handle(async (_req, res) => {
      let demo = await store.getMatch(config.demoMatchId);
      if (!demo) {
        const { createDemoMatchState } = await import('./cricket/engine');
        await store.ensureMatch({
          id: config.demoMatchId,
          name: DEMO_MATCH_NAME,
          simState: createDemoMatchState(config.demoMatchId),
        });
        demo = await store.getMatch(config.demoMatchId);
      }
      // Demo match is always first and always runs on the 3-second simulator.
      // CricAPI live matches are read-only extras that follow when the feed is up.
      const demoList = demo ? [{ ...matchSummary(demo), source: 'simulator' as const }] : [];
      res.status(200).json({ matches: [...demoList, ...liveMatches()] });
    }),
  );

  router.get('/quota', (_req, res) => {
    res.status(200).json(quotaSnapshot());
  });

  router.get(
    '/matches/:id/balls',
    handle(async (req, res) => {
      const since = Number(req.query.since ?? 0);
      const match = await store.getMatch(String(req.params.id));
      if (!match) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      const balls = await store.ballsAfter(String(req.params.id), Number.isFinite(since) && since > 0 ? Math.floor(since) : 0);
      res.status(200).json({ balls });
    }),
  );

  router.get(
    '/matches/:id/scorecard',
    handle(async (req, res) => {
      const scorecard = await buildScorecard(store, String(req.params.id));
      if (!scorecard) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      res.status(200).json(scorecard);
    }),
  );

  // ── Predictions & leaderboard ────────────────────────────────────────────
  router.post(
    '/matches/:id/predictions',
    auth,
    handle(async (req, res) => {
      if (!req.user) return void res.status(401).json({ error: 'Authentication required' });
      const parsed = predictionSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, 'Invalid prediction', parsed.error.flatten());
      const matchId = String(req.params.id);
      const release = await redis.acquireLock(`kb:ingest:${matchId}`, 5000);
      if (!release) {
        res.status(409).json({ error: 'Match is busy, try again' });
        return;
      }
      try {
        const match = await store.getMatch(matchId);
        if (!match?.simState) {
          res.status(404).json({ error: 'Match not found' });
          return;
        }
        const state = match.simState;
        const { innings, over, bucket } = parsed.data;
        if (state.innings.number !== innings) {
          res.status(409).json({ error: 'That innings is not active' });
          return;
        }
        const overNow = currentOver(state.innings);
        const ballsInCurrentOver = await store.ballsInOver(match.id, innings, overNow);
        const nextOpenOver = overNow + (ballsInCurrentOver.length > 0 ? 1 : 0);
        if (over !== nextOpenOver) {
          res.status(409).json({ error: 'Predictions are only open for the next over' });
          return;
        }
        const prediction = await store.createPrediction({
          userId: req.user.id,
          matchId: match.id,
          innings,
          over,
          bucket,
        });
        if (!prediction) {
          res.status(409).json({ error: 'You already have a prediction for this over' });
          return;
        }
        res.status(201).json({ prediction });
      } finally {
        await release();
      }
    }),
  );

  router.get(
    '/matches/:id/predictions',
    auth,
    handle(async (req, res) => {
      if (!req.user) return void res.status(401).json({ error: 'Authentication required' });
      const predictions = await store.predictionsForUser(String(req.params.id), req.user.id);
      res.status(200).json({ predictions });
    }),
  );

  router.get(
    '/matches/:id/leaderboard',
    handle(async (req, res) => {
      const leaderboard = await store.leaderboard(String(req.params.id));
      res.status(200).json({ leaderboard });
    }),
  );

  // ── Fan chat ─────────────────────────────────────────────────────────────
  router.get(
    '/matches/:id/chat',
    handle(async (req, res) => {
      const messages = await store.chatHistory(String(req.params.id), 100);
      res.status(200).json({ messages });
    }),
  );

  router.post(
    '/matches/:id/chat',
    auth,
    handle(async (req, res) => {
      if (!req.user) return void res.status(401).json({ error: 'Authentication required' });
      const parsed = chatSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, 'Invalid message');
      const match = await store.getMatch(String(req.params.id));
      if (!match) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      const allowed = await redis.rateLimit(`kb:chat:${match.id}:${req.user.id}`, 5, 10_000);
      if (!allowed) {
        res.status(429).json({ error: 'Rate limit exceeded. Max 5 messages per 10 seconds.' });
        return;
      }
      const moderation = await moderateMessage(parsed.data.text);
      if (!moderation.allowed) {
        res.status(422).json({ error: 'Message blocked by moderation', reason: moderation.reason ?? 'Toxic content' });
        return;
      }
      const message = await store.addChat({
        matchId: match.id,
        userId: req.user.id,
        name: req.user.name,
        text: parsed.data.text,
      });
      await publishEvent({ type: 'chat', matchId: match.id, message });
      res.status(201).json({ message });
    }),
  );

  // ── Ask the match ────────────────────────────────────────────────────────
  router.post(
    '/matches/:id/ask',
    handle(async (req, res) => {
      const parsed = askSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, 'Invalid question');
      const match = await store.getMatch(String(req.params.id));
      if (!match?.simState) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      const since = Math.max(0, match.simState.seq - 600);
      const balls = await store.ballsAfter(match.id, since);
      const facts = buildFactSheet(match.simState, balls);
      const answer = await answerQuestion(parsed.data.question, facts);
      res.status(200).json({ answer });
    }),
  );

  // ── Admin simulation control ─────────────────────────────────────────────
  router.post(
    '/matches/:id/simulate',
    auth,
    requireAdmin,
    handle(async (req, res) => {
      const parsed = simulateSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, 'Invalid simulation command', parsed.error.flatten());
      const match = await store.getMatch(String(req.params.id));
      if (!match?.simState) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      const body = parsed.data;
      const action = body.action ?? (body.runs !== undefined || body.isWicket ? 'ball' : undefined);
      if (!action) return badRequest(res, 'Missing simulation action');

      if (action === 'ball') {
        const result = await ingestDelivery(store, match.id, {
          runs: body.runs ?? (body.wicketType ? 0 : 1),
          extraType: body.extraType ?? null,
          wicketType: body.wicketType ?? (body.isWicket ? 'bowled' : null),
        });
        if (!result) {
          res.status(409).json({ error: 'Match is busy, try again' });
          return;
        }
        res.status(200).json({ ok: true, ball: result.ball, match: matchSummary((await store.getMatch(match.id))!) });
        return;
      }

      if (action === 'pause' || action === 'resume') {
        const state = await controlSim(store, match.id, (draft) => {
          draft.paused = action === 'pause';
        });
        if (!state) {
          res.status(409).json({ error: 'Match is busy, try again' });
          return;
        }
        res.status(200).json({ ok: true, paused: state.paused, match: matchSummary((await store.getMatch(match.id))!) });
        return;
      }

      if (action === 'speed') {
        const state = await controlSim(store, match.id, (draft) => {
          if (body.speedMs) draft.speedMs = body.speedMs;
        });
        if (!state) {
          res.status(409).json({ error: 'Match is busy, try again' });
          return;
        }
        res.status(200).json({ ok: true, speedMs: state.speedMs, match: matchSummary((await store.getMatch(match.id))!) });
        return;
      }

      if (action === 'end_innings') {
        const finished = await forceEndInnings(store, match.id);
        if (!finished) {
          res.status(409).json({ error: 'Match is busy, try again' });
          return;
        }
        res.status(200).json({ ok: true, innings: finished.number, match: matchSummary((await store.getMatch(match.id))!) });
        return;
      }

      const fresh = await resetMatch(store, match.id);
      if (!fresh) {
        res.status(409).json({ error: 'Match is busy, try again' });
        return;
      }
      res.status(200).json({ ok: true, match: matchSummary((await store.getMatch(match.id))!) });
    }),
  );

  return router;
}
