'use client';

import Link from 'next/link';
import { ArrowUpRight, Bot, Radio } from 'lucide-react';
import type { BallChip, MatchCard } from '@/lib/types';
import { TeamFlag } from './TeamFlag';

const STATE_STYLE: Record<MatchCard['state'], string> = {
  live: 'border-crimson/30 bg-crimson/10 text-crimson',
  upcoming: 'border-gold/30 bg-gold/10 text-gold',
  ended: 'border-white/10 bg-white/[0.05] text-muted',
};

const STATE_LABEL: Record<MatchCard['state'], string> = {
  live: '● LIVE',
  upcoming: 'UPCOMING',
  ended: 'FINAL',
};

function chipTone(chip: BallChip): string {
  if (chip.isWicket) return 'bg-crimson text-white';
  if (chip.runs >= 6) return 'bg-gold text-obsidian';
  if (chip.runs >= 4) return 'bg-gold/80 text-obsidian';
  if (!chip.isLegal) return 'border border-crimson/40 bg-crimson/15 text-crimson';
  if (chip.runs === 0) return 'bg-white/[0.07] text-muted';
  return 'border border-turf/30 bg-turf/15 text-turf';
}

export function MatchTile({ match, featured = false }: { match: MatchCard; featured?: boolean }) {
  return (
    <Link
      href={`/match/${match.id}`}
      className={`glass group relative flex flex-col overflow-hidden p-4 transition duration-300 hover:-translate-y-1 hover:border-turf/30 hover:shadow-turfRing ${
        featured ? 'ring-1 ring-turf/20' : ''
      }`}
    >
      {/* Light sweep on hover + top accent */}
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-turf/50 to-transparent opacity-0 transition group-hover:opacity-100"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent opacity-0 transition duration-700 group-hover:left-[110%] group-hover:opacity-100"
        aria-hidden="true"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
          {match.source === 'simulator' ? <Bot className="h-3 w-3 shrink-0" /> : <Radio className="h-3 w-3 shrink-0" />}
          <span className="truncate">{match.source === 'simulator' ? 'Demo simulator' : match.format}</span>
        </span>
        <span className={`chip border ${STATE_STYLE[match.state]} px-2 py-0.5 text-[9px]`}>{STATE_LABEL[match.state]}</span>
      </div>

      <div className="mt-3 space-y-2">
        {match.teams.map((team) => (
          <div key={team.name} className="flex items-center gap-2.5">
            <TeamFlag code={team.code} name={team.name} size={26} />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{team.name}</span>
            <span className="tnum shrink-0 font-display text-lg font-black tracking-tight">
              {team.score}
              <span className="ml-1 text-[10px] font-medium text-muted">({team.overs})</span>
            </span>
          </div>
        ))}
      </div>

      {/* Live micro row: CRR, batters, this over */}
      {(match.crr !== undefined || (match.currentOver?.length ?? 0) > 0) && (
        <div className="mt-2.5 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {match.crr !== undefined && (
              <span className="chip border border-white/10 bg-white/[0.04] text-muted tnum">CRR {match.crr.toFixed(2)}</span>
            )}
            {match.batters?.slice(0, 2).map((batter) => (
              <span key={batter.name} className="chip border border-white/[0.07] bg-white/[0.03] text-ink/80 tnum">
                {batter.name.split(' ').slice(-1)[0]} {batter.runs}
                <span className="text-muted">({batter.balls})</span>
                {batter.onStrike && <span className="font-black text-turf">*</span>}
              </span>
            ))}
          </div>
          {match.currentOver && match.currentOver.length > 0 && (
            <div className="flex items-center gap-1">
              <span className="mr-1 text-[9px] font-bold uppercase tracking-wider text-muted">Over</span>
              {match.currentOver.slice(-8).map((chip, index) => (
                <span key={`${index}-${chip.label}`} className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[9px] font-bold tnum ${chipTone(chip)}`}>
                  {chip.label}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="mt-2.5 line-clamp-2 text-[11px] leading-snug text-muted">{match.status}</p>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
        <span className="truncate text-[10px] text-muted">{match.venue}</span>
        <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-turf">
          Match centre <ArrowUpRight className="h-3 w-3 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </Link>
  );
}
