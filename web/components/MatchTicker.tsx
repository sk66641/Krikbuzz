'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Radio } from 'lucide-react';
import type { MatchCard } from '@/lib/types';
import { TeamFlag } from './TeamFlag';

const STATE_STYLE: Record<MatchCard['state'], string> = {
  live: 'bg-crimson/15 text-crimson',
  upcoming: 'bg-gold/15 text-gold',
  ended: 'bg-white/[0.06] text-muted',
};

const STATE_LABEL: Record<MatchCard['state'], string> = {
  live: '● LIVE',
  upcoming: 'UPCOMING',
  ended: 'FINAL',
};

export function MatchTicker({ matches, activeId }: { matches: MatchCard[]; activeId?: string }) {
  const scroller = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeId) return;
    const node = scroller.current?.querySelector<HTMLElement>(`[data-match="${activeId}"]`);
    node?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [activeId]);

  if (matches.length === 0) {
    return (
      <div className="border-b border-white/[0.07] bg-surface/60">
        <div className="mx-auto flex h-11 max-w-[1400px] items-center gap-2 px-4 text-[11px] text-muted">
          <Radio className="h-3.5 w-3.5" /> Loading live matches…
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-white/[0.07] bg-surface/60">
      <div
        ref={scroller}
        className="mx-auto flex max-w-[1400px] items-stretch gap-2 overflow-x-auto scrollbar-thin px-3 py-1.5"
        aria-label="Live match ticker"
      >
        {matches.map((match) => {
          const [home, away] = match.teams;
          const active = match.id === activeId;
          return (
            <Link
              key={match.id}
              href={`/match/${match.id}`}
              data-match={match.id}
              className={`relative flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 pl-3 transition ${
                active
                  ? 'border-turf/40 bg-turf/[0.08]'
                  : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
              }`}
            >
              {(active || match.state === 'live') && (
                <span className={`absolute inset-y-1 left-0 w-[2px] rounded-full ${active ? 'bg-turf shadow-glow' : 'bg-crimson/70'}`} aria-hidden="true" />
              )}
              <span className={`chip ${STATE_STYLE[match.state]} px-1.5 py-0.5 text-[9px]`}>{STATE_LABEL[match.state]}</span>
              <span className="flex items-center gap-1.5">
                <span className="flex items-center gap-1">
                  <TeamFlag code={home?.code ?? 'TBD'} name={home?.name} size={18} />
                  <span className="text-[11px] font-semibold text-ink">{home?.code ?? 'TBD'}</span>
                  <span className="tnum text-[11px] font-bold text-ink/90">{home?.score ?? '—'}</span>
                </span>
                <span className="text-[10px] text-muted">v</span>
                <span className="flex items-center gap-1">
                  <TeamFlag code={away?.code ?? 'TBD'} name={away?.name} size={18} />
                  <span className="text-[11px] font-semibold text-ink">{away?.code ?? 'TBD'}</span>
                  <span className="tnum text-[11px] font-bold text-ink/90">{away?.score ?? '—'}</span>
                </span>
              </span>
              <span className="max-w-[170px] truncate border-l border-white/10 pl-2 text-[10px] text-muted">
                {match.source === 'simulator' ? 'Simulator' : match.format}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
