'use client';

import Link from 'next/link';
import { Radio, Sparkles } from 'lucide-react';
import { useConnection } from '@/lib/useConnection';

const COLUMNS = [
  {
    title: 'Match centre',
    links: [
      { href: '/live', label: 'Live matches' },
      { href: '/upcoming', label: 'Upcoming' },
      { href: '/results', label: 'Results' },
      { href: '/match/demo', label: 'Demo match' },
    ],
  },
  {
    title: 'The show',
    links: [
      { href: '/match/demo?tab=predict', label: 'Predictions' },
      { href: '/match/demo?tab=chat', label: 'Fan zone' },
      { href: '/match/demo?tab=ask', label: 'Ask the match' },
      { href: '/match/demo?tab=analytics', label: 'Analytics' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/login', label: 'Sign in' },
      { href: '/signup', label: 'Create account' },
      { href: '/profile', label: 'My profile' },
    ],
  },
];

export function SiteFooter() {
  const connection = useConnection();
  const live = connection === 'live';

  return (
    <footer className="relative mt-10 border-t border-white/[0.07] bg-surface/40">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-turf/40 to-transparent" aria-hidden="true" />
      <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-turf to-turf/60 text-sm font-black text-obsidian shadow-glow">
                K
              </span>
              <span className="font-display text-base font-black tracking-tight">
                KRIKBUZZ <span className="text-turf">LIVE</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-muted">
              A broadcast-grade cricket match centre: ball-by-ball events, AI commentary, next-over predictions and a
              moderated fan zone, with a scorecard that keeps working offline.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={`chip border ${live ? 'border-turf/30 bg-turf/10 text-turf' : 'border-white/10 bg-white/[0.04] text-muted'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${live ? 'animate-pulse bg-turf' : 'bg-muted'}`} />
                {live ? 'Live feed connected' : connection === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
              </span>
              <span className="chip border border-gold/25 bg-gold/10 text-gold">
                <Sparkles className="h-3 w-3" /> AI commentary
              </span>
            </div>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="kicker text-[9px] tracking-[0.2em]">{column.title}</p>
              <ul className="mt-2.5 space-y-1.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="text-xs font-medium text-ink/75 transition hover:text-turf">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-[10px] text-muted">
          <p className="flex items-center gap-1.5">
            <Radio className="h-3 w-3 text-turf" />
            Scores in the demo match come from a 3-second simulator, not a real fixture. CricAPI fixtures are listed
            separately.
          </p>
          <p className="flex items-center gap-3">
            <span>Krikbuzz Live</span>
            <span>© {new Date().getFullYear()}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
