'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarClock, Radio, Sparkles, Trophy } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { useMatch } from '@/lib/useMatch';
import { useLiveMatches } from '@/lib/useLiveMatches';
import type { MatchState } from '@/lib/types';
import { AuthModal } from './AuthModal';
import { BroadcastHero } from './BroadcastHero';
import { LeaderboardCard } from './LeaderboardCard';
import { MatchTile } from './MatchTile';
import { QuickPredict } from './QuickPredict';

function AskQuickBar() {
  const router = useRouter();
  const [question, setQuestion] = useState('');
  const go = (text: string) => {
    const q = text.trim();
    router.push(`/match/demo?tab=ask${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  };
  return (
    <section className="glass overflow-hidden" aria-labelledby="ask-quick-title">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-turf/15 text-turf">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <div>
          <h2 id="ask-quick-title" className="text-sm font-bold">Ask the match</h2>
          <p className="text-[10px] text-muted">Answers from live match data only</p>
        </div>
      </div>
      <div className="p-3">
        <form
          className="flex items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            go(question);
          }}
        >
          <label htmlFor="home-ask" className="sr-only">Ask a question about the match</label>
          <input
            id="home-ask"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={300}
            placeholder="Ask about runs, batters, overs…"
            className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-obsidian/60 px-2.5 text-xs outline-none placeholder:text-muted/70 focus:border-turf/50"
          />
          <button type="submit" className="btn-primary h-9 w-9 shrink-0 rounded-lg p-0" aria-label="Ask the match">
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {['Top scorer?', 'Best economy?'].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => go(chip)}
              className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-ink/80 transition hover:border-turf/40 hover:text-turf"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function WaitCard({ endedCount }: { endedCount: number }) {
  return (
    <div className="glass flex flex-col justify-center gap-2 border-dashed p-4">
      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-crimson">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson" /> Waiting for the next CricAPI fixture
      </span>
      <p className="text-xs text-muted">
        The feed updates every few minutes. The demo match stays live on the 3-second simulator.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href="/match/demo" className="btn-primary px-3 py-1.5 text-xs">
          <Radio className="h-3.5 w-3.5" /> Demo match
        </Link>
        <Link href="/results" className="btn-ghost px-3 py-1.5 text-xs">
          <Trophy className="h-3.5 w-3.5 text-gold" /> {endedCount} results
        </Link>
      </div>
    </div>
  );
}

export function HomeHub({ initial = 'live' }: { initial?: MatchState }) {
  const auth = useAuth();
  const m = useMatch(auth.token);
  const { matches, quota, loadedAt } = useLiveMatches();
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // The list endpoint refreshes every 20 s; the WebSocket scorecard is per ball.
  // Merge live values into the demo card so hero and tile never drift.
  const demoCard = useMemo(() => {
    const base = matches.find((match) => match.source === 'simulator') ?? null;
    if (!base || !m.scorecard) return base;
    const live = m.scorecard.match;
    const inningsByName = new Map(m.scorecard.innings.map((innings) => [innings.battingTeam, innings]));
    const teams = base.teams.map((team) => {
      if (team.code === live.battingTeam.code) {
        return { ...team, score: `${live.runs}/${live.wickets}`, overs: live.overs };
      }
      const innings = inningsByName.get(team.name);
      return innings ? { ...team, score: `${innings.runs}/${innings.wickets}`, overs: innings.overs } : team;
    });
    return {
      ...base,
      teams,
      score: `${live.runs}/${live.wickets}`,
      overs: live.overs,
      crr: live.runRate,
      target: live.target,
      currentOver: live.currentOver,
      batters: live.currentBatters.map((batter) => ({
        name: batter.name,
        runs: batter.runs,
        balls: batter.balls,
        onStrike: batter.onStrike,
      })),
      status: 'Live · 3-second simulator',
    };
  }, [matches, m.scorecard]);
  const liveMatches = matches.filter((match) => match.state === 'live');
  const liveCricapi = liveMatches.filter((match) => match.source === 'cricapi');
  const ended = matches.filter((match) => match.state === 'ended');
  const upcoming = matches.filter((match) => match.state === 'upcoming');
  const summary = m.scorecard?.match ?? null;

  const pageList = initial === 'live' ? liveMatches : initial === 'upcoming' ? upcoming : ended;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-3 pt-3 sm:px-4 sm:pt-4">
      {initial === 'live' ? (
        <>
          <BroadcastHero match={demoCard} summary={summary} balls={m.balls} />

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <section aria-labelledby="live-title">
                <div className="mb-2 flex items-end justify-between gap-2">
                  <div>
                    <h2 id="live-title" className="flex items-center gap-1.5 font-display text-lg font-black tracking-tight">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-crimson" /> Live &amp; featured
                    </h2>
                    <p className="text-[11px] text-muted tnum">
                      {liveMatches.length} live · CricAPI {quota ? `${quota.used}/${quota.limit}` : '—'} requests today
                      {loadedAt ? ` · updated ${loadedAt.toLocaleTimeString()}` : ''}
                    </p>
                  </div>
                  <Link href="/results" className="shrink-0 text-[11px] font-semibold text-turf hover:underline">
                    All results →
                  </Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {demoCard && <MatchTile match={demoCard} featured />}
                  {liveCricapi.slice(0, 3).map((match) => (
                    <MatchTile key={match.id} match={match} />
                  ))}
                  {liveCricapi.length === 0 && <WaitCard endedCount={ended.length} />}
                </div>
              </section>

              {ended.length > 0 && (
                <section aria-labelledby="results-title">
                  <div className="mb-2 flex items-end justify-between gap-2">
                    <div>
                      <h2 id="results-title" className="flex items-center gap-1.5 font-display text-lg font-black tracking-tight">
                        <Trophy className="h-4 w-4 text-gold" /> Recent results
                      </h2>
                      <p className="text-[11px] text-muted">Latest CricAPI scorecards</p>
                    </div>
                    <Link href="/results" className="shrink-0 text-[11px] font-semibold text-turf hover:underline">
                      View all {ended.length} results →
                    </Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {ended.slice(0, 4).map((match) => (
                      <MatchTile key={match.id} match={match} />
                    ))}
                  </div>
                </section>
              )}
            </div>

            <aside className="space-y-3 lg:col-span-4" aria-label="Live community pulse">
              <QuickPredict
                scorecard={m.scorecard}
                predictions={m.myPredictions}
                predictionLock={m.predictionLock}
                isLoggedIn={Boolean(auth.user)}
                onNeedAuth={() => setAuthOpen(true)}
                onPredict={m.predict}
                onToast={showToast}
                compact
              />
              <LeaderboardCard rows={m.leaderboard} currentUserId={auth.user?.id} limit={5} />
              <AskQuickBar />
            </aside>
          </div>
        </>
      ) : (
        <section aria-labelledby="page-title">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-turf">Match centre</p>
              <h1 id="page-title" className="mt-1 font-display text-2xl font-black tracking-tight">
                {initial === 'upcoming' ? 'Upcoming matches' : 'Results'}
              </h1>
              <p className="text-xs text-muted tnum">
                {pageList.length} {initial === 'upcoming' ? 'fixtures' : 'completed matches'}
                {quota ? ` · CricAPI ${quota.used}/${quota.limit} requests today` : ''}
              </p>
            </div>
            <Link href="/" className="text-[11px] font-semibold text-turf hover:underline">
              ← Back to home
            </Link>
          </div>

          {pageList.length === 0 ? (
            <div className="glass mt-4 px-4 py-14 text-center">
              <CalendarClock className="mx-auto h-7 w-7 text-muted" />
              <p className="mt-2 text-sm font-semibold">No {initial === 'upcoming' ? 'upcoming matches' : 'results'} right now</p>
              <p className="mt-1 text-xs text-muted">The demo match is always live on the simulator.</p>
              <Link href="/match/demo" className="btn-primary mt-4 px-4 py-2 text-xs">
                Open demo match
              </Link>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {pageList.map((match) => (
                <MatchTile key={match.id} match={match} />
              ))}
            </div>
          )}
        </section>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onLogin={auth.login} onSignup={auth.signup} onToast={showToast} />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8"
            role="status"
          >
            <div className="rounded-xl border border-turf/30 bg-surface px-4 py-2 text-sm font-medium shadow-card backdrop-blur">{toast}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
