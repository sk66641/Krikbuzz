'use client';

import type { InningsLine } from '@/lib/types';

/** Runs per over bars with wicket markers. Pure CSS so it stays light. */
export function ManhattanChart({ innings }: { innings: InningsLine[] }) {
  const active = innings[innings.length - 1];
  if (!active) {
    return (
      <section className="glass p-4">
        <h2 className="text-sm font-bold">Manhattan</h2>
        <p className="mt-2 text-xs text-muted">Runs per over will draw here once the innings starts.</p>
      </section>
    );
  }

  const overs = active.overRuns ?? [];
  const max = Math.max(6, ...overs);
  const wicketsByOver = new Map<number, number>();
  for (const fall of active.fow ?? []) {
    const over = Number(fall.over.split('.')[0] || 0);
    wicketsByOver.set(over, (wicketsByOver.get(over) ?? 0) + 1);
  }

  return (
    <section className="glass p-4" aria-labelledby="manhattan-title">
      <div className="flex items-center justify-between">
        <h2 id="manhattan-title" className="text-sm font-bold">Manhattan · runs per over</h2>
        <span className="text-[10px] text-muted tnum">{active.battingTeam}</span>
      </div>
      <div className="mt-3 flex h-40 items-end gap-1 overflow-x-auto scrollbar-thin" role="img" aria-label={`Runs per over for ${active.battingTeam}`}>
        {overs.map((runs, index) => {
          const height = Math.max(4, Math.round((runs / max) * 100));
          const wickets = wicketsByOver.get(index) ?? 0;
          return (
            <div key={index} className="group flex min-w-[10px] flex-1 flex-col items-center justify-end gap-0.5" title={`Over ${index + 1}: ${runs} runs${wickets ? `, ${wickets} wicket` : ''}`}>
              {wickets > 0 && <span className="h-1.5 w-1.5 rounded-full bg-crimson" />}
              <div
                className={`w-full rounded-t ${runs >= 10 ? 'bg-gold/80' : runs >= 6 ? 'bg-turf/60' : 'bg-turf/35'}`}
                style={{ height: `${height}%` }}
              />
            </div>
          );
        })}
        {overs.length === 0 && <p className="text-xs text-muted">No overs bowled yet.</p>}
      </div>
      <p className="mt-2 text-[10px] text-muted">Gold = 10+ run over · red dot = wicket</p>
    </section>
  );
}
