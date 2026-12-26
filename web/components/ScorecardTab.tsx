'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { InningsLine, ScorecardResponse, Summary } from '@/lib/types';

function InningsTable({ ing }: { ing: InningsLine }) {
  const batters = ing.batters.filter((b) => b.balls > 0 || b.out);

  return (
    <>
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[520px] text-sm">
          <caption className="sr-only">Batting scorecard for {ing.battingTeam}</caption>
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-muted">
              <th scope="col" className="py-2 pr-2 text-left font-semibold">Batter</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">R</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">B</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">4s</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">6s</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">SR</th>
            </tr>
          </thead>
          <tbody>
            {batters.map((b) => (
              <tr key={b.name} className="border-b border-white/[0.04] last:border-0">
                <td className="py-2.5 pr-2">
                  <p className="font-medium">
                    {b.name}
                    {b.onStrike && <span className="ml-0.5 font-black text-turf">*</span>}
                  </p>
                  <p className="max-w-[190px] truncate text-[11px] text-muted">{b.dismissal ?? (b.out ? 'out' : 'not out')}</p>
                </td>
                <td className="px-2 py-2.5 text-right font-bold tnum">{b.runs}</td>
                <td className="px-2 py-2.5 text-right text-muted tnum">{b.balls}</td>
                <td className="px-2 py-2.5 text-right text-muted tnum">{b.fours}</td>
                <td className="px-2 py-2.5 text-right text-muted tnum">{b.sixes}</td>
                <td className="px-2 py-2.5 text-right text-muted tnum">{b.strikeRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-white/10 text-xs">
              <td className="py-2.5 font-semibold">Extras</td>
              <td colSpan={5} className="px-2 py-2.5 text-right text-muted tnum">
                {ing.extras.total} (wd {ing.extras.wides}, nb {ing.extras.noBalls}, b {ing.extras.byes}, lb {ing.extras.legByes})
              </td>
            </tr>
            <tr className="text-sm font-bold">
              <td className="py-2">Total</td>
              <td colSpan={5} className="px-2 py-2 text-right tnum">
                {ing.runs}/{ing.wickets} <span className="font-medium text-muted">({ing.overs} ov · RR {ing.runRate.toFixed(2)})</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-4">
        <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Fall of wickets</h3>
        {ing.fow.length === 0 ? (
          <p className="text-xs text-muted">No wickets have fallen.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {ing.fow.map((w) => (
              <span key={w.wicket} className="chip bg-white/[0.04] text-muted tnum" title={w.batter}>
                {w.wicket}-{w.runs} <span className="text-ink/70">({w.over})</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto scrollbar-thin">
        <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Bowling</h3>
        <table className="w-full min-w-[420px] text-sm">
          <caption className="sr-only">Bowling figures for {ing.bowlingTeam}</caption>
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-muted">
              <th scope="col" className="py-2 pr-2 text-left font-semibold">Bowler</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">O</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">M</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">R</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">W</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold">Econ</th>
            </tr>
          </thead>
          <tbody>
            {ing.bowlers
              .filter((b) => b.balls > 0)
              .map((b) => (
                <tr key={b.name} className="border-b border-white/[0.04] last:border-0">
                  <td className="py-2.5 pr-2 font-medium">{b.name}</td>
                  <td className="px-2 py-2.5 text-right tnum">{b.overs}</td>
                  <td className="px-2 py-2.5 text-right text-muted tnum">{b.maidens}</td>
                  <td className="px-2 py-2.5 text-right text-muted tnum">{b.runs}</td>
                  <td className="px-2 py-2.5 text-right font-bold tnum">{b.wickets}</td>
                  <td className="px-2 py-2.5 text-right text-muted tnum">{b.economy.toFixed(2)}</td>
                </tr>
              ))}
            {ing.bowlers.every((b) => b.balls === 0) && (
              <tr>
                <td colSpan={6} className="py-3 text-xs text-muted">No bowling figures yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Highlights({ summaries, innings }: { summaries: Summary[]; innings: number }) {
  const mine = summaries.filter((s) => s.innings === innings);
  if (mine.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 p-4 text-center">
        <Sparkles className="mx-auto h-5 w-5 text-muted" />
        <p className="mt-1.5 text-sm font-medium">AI innings highlights</p>
        <p className="text-xs text-muted">Three grounded highlights appear when this innings ends.</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {mine.map((summary) => (
        <div key={summary.createdAt} className="rounded-xl border border-turf/20 bg-turf/[0.05] p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-turf">
            <Sparkles className="h-3 w-3" /> AI innings summary
          </p>
          <ul className="space-y-1.5">
            {summary.highlights.map((line, i) => (
              <li key={i} className="flex gap-2 text-sm leading-snug text-ink/90">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-turf" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ScorecardTab({ scorecard }: { scorecard: ScorecardResponse | null }) {
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [scorecard?.innings.length]);

  if (!scorecard) {
    return (
      <div className="space-y-3">
        <div className="glass h-24 skeleton" />
        <div className="glass h-64 skeleton" />
      </div>
    );
  }

  const index = selected ?? scorecard.innings.length - 1;
  const ing = scorecard.innings[index];

  return (
    <div className="space-y-4">
      {scorecard.innings.length > 1 && (
        <div className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1" role="tablist" aria-label="Innings">
          {scorecard.innings.map((inn, i) => (
            <button
              key={inn.number}
              type="button"
              role="tab"
              aria-selected={i === index}
              onClick={() => setSelected(i)}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                i === index ? 'bg-turf text-obsidian' : 'text-muted hover:text-ink'
              }`}
            >
              {inn.battingTeam} · {inn.runs}/{inn.wickets}
            </button>
          ))}
        </div>
      )}

      <section className="glass p-4" aria-labelledby="batting-title">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1">
          <h2 id="batting-title" className="text-sm font-bold">
            {ing.battingTeam} innings
            {ing.closed && <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-muted">closed</span>}
          </h2>
          <span className="text-xs text-muted tnum">
            {ing.runs}/{ing.wickets} · {ing.overs} overs
            {ing.target !== null && ` · target ${ing.target}`}
          </span>
        </div>
        <InningsTable ing={ing} />
      </section>

      <Highlights summaries={scorecard.summaries} innings={ing.number} />
    </div>
  );
}
