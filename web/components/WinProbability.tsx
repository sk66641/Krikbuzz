'use client';

import { motion } from 'framer-motion';
import type { MatchSummary } from '@/lib/types';

/** Simple live model: run-rate gap, wickets in hand and balls left. */
export function winProbability(match: MatchSummary): { batting: number; bowling: number } | null {
  const legalBalls = Number(match.overs.split('.')[0] || 0) * 6 + Number(match.overs.split('.')[1] || 0);
  const ballsLeft = Math.max(0, 120 - legalBalls);
  const wicketsLeft = Math.max(0, 10 - match.wickets);
  if (match.target !== null && match.innings === 2) {
    const need = match.target - match.runs;
    if (need <= 0) return { batting: 100, bowling: 0 };
    if (ballsLeft === 0 || wicketsLeft === 0) return { batting: 0, bowling: 100 };
    const rrr = need / (ballsLeft / 6);
    const score = (match.runRate - rrr) * 0.42 + (wicketsLeft - 5) * 0.14 + (ballsLeft / 120 - 0.5) * 0.6;
    const raw = 1 / (1 + Math.exp(-score * 2));
    const batting = Math.round(Math.min(97, Math.max(3, raw * 100)));
    return { batting, bowling: 100 - batting };
  }
  const score = (match.runRate - 8) * 0.35 + (wicketsLeft - 5) * 0.12;
  const batting = Math.round(Math.min(80, Math.max(20, 50 + score * 30)));
  return { batting, bowling: 100 - batting };
}

export function WinProbability({ match }: { match: MatchSummary }) {
  const odds = winProbability(match);
  if (!odds) return null;
  return (
    <section className="glass p-3" aria-labelledby="win-prob-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="win-prob-title" className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Live win probability
        </h2>
        <span className="text-[10px] text-muted">model · not a prediction market</span>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] font-bold tnum">
        <span className="text-turf">
          {match.battingTeam.code} {odds.batting}%
        </span>
        <span className="text-gold">
          {match.bowlingTeam.code} {odds.bowling}%
        </span>
      </div>
      <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]" role="img" aria-label={`${match.battingTeam.code} ${odds.batting} percent, ${match.bowlingTeam.code} ${odds.bowling} percent`}>
        <motion.span
          className="h-full bg-turf"
          initial={false}
          animate={{ width: `${odds.batting}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        />
        <span className="h-full flex-1 bg-gold/80" />
      </div>
    </section>
  );
}
