'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, PauseCircle } from 'lucide-react';
import type { BallChip, BallEvent, ScorecardResponse } from '@/lib/types';
import { ballLabel } from '@/lib/format';
import { TeamFlag } from './TeamFlag';

function chipTone(chip: BallChip): string {
  if (chip.isWicket) return 'bg-crimson text-white';
  if (chip.runs >= 6) return 'bg-gold text-obsidian';
  if (chip.runs >= 4) return 'bg-gold/80 text-obsidian';
  if (!chip.isLegal) return 'bg-crimson/20 text-crimson border border-crimson/40';
  if (chip.runs === 0) return 'bg-white/[0.06] text-muted';
  return 'bg-turf/15 text-turf border border-turf/30';
}

function deriveChips(balls: BallEvent[], match: ScorecardResponse['match']): BallChip[] {
  return balls
    .filter((b) => b.innings === match.innings && b.over === match.overIndex)
    .map((b) => ({ label: ballLabel(b), runs: b.runs, isWicket: b.isWicket, isLegal: b.isLegal }));
}

export function Scoreboard({
  scorecard,
  balls,
  onRefresh,
}: {
  scorecard: ScorecardResponse | null;
  balls: BallEvent[];
  onRefresh?: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  if (!scorecard) {
    return (
      <div className="w-full">
        <div className="glass p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-9 w-28" />
            </div>
            <div className="skeleton h-8 w-24" />
          </div>
        </div>
      </div>
    );
  }

  const m = scorecard.match;
  const chips = m.currentOver?.length ? m.currentOver : deriveChips(balls, m);
  const legalBalls = Math.floor(Number(m.overs.split('.')[0] || 0)) * 6 + Number(m.overs.split('.')[1] || 0);
  const projected = legalBalls > 0 ? Math.round(m.runRate * 20) : 0;
  const need = m.target !== null ? Math.max(0, m.target - m.runs) : null;

  return (
    <div className="sticky top-[60px] z-30 w-full">
      <div className="glass overflow-hidden">
        {/* Team strip */}
        <div className="grid grid-cols-2 divide-x divide-white/[0.06] border-b border-white/[0.06]">
          {m.teams.map((team) => (
            <div
              key={team.code}
              className={`flex items-center gap-2 px-3 py-2 sm:px-4 ${team.active ? 'bg-turf/[0.06]' : 'opacity-70'}`}
            >
              <TeamFlag code={team.code} name={team.name} size={24} />
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {team.name}
                </p>
                <p className="tnum text-base font-bold leading-tight">
                  {team.score}
                  <span className="ml-1.5 text-xs font-medium text-muted">({team.overs})</span>
                </p>
              </div>
              {team.active && <span className="ml-auto hidden h-2 w-2 rounded-full bg-turf sm:block" aria-label="Batting now" />}
            </div>
          ))}
        </div>

        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
            >
              <div className="px-3 pb-3 pt-3 sm:px-4">
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
                  <div className="flex items-end gap-2">
                    <TeamFlag code={m.battingTeam.code} name={m.battingTeam.name} size={28} />
                    <motion.p
                      key={`${m.runs}-${m.wickets}`}
                      initial={{ y: 6, opacity: 0.4 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                      className="tnum font-display text-4xl font-black tracking-tight sm:text-5xl"
                    >
                      {m.runs}
                      <span className="text-muted">/</span>
                      {m.wickets}
                    </motion.p>
                    <div className="pb-1.5 text-xs text-muted tnum">
                      <p className="font-semibold text-ink/90">{m.overs} overs</p>
                      <p>CRR {m.runRate.toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="chip bg-white/[0.05] text-muted tnum">
                      Projected <b className="text-ink">{projected}</b>
                    </span>
                    {m.paused && (
                      <span className="chip border border-gold/30 bg-gold/10 text-gold">
                        <PauseCircle className="h-3 w-3" /> PAUSED
                      </span>
                    )}
                    {need !== null && (
                      <span className="chip border border-gold/30 bg-gold/10 text-gold tnum">
                        Need {need} off {Math.max(0, 120 - legalBalls)} balls
                      </span>
                    )}
                  </div>
                </div>

                {/* Batters + bowler */}
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="glass-soft px-3 py-2">
                    {m.currentBatters.map((b) => (
                      <div key={b.name} className="flex items-center justify-between gap-2 py-0.5 text-sm">
                        <span className="truncate font-medium">
                          {b.name}
                          {b.onStrike && <span className="ml-0.5 font-black text-turf">*</span>}
                        </span>
                        <span className="tnum shrink-0 text-ink/90">
                          <b>{b.runs}</b>
                          <span className="text-muted"> ({b.balls})</span>
                          <span className="ml-2 hidden text-[11px] text-muted sm:inline">SR {b.strikeRate.toFixed(1)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="glass-soft flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    {m.currentBowler ? (
                      <>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Bowling</p>
                          <p className="truncate font-medium">{m.currentBowler.name}</p>
                        </div>
                        <div className="tnum shrink-0 text-right text-xs text-muted">
                          <p className="font-semibold text-ink">
                            {m.currentBowler.wickets}/{m.currentBowler.runs}
                          </p>
                          <p>
                            {m.currentBowler.overs} ov · Econ {m.currentBowler.economy.toFixed(2)}
                          </p>
                        </div>
                      </>
                    ) : (
                      <p className="text-muted">Bowler warming up…</p>
                    )}
                  </div>
                </div>

                {/* Live over strip */}
                <div className="mt-3 flex items-center gap-2">
                  <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    This over
                  </span>
                  <div className="flex flex-1 items-center gap-1.5 overflow-x-auto scrollbar-thin" aria-label="Deliveries in the current over">
                    {chips.length === 0 && <span className="text-xs text-muted">New over — first ball coming up</span>}
                    {chips.map((chip, index) => (
                      <motion.span
                        key={`${index}-${chip.label}`}
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                        className={`pill-ball shrink-0 ${chipTone(chip)} ${index === chips.length - 1 ? 'ring-2 ring-white/25' : ''}`}
                        title={`${chip.label}${chip.label !== String(chip.runs) ? ` · ${chip.runs} run(s)` : ''}`}
                      >
                        {chip.label}
                      </motion.span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => {
            setCollapsed((v) => !v);
            if (collapsed) onRefresh?.();
          }}
          aria-expanded={!collapsed}
          className="flex w-full items-center justify-center gap-1 border-t border-white/[0.06] py-1.5 text-[11px] font-semibold text-muted transition hover:bg-white/[0.03] hover:text-ink"
        >
          {collapsed ? 'Show scoreboard' : 'Hide details'}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${collapsed ? '' : 'rotate-180'}`} />
        </button>
      </div>
    </div>
  );
}
