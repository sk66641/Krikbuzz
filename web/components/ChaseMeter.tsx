'use client';

import { motion } from 'framer-motion';
import { Crosshair } from 'lucide-react';
import type { MatchSummary } from '@/lib/types';

export function ChaseMeter({ match }: { match: MatchSummary }) {
  if (match.target === null) {
    return (
      <section className="glass p-4" aria-labelledby="chase-title">
        <h2 id="chase-title" className="flex items-center gap-1.5 text-sm font-bold">
          <Crosshair className="h-3.5 w-3.5 text-turf" /> Chase meter
        </h2>
        <p className="mt-1 text-xs text-muted">The chase starts in the second innings. First innings score sets the target.</p>
      </section>
    );
  }

  const legalBalls = Number(match.overs.split('.')[0] || 0) * 6 + Number(match.overs.split('.')[1] || 0);
  const ballsLeft = Math.max(0, 120 - legalBalls);
  const need = Math.max(0, match.target - match.runs);
  const scored = Math.min(match.runs, match.target);
  const pct = match.target > 0 ? Math.min(100, Math.round((scored / match.target) * 100)) : 0;
  const rrr = ballsLeft > 0 ? (need / ballsLeft) * 6 : 0;

  return (
    <section className="glass overflow-hidden" aria-labelledby="chase-title">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <h2 id="chase-title" className="flex items-center gap-1.5 text-sm font-bold">
          <Crosshair className="h-3.5 w-3.5 text-turf" /> Chase meter
        </h2>
        <span className="chip bg-white/[0.05] text-muted tnum">{ballsLeft} balls left</span>
      </div>
      <div className="p-4">
        <div className="flex items-end justify-between gap-2">
          <p className="font-display text-3xl font-black tnum">
            {match.runs}
            <span className="text-muted">/{match.wickets}</span>
          </p>
          <p className="pb-1 text-right text-xs text-muted tnum">
            Target <b className="text-ink">{match.target}</b>
            <br />
            RRR {rrr > 0 ? rrr.toFixed(2) : '—'}
          </p>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/[0.07]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-turf/70 to-turf"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 24 }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold tnum">
          <span className="text-turf">{scored} scored</span>
          <span className={need === 0 ? 'text-turf' : 'text-gold'}>{need === 0 ? 'Target reached' : `${need} needed`}</span>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted">
          {need === 0
            ? 'Chasing side is home.'
            : `${match.battingTeam.name} need ${need} runs in ${ballsLeft} balls`}
        </p>
      </div>
    </section>
  );
}
