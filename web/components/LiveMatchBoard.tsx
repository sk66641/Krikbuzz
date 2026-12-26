'use client';

import Link from 'next/link';
import { ArrowRight, Clock, MapPin, Radio, Sparkles, Trophy } from 'lucide-react';
import { useLiveMatches } from '@/lib/useLiveMatches';
import { MatchTile } from './MatchTile';

const STATE_STYLE = {
  live: 'border-crimson/30 bg-crimson/10 text-crimson',
  upcoming: 'border-gold/30 bg-gold/10 text-gold',
  ended: 'border-white/10 bg-white/[0.05] text-muted',
} as const;

/** Read-only CricAPI match centre: real score, no simulator widgets. */
export function LiveMatchBoard({ matchId }: { matchId: string }) {
  const { matches, quota, loadedAt } = useLiveMatches(60_000);
  const match = matches.find((item) => item.id === matchId);

  if (!match) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 pt-8">
        <div className="glass px-4 py-12 text-center">
          <Radio className="mx-auto h-7 w-7 text-muted" />
          <p className="mt-2 text-sm font-semibold">This match is not in the live feed</p>
          <p className="mt-1 text-xs text-muted">
            CricAPI lists only current fixtures. The demo match always works.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/" className="btn-primary px-4 py-2 text-xs">Back to matches</Link>
            <Link href="/match/demo" className="btn-ghost px-4 py-2 text-xs">Open demo match</Link>
          </div>
        </div>
      </div>
    );
  }

  const [home, away] = match.teams;

  return (
    <div className="mx-auto w-full max-w-[1000px] px-3 pt-4 sm:px-4">
      <nav aria-label="Breadcrumb" className="text-[10px] font-semibold uppercase tracking-wider text-muted">
        <Link href="/" className="hover:text-ink">Matches</Link> <span className="mx-1">›</span> <span className="text-ink/70">Match centre</span>
      </nav>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-black tracking-tight sm:text-3xl">
            {home?.name} vs {away?.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {match.venue}</span>
            <span>{match.format}</span>
            <span className="tnum">CricAPI feed</span>
          </p>
        </div>
        <span className={`chip border ${STATE_STYLE[match.state]}`}>{match.state === 'live' ? '● LIVE' : match.state.toUpperCase()}</span>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.08] bg-surface/85 shadow-card">
        <div className="grid grid-cols-2 divide-x divide-white/[0.06]">
          {[home, away].filter(Boolean).map((team) => (
            <div key={team!.name} className="p-4 sm:p-5">
              <div className="flex items-center gap-2">
                {team!.img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={team!.img} alt="" width={36} height={36} className="h-9 w-9 rounded-full bg-white/10 object-contain" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-xl">{team!.flag}</span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-muted">{team!.name}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-turf">{team!.code}</p>
                </div>
              </div>
              <p className="mt-3 font-display text-3xl font-black tracking-tight tnum sm:text-5xl">{team!.score}</p>
              <p className="mt-1 text-xs text-muted tnum">{team!.overs} overs</p>
            </div>
          ))}
        </div>
        <div className="border-t border-white/[0.06] px-4 py-3">
          <p className="text-sm font-semibold">{match.status}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted tnum">
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {loadedAt ? `updated ${loadedAt.toLocaleTimeString()}` : 'syncing'}</span>
            <span>{quota ? `quota ${quota.used}/${quota.limit}` : 'quota —'}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="glass p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold"><Radio className="h-3.5 w-3.5 text-turf" /> Live score only</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            This match comes from the CricAPI feed. Ball-by-ball commentary, win probability, predictions and fan chat run on
            the always-live demo match.
          </p>
          <Link href="/match/demo" className="btn-primary mt-3 w-full py-2 text-xs">
            Open demo match centre <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
        <section className="glass p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold"><Sparkles className="h-3.5 w-3.5 text-gold" /> Want the full show?</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Ask the match, predict the next over and climb the leaderboard. All of it works without a CricAPI key.
          </p>
          <Link href="/match/demo?tab=ask" className="btn-ghost mt-3 w-full py-2 text-xs">
            <Trophy className="h-3.5 w-3.5 text-gold" /> Try Ask AI
          </Link>
        </section>
      </div>

      {matches.some((item) => item.id !== match.id) && (
        <section className="mt-5" aria-labelledby="more-live">
          <h2 id="more-live" className="mb-2 text-sm font-bold">More matches</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {matches.filter((item) => item.id !== match.id).slice(0, 6).map((item) => (
              <MatchTile key={item.id} match={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
