'use client';

import { Sparkles } from 'lucide-react';
import type { ScorecardResponse } from '@/lib/types';

export function MatchSnapshot({ scorecard, onAsk }: { scorecard: ScorecardResponse | null; onAsk: () => void }) {
  if (!scorecard) {
    return <div className="glass h-32 skeleton" />;
  }
  const m = scorecard.match;
  const legalBalls = Number(m.overs.split('.')[0] || 0) * 6 + Number(m.overs.split('.')[1] || 0);
  const ballsLeft = Math.max(0, 120 - legalBalls);
  const striker = m.currentBatters.find((b) => b.onStrike);
  const line =
    m.target !== null
      ? `${m.battingTeam.name} are ${m.runs}/${m.wickets} after ${m.overs} overs. They need ${Math.max(0, m.target - m.runs)} runs in ${ballsLeft} balls at ${m.runRate.toFixed(2)} an over.`
      : `${m.battingTeam.name} are ${m.runs}/${m.wickets} after ${m.overs} overs at ${m.runRate.toFixed(2)} an over.${striker ? ` ${striker.name} is on ${striker.runs} off ${striker.balls}.` : ''}`;

  return (
    <section className="glass overflow-hidden" aria-labelledby="snapshot-title">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <h2 id="snapshot-title" className="flex items-center gap-1.5 text-sm font-bold">
          <Sparkles className="h-3.5 w-3.5 text-turf" /> Match snapshot
        </h2>
        <span className="text-[10px] text-muted tnum">Innings {m.innings}</span>
      </div>
      <div className="p-4">
        <p className="text-xs leading-relaxed text-ink/90">{line}</p>
        <button type="button" onClick={onAsk} className="btn-ghost mt-3 w-full py-2 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-turf" /> Ask the match →
        </button>
      </div>
    </section>
  );
}
