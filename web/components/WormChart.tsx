'use client';

import { useMemo, useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { InningsLine } from '@/lib/types';

interface Datum {
  over: string;
  runs: number;
  cumulative: number;
}

export function WormChart({ innings }: { innings: InningsLine[] }) {
  const [mode, setMode] = useState<'worm' | 'manhattan'>('worm');
  const active = innings[innings.length - 1];

  const data = useMemo<Datum[]>(() => {
    if (!active) return [];
    let cumulative = 0;
    const rows: Datum[] = active.overRuns.map((runs, index) => {
      cumulative += runs;
      return { over: String(index + 1), runs, cumulative };
    });
    return rows;
  }, [active]);

  return (
    <section className="glass p-4" aria-label="Run progression chart">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink">Run Flow</h2>
          <p className="text-xs text-muted tnum">
            {active ? `${active.battingTeam} · ${active.runs}/${active.wickets} in ${active.overs} overs` : 'Waiting for the first over'}
          </p>
        </div>
        <div className="flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-xs font-semibold" role="tablist" aria-label="Chart mode">
          {(['worm', 'manhattan'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1.5 capitalize transition ${mode === m ? 'bg-turf text-obsidian' : 'text-muted hover:text-ink'}`}
            >
              {m === 'worm' ? 'Worm' : 'Manhattan'}
            </button>
          ))}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-muted">
          The chart draws itself as overs complete.
        </div>
      ) : (
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="over" tick={{ fill: '#8DA0B8', fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: '#8DA0B8', fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  background: '#0D1524',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  fontSize: 12,
                  color: '#E7EEF8',
                }}
                labelFormatter={(label) => `Over ${label}`}
                formatter={(value, name) => [String(value), name === 'cumulative' ? 'Total runs' : 'Runs in over']}
              />
              {mode === 'worm' ? (
                <>
                  <Bar dataKey="runs" fill="rgba(0,230,118,0.25)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Line
                    type="monotone"
                    dataKey="cumulative"
                    stroke="#00E676"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: '#00E676', strokeWidth: 0 }}
                    activeDot={{ r: 4 }}
                  />
                </>
              ) : (
                <Bar dataKey="runs" fill="#00E676" radius={[6, 6, 0, 0]} maxBarSize={26} />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
