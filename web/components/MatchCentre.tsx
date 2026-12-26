'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Bot, ChevronRight, MessageCircle, Radio, Shield, Trophy } from 'lucide-react';
import type { TabId } from '@/lib/nav';
import { TABS } from '@/lib/nav';
import { useAuth } from '@/lib/useAuth';
import { useMatch } from '@/lib/useMatch';
import { clock } from '@/lib/format';
import { AdminDrawer } from '@/components/AdminDrawer';
import { AskTab } from '@/components/AskTab';
import { AuthModal } from '@/components/AuthModal';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import { ChatTab } from '@/components/ChatTab';
import { ChaseMeter } from '@/components/ChaseMeter';
import { LeaderboardCard } from '@/components/LeaderboardCard';
import { LiveTab } from '@/components/LiveTab';
import { ManhattanChart } from '@/components/ManhattanChart';
import { MatchSnapshot } from '@/components/MatchSnapshot';
import { PredictTab } from '@/components/PredictTab';
import { QuickPredict } from '@/components/QuickPredict';
import { Scoreboard } from '@/components/Scoreboard';
import { ScorecardTab } from '@/components/ScorecardTab';
import { WinProbability } from '@/components/WinProbability';
import { WormChart } from '@/components/WormChart';

export function MatchCentre({ matchId }: { matchId: string }) {
  const auth = useAuth();
  const m = useMatch(auth.token);
  const [tab, setTab] = useState<TabId>('live');
  const [askQuestion, setAskQuestion] = useState<string | undefined>(undefined);
  const [authOpen, setAuthOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [now, setNow] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('tab');
    if (requested && TABS.some((item) => item.id === requested)) setTab(requested as TabId);
    const question = params.get('q');
    if (question) {
      setAskQuestion(question);
      setTab('ask');
    }
    if (params.get('admin') === '1') setAdminOpen(true);
  }, []);

  useEffect(() => {
    const update = () => setNow(new Date().toLocaleTimeString());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  const match = m.scorecard?.match;
  const isAdmin = auth.user?.role === 'admin';
  const latest = m.balls[m.balls.length - 1];
  const title = useMemo(
    () => (match ? match.name.replace(/,/g, ' · ').toUpperCase() : matchId === 'demo' ? 'DEMO MATCH' : 'MATCH CENTRE'),
    [match, matchId],
  );

  return (
    <div className="mx-auto w-full max-w-[1400px] px-3 pt-4 sm:px-4">
      <CelebrationOverlay celebration={m.celebration} />

      {/* Match header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
            <Link href="/" className="hover:text-ink">Matches</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-ink/70">Match centre</span>
          </nav>
          <h1 className="mt-1 truncate font-display text-xl font-black tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-0.5 text-xs text-muted">
            {match?.venue ?? 'Wankhede Stadium, Mumbai'} · {match?.format ?? 'T20'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setAdminOpen(true)}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-crimson/30 bg-crimson/10 px-2.5 text-[11px] font-bold text-crimson transition hover:bg-crimson/20"
          >
            <Shield className="h-3.5 w-3.5" /> Admin panel
          </button>
        )}
      </div>

      {/* Telemetry bar */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-1.5 text-[10px] font-medium text-muted">
        <span className={`flex items-center gap-1 font-bold ${m.connection === 'live' ? 'text-crimson' : 'text-gold'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${m.connection === 'live' ? 'animate-pulse bg-crimson' : 'bg-gold'}`} />
          {m.connection === 'live' ? '● LIVE' : m.connection.toUpperCase()}
        </span>
        <span className="flex items-center gap-1">
          <Bot className="h-3 w-3" /> Source: Demo Simulator
        </span>
        <span className="tnum" suppressHydrationWarning>Last update: {now ?? '—'}</span>
        <span className="tnum">Last event: #{match?.lastSeq ?? 0}</span>
        {latest && <span className="tnum">Last ball: {latest.bowler} to {latest.batsman}</span>}
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0">
          <Scoreboard scorecard={m.scorecard} balls={m.balls} onRefresh={() => void m.refresh()} />
          {match && <div className="mt-2"><WinProbability match={match} /></div>}

          <div className="mt-4 flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1" role="tablist" aria-label="Match sections">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  tab === item.id ? 'bg-turf text-obsidian' : 'text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div key={tab} className="mt-3">
            {tab === 'live' && (
              <LiveTab
                scorecard={m.scorecard}
                balls={m.balls}
                predictions={m.myPredictions}
                predictionLock={m.predictionLock}
                isLoggedIn={Boolean(auth.user)}
                onNeedAuth={() => setAuthOpen(true)}
                onPredict={m.predict}
                onToast={showToast}
                celebration={m.celebration}
              />
            )}
            {tab === 'scorecard' && <ScorecardTab scorecard={m.scorecard} />}
            {tab === 'analytics' && (
              <div className="space-y-4">
                <WormChart innings={m.scorecard?.innings ?? []} />
                <ManhattanChart innings={m.scorecard?.innings ?? []} />
              </div>
            )}
            {tab === 'predict' && (
              <PredictTab
                scorecard={m.scorecard}
                predictions={m.myPredictions}
                leaderboard={m.leaderboard}
                predictionLock={m.predictionLock}
                isLoggedIn={Boolean(auth.user)}
                currentUserId={auth.user?.id}
                onNeedAuth={() => setAuthOpen(true)}
                onPredict={m.predict}
                onToast={showToast}
              />
            )}
            {tab === 'chat' && (
              <ChatTab
                messages={m.chat}
                currentUserId={auth.user?.id}
                isLoggedIn={Boolean(auth.user)}
                onNeedAuth={() => setAuthOpen(true)}
                onSend={m.sendChat}
              />
            )}
            {tab === 'ask' && <AskTab onAsk={m.ask} initialQuestion={askQuestion} />}
          </div>
        </div>

        {/* Right action rail */}
        <aside className="space-y-3 lg:sticky lg:top-[68px]" aria-label="Match action rail">
          <ChaseMeter match={match ?? fallbackMatch(matchId)} />
          <MatchSnapshot scorecard={m.scorecard} onAsk={() => setTab('ask')} />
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
          <section className="glass p-4" aria-labelledby="rail-chat-title">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="rail-chat-title" className="flex items-center gap-1.5 text-sm font-bold">
                <MessageCircle className="h-3.5 w-3.5 text-turf" /> Fan zone
              </h2>
              <button type="button" onClick={() => setTab('chat')} className="text-[11px] font-semibold text-turf hover:underline">
                Open chat
              </button>
            </div>
            {m.chat.length === 0 ? (
              <p className="text-xs text-muted">No messages yet. Be the first voice in the crowd.</p>
            ) : (
              <ul className="space-y-2">
                {m.chat.slice(-3).map((message) => (
                  <li key={message.id} className="text-xs">
                    <span className="font-semibold text-ink/80">{message.name}</span>
                    <span className="ml-1.5 text-[10px] text-muted tnum">{clock(message.createdAt)}</span>
                    <p className="truncate text-muted">{message.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Link href="/match/demo?tab=predict" className="glass flex items-center justify-between gap-2 p-3 text-xs font-semibold text-turf transition hover:bg-white/[0.04]">
            <span className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5" /> Full leaderboard</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </aside>
      </div>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onLogin={auth.login} onSignup={auth.signup} onToast={showToast} />
      <AdminDrawer
        open={adminOpen && Boolean(isAdmin)}
        onClose={() => setAdminOpen(false)}
        paused={Boolean(match?.paused)}
        speedMs={match?.speedMs ?? 3000}
        onAction={m.admin}
        onToast={showToast}
      />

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

      <div aria-live="polite" className="sr-only">{m.liveRegion}</div>
      <div aria-live="assertive" className="sr-only">
        {m.celebration?.kind === 'wicket' ? `${m.celebration.ball.batsman} is out.` : ''}
      </div>

      {!match && (
        <div className="mt-4 flex items-center gap-2 text-xs text-muted">
          <AlertTriangle className="h-3.5 w-3.5 text-gold" /> Waiting for the score feed…
        </div>
      )}
      <p className="mt-4 flex items-center gap-1 text-[10px] text-muted">
        <Radio className="h-3 w-3" /> WebSocket feed · match id <span className="font-mono">{matchId}</span>
      </p>
    </div>
  );
}

/** Minimal shape so the chase card can render before the scorecard loads. */
function fallbackMatch(matchId: string) {
  return {
    id: matchId,
    name: 'Demo match',
    status: 'live',
    format: 'T20',
    venue: '',
    innings: 1,
    overIndex: 0,
    lastSeq: 0,
    paused: false,
    speedMs: 3000,
    target: null,
    battingTeam: { name: 'Team A', code: 'TMA', flag: '🏏' },
    bowlingTeam: { name: 'Team B', code: 'TMB', flag: '🏏' },
    runs: 0,
    wickets: 0,
    overs: '0.0',
    runRate: 0,
    score: '0/0',
    teams: [],
    currentBatters: [],
    currentBowler: null,
    currentOver: [],
    partnership: { runs: 0, balls: 0 },
  };
}
