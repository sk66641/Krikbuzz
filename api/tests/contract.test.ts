import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { adminToken, closeTestContext, createTestContext, injectBall, signup, TestContext } from './helpers';

let ctx: TestContext;
let admin: string;

beforeAll(async () => {
  ctx = await createTestContext();
  admin = await adminToken(ctx.base);
});

afterAll(async () => {
  await closeTestContext(ctx);
});

describe('API contract', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(ctx.base).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('signup creates a fan, never an admin; duplicate email conflicts', async () => {
    const email = `fan-${Date.now()}@test.live`;
    const res = await request(ctx.base)
      .post('/api/auth/signup')
      .send({ email, password: 'password123', name: 'Fan One', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ email, name: 'Fan One', role: 'fan' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const duplicate = await request(ctx.base)
      .post('/api/auth/signup')
      .send({ email, password: 'password123', name: 'Fan One' });
    expect(duplicate.status).toBe(409);
  });

  it('login works for fans and the seeded admin', async () => {
    const fan = await signup(ctx.base, 'Login Fan');
    const res = await request(ctx.base).post('/api/auth/login').send({ email: fan.email, password: fan.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('fan');

    const bad = await request(ctx.base).post('/api/auth/login').send({ email: fan.email, password: 'wrong-pass' });
    expect(bad.status).toBe(401);

    const adminRes = await request(ctx.base)
      .post('/api/auth/login')
      .send({ email: 'admin@krikbuzz.live', password: 'Admin@123' });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.user.role).toBe('admin');
  });

  it('GET /api/matches always includes the live demo match', async () => {
    const res = await request(ctx.base).get('/api/matches');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.matches)).toBe(true);
    expect(res.body.matches[0]).toMatchObject({ id: 'demo', status: 'live' });
    expect(res.body.matches[0].teams).toHaveLength(2);
  });

  it('GET /api/matches/:id/balls returns every ball with seq > since in ASC order', async () => {
    const res = await request(ctx.base).get('/api/matches/demo/balls');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.balls)).toBe(true);
    const seqs = (res.body.balls as { seq: number }[]).map((b) => b.seq);
    expect([...seqs].sort((a, b) => a - b)).toEqual(seqs);
    const filtered = await request(ctx.base).get('/api/matches/demo/balls?since=' + (seqs.at(-1) ?? 0));
    expect(filtered.status).toBe(200);
    expect(filtered.body.balls).toHaveLength(0);
  });

  it('prediction lock, uniqueness and automatic scoring work end to end', async () => {
    const summary = await request(ctx.base).get('/api/matches').expect(200);
    const innings = summary.body.matches[0].innings as number;
    const over = summary.body.matches[0].overIndex as number;

    const users = await Promise.all([signup(ctx.base, 'Predict A'), signup(ctx.base, 'Predict B'), signup(ctx.base, 'Predict C')]);
    const buckets = ['0-5', '6-10', '11+'];

    for (let i = 0; i < 3; i += 1) {
      const res = await request(ctx.base)
        .post('/api/matches/demo/predictions')
        .set('Authorization', `Bearer ${users[i].token}`)
        .send({ innings, over, bucket: buckets[i] });
      expect(res.status).toBe(201);
      expect(res.body.prediction).toMatchObject({ innings, over, bucket: buckets[i], points: 0 });
    }

    const duplicate = await request(ctx.base)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${users[0].token}`)
      .send({ innings, over, bucket: '6-10' });
    expect(duplicate.status).toBe(409);

    const future = await request(ctx.base)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${users[2].token}`)
      .send({ innings, over: over + 1, bucket: '11+' });
    expect(future.status).toBe(409);

    // Ball 1 of the over locks it immediately.
    await injectBall(ctx.base, admin, { runs: 1, extraType: null });
    const locked = await request(ctx.base)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${users[0].token}`)
      .send({ innings, over, bucket: '11+' });
    expect(locked.status).toBe(409);

    const lockedCurrent = await request(ctx.base)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${users[2].token}`)
      .send({ innings, over, bucket: '0-5' });
    expect(lockedCurrent.status).toBe(409);

    // Five more singles: over total = 6 runs -> bucket "6-10".
    for (let i = 0; i < 5; i += 1) await injectBall(ctx.base, admin, { runs: 1, extraType: null });

    const board = await request(ctx.base).get('/api/matches/demo/leaderboard');
    expect(board.status).toBe(200);
    const rows = board.body.leaderboard as { userId: string; name: string; points: number; exactHits: number; totalPredictions: number; rank: number }[];
    const b = rows.find((r) => r.userId === users[1].user.id)!;
    const a = rows.find((r) => r.userId === users[0].user.id)!;
    const c = rows.find((r) => r.userId === users[2].user.id)!;
    expect(b.points).toBe(10);
    expect(b.exactHits).toBe(1);
    expect(a.points).toBe(3);
    expect(c.points).toBe(3);
    expect(rows[0].userId).toBe(users[1].user.id);
    expect(rows[0].rank).toBe(1);
    const points = rows.map((r) => r.points);
    expect([...points].sort((x, y) => y - x)).toEqual(points);

    const history = await request(ctx.base)
      .get('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${users[0].token}`);
    expect(history.status).toBe(200);
    expect(history.body.predictions.find((p: { over: number }) => p.over === over)).toMatchObject({
      over,
      bucket: '0-5',
      points: 3,
    });
  });

  it('RBAC on /simulate: 401 unauthenticated, 403 for fans, 200 for admin', async () => {
    const anon = await request(ctx.base).post('/api/matches/demo/simulate').send({ action: 'ball', runs: 1 });
    expect(anon.status).toBe(401);

    const fan = await signup(ctx.base, 'RBAC Fan');
    const forbidden = await request(ctx.base)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ action: 'ball', runs: 1 });
    expect(forbidden.status).toBe(403);

    const allowed = await request(ctx.base)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${admin}`)
      .send({ action: 'ball', runs: 4, extraType: null });
    expect(allowed.status).toBe(200);
    expect(allowed.body.ball.seq).toBeGreaterThan(0);
    expect(allowed.body.ball.runs).toBe(4);

    const wicket = await request(ctx.base)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${admin}`)
      .send({ action: 'ball', isWicket: true });
    expect(wicket.status).toBe(200);
    expect(wicket.body.ball.isWicket).toBe(true);

    const wide = await request(ctx.base)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${admin}`)
      .send({ action: 'ball', runs: 1, extraType: 'WIDE' });
    expect(wide.status).toBe(200);
    expect(wide.body.ball.isLegal).toBe(false);
    expect(wide.body.ball.extraType).toBe('WIDE');
  });

  it('chat blocks abuse with 422 and enforces 5 messages per 10 seconds', async () => {
    const abuser = await signup(ctx.base, 'Abuser');
    const blocked = await request(ctx.base)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${abuser.token}`)
      .send({ text: 'You are an idiot' });
    expect(blocked.status).toBe(422);
    expect(blocked.body.error).toBe('Message blocked by moderation');
    expect(blocked.body.reason).toBeTruthy();

    const chatter = await signup(ctx.base, 'Chatter');
    for (let i = 0; i < 5; i += 1) {
      const ok = await request(ctx.base)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${chatter.token}`)
        .send({ text: `Great shot number ${i}` });
      expect(ok.status).toBe(201);
    }
    const limited = await request(ctx.base)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${chatter.token}`)
      .send({ text: 'One too many' });
    expect(limited.status).toBe(429);

    const history = await request(ctx.base).get('/api/matches/demo/chat');
    expect(history.status).toBe(200);
    expect(history.body.messages.some((m: { text: string }) => m.text === 'Great shot number 0')).toBe(true);
    expect(history.body.messages.some((m: { text: string }) => m.text.includes('idiot'))).toBe(false);
  });

  it('ask answers from match data and refuses unknown topics', async () => {
    const score = await request(ctx.base).post('/api/matches/demo/ask').send({ question: 'What is the current score?' });
    expect(score.status).toBe(200);
    expect(score.body.answer).toMatch(/India are \d+\/\d+ after \d+\.\d+ overs/);

    const top = await request(ctx.base).post('/api/matches/demo/ask').send({ question: 'Who is the top scorer?' });
    expect(top.status).toBe(200);
    expect(top.body.answer).toMatch(/top scorer/);

    const weather = await request(ctx.base).post('/api/matches/demo/ask').send({ question: 'What is the weather in Mumbai?' });
    expect(weather.status).toBe(200);
    expect(weather.body.answer).toContain('match data does not contain');
  });

  it('scorecard exposes batting, bowling, fall of wickets and summaries', async () => {
    const res = await request(ctx.base).get('/api/matches/demo/scorecard');
    expect(res.status).toBe(200);
    expect(res.body.match.id).toBe('demo');
    expect(res.body.innings[0].batters.length).toBeGreaterThan(0);
    expect(res.body.innings[0].bowlers.length).toBeGreaterThan(0);
    expect(Array.isArray(res.body.innings[0].fow)).toBe(true);
    expect(Array.isArray(res.body.summaries)).toBe(true);
  });

  it('rejects malformed payloads', async () => {
    const badPrediction = await request(ctx.base)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${admin}`)
      .send({ innings: 1, over: 0, bucket: '99+' });
    expect(badPrediction.status).toBe(400);
    const badAsk = await request(ctx.base).post('/api/matches/demo/ask').send({ question: '' });
    expect(badAsk.status).toBe(400);
  });
});
