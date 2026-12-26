'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Radio, Sparkles, Trophy } from 'lucide-react';
import { ballLabel } from '@/lib/format';
import type { BallChip, BallEvent, MatchCard, MatchSummary } from '@/lib/types';
import { TeamFlag } from './TeamFlag';
import { winProbability } from './WinProbability';

function chipTone(chip: BallChip): string {
  if (chip.isWicket) return 'bg-crimson text-white shadow-[0_0_16px_rgba(244,63,94,0.45)]';
  if (chip.runs >= 6) return 'bg-gold text-obsidian shadow-[0_0_14px_rgba(245,158,11,0.4)]';
  if (chip.runs >= 4) return 'bg-gold/85 text-obsidian';
  if (!chip.isLegal) return 'border border-crimson/40 bg-crimson/15 text-crimson';
  if (chip.runs === 0) return 'bg-white/[0.08] text-muted';
  return 'border border-turf/30 bg-turf/15 text-turf';
}

export function BroadcastHero({
  match,
  summary,
  balls,
}: {
  match: MatchCard | null;
  summary: MatchSummary | null;
  balls: BallEvent[];
}) {
  const home = match?.teams[0];
  const away = match?.teams[1];
  const odds = summary ? winProbability(summary) : null;
  const latest = balls[balls.length - 1];
  const legalBalls = summary ? Number(summary.overs.split('.')[0] || 0) * 6 + Number(summary.overs.split('.')[1] || 0) : 0;
  const need = summary?.target != null ? Math.max(0, summary.target - summary.runs) : null;
  const ballsLeft = Math.max(0, 120 - legalBalls);
  const requiredRate = need !== null && ballsLeft > 0 ? (need / ballsLeft) * 6 : null;
  const projected = summary && legalBalls > 0 ? Math.round((summary.runs / legalBalls) * 120) : null;
  const equation = summary
    ? summary.target !== null
      ? `${summary.battingTeam.code} need ${need} runs in ${ballsLeft} balls`
      : `${summary.battingTeam.code} ${summary.runs}/${summary.wickets} (${summary.overs} ov) · CRR ${summary.runRate.toFixed(2)}`
    : 'Connecting to the live feed…';
  const chips = summary?.currentOver ?? [];
  const commentary = latest
    ? latest.commentary ?? `${latest.bowler} to ${latest.batsman} — ${latest.isWicket ? 'OUT!' : `${latest.runs} run${latest.runs === 1 ? '' : 's'}`}`
    : 'The next ball is coming up at Wankhede.';

  const stats = [
    { label: 'Run rate', value: summary ? summary.runRate.toFixed(2) : '—', tone: 'text-turf' },
    { label: 'Target', value: summary?.target ? String(summary.target) : '—', tone: 'text-gold' },
    { label: 'Need', value: need !== null ? `${need}` : '—', hint: need !== null ? `${ballsLeft} balls` : undefined, tone: 'text-ink' },
    { label: 'Req. rate', value: requiredRate !== null ? requiredRate.toFixed(2) : projected ? String(projected) : '—', hint: requiredRate !== null ? undefined : 'projected', tone: 'text-ink' },
  ];

  return (
    <section
      className="glass glass-edge relative isolate overflow-hidden rounded-[28px] px-4 py-5 sm:px-6 sm:py-7"
      aria-labelledby="hero-title"
    >
      {/* Aurora floodlights */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute -left-28 -top-40 h-[26rem] w-[26rem] animate-aurora rounded-full bg-turf/25 blur-[110px]" />
        <div className="absolute -right-24 -top-28 h-80 w-80 animate-aurora rounded-full bg-gold/15 blur-[100px] [animation-delay:-6s]" />
        <div className="absolute bottom-[-8rem] left-1/3 h-72 w-72 rounded-full bg-crimson/10 blur-[90px]" />
        <div
          className="absolute inset-0 opacity-[0.05] [mask-image:radial-gradient(circle_at_30%_20%,#000,transparent_75%)]"
          style={{ backgroundImage: 'linear-gradient(rgb(255 255 255 / 0.6) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.6) 1px, transparent 1px)', backgroundSize: '46px 46px' }}
        />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-obsidian/70 to-transparent" />
      </div>

      {/* Broadcast top line */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="chip border border-crimson/30 bg-crimson/10 pl-2 pr-3 text-crimson">
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 animate-ping rounded-full bg-crimson/70" />
            <span className="relative h-2 w-2 rounded-full bg-crimson" />
          </span>
          <span className="font-bold tracking-[0.14em]">LIVE BROADCAST</span>
          <span className="text-crimson/40">/</span>
          <span className="max-w-[46vw] truncate font-medium text-crimson/85 sm:max-w-none">{match?.venue ?? 'Wankhede Stadium, Mumbai'}</span>
        </span>
        <span className="kicker hidden sm:block">
          {match?.format ?? 'T20'} · Demo broadcast · AI commentary
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-stretch lg:gap-6">
        {/* Left: title + scoreline */}
        <div className="min-w-0">
          <p className="kicker flex items-center gap-1.5 text-turf">
            <Sparkles className="h-3 w-3" /> Match of the day
          </p>
          <h1
            id="hero-title"
            className="mt-2 font-display text-[40px] font-black leading-[0.9] tracking-[-0.03em] sm:text-6xl xl:text-7xl"
          >
            {home?.code ?? 'IND'}
            <span className="mx-2 inline-block align-middle text-2xl font-bold text-muted/50 sm:text-3xl">vs</span>
            {away?.code ?? 'AUS'}
          </h1>
          <p className="mt-2 max-w-md truncate text-sm font-medium text-muted">
            {home?.name ?? 'India'} vs {away?.name ?? 'Australia'}
            <span className="mx-1.5 text-muted/40">·</span>
            <span className="text-ink/70">Match centre</span>
          </p>

          {/* Team score rows */}
          <div className="mt-5 space-y-2.5">
            {(match?.teams ?? []).slice(0, 2).map((team, index) => {
              const batting = summary?.battingTeam.code === team.code;
              return (
                <div
                  key={team.name}
                  className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 transition ${
                    batting
                      ? 'border-turf/25 bg-gradient-to-r from-turf/[0.12] via-turf/[0.04] to-transparent shadow-[inset_0_1px_0_rgb(255_255_255_/_0.06)]'
                      : 'border-white/[0.07] bg-white/[0.02]'
                  }`}
                >
                  {batting && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-turf shadow-glow" aria-hidden="true" />}
                  <TeamFlag code={team.code} name={team.name} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold tracking-tight">{team.name}</p>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                      {team.code}
                      {batting && <span className="ml-1.5 text-turf">batting</span>}
                    </p>
                  </div>
                  <motion.span
                    key={`${team.code}-${team.score}`}
                    initial={{ opacity: 0.35, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 480, damping: 26 }}
                    className={`tnum shrink-0 font-display text-2xl font-black tracking-tight sm:text-3xl ${index === 0 ? '' : 'text-ink/90'}`}
                  >
                    {team.score}
                  </motion.span>
                  <span className="w-11 shrink-0 text-right text-[11px] font-medium text-muted tnum">({team.overs})</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-obsidian/50 px-3 py-1.5 text-xs font-semibold tnum backdrop-blur">
              <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-turf" />
              <span className="truncate">{equation}</span>
            </span>
            {summary?.paused && (
              <span className="chip border border-gold/30 bg-gold/10 text-gold">PAUSED</span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/match/demo" className="btn-primary group px-4 py-2.5 text-sm">
              <Radio className="h-4 w-4" /> Watch live match centre
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link href="/match/demo?tab=predict" className="btn-ghost px-4 py-2.5 text-sm">
              <Trophy className="h-4 w-4 text-gold" /> Quick predict
            </Link>
          </div>
        </div>

        {/* Right: live mini-broadcast card */}
        <div className="relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-obsidian/55 p-4 backdrop-blur-xl">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-turf/50 to-transparent" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-crimson">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson" /> Live now
            </span>
            <span className="text-[10px] text-muted tnum">{summary ? `${summary.overs} overs` : 'waiting'}</span>
          </div>

          {odds ? (
            <div className="mt-4">
              <div className="flex items-center justify-between text-[10px] font-bold tnum">
                <span className="text-turf">{summary?.battingTeam.code} {odds.batting}%</span>
                <span className="kicker text-[9px] tracking-[0.2em]">Win probability</span>
                <span className="text-gold">{summary?.bowlingTeam.code} {odds.bowling}%</span>
              </div>
              <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full border border-white/[0.07] bg-white/[0.07]">
                <motion.span
                  className="h-full bg-gradient-to-r from-turf/70 to-turf"
                  initial={false}
                  animate={{ width: `${odds.batting}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 22 }}
                />
                <span className="h-full flex-1 bg-gradient-to-r from-gold/70 to-gold" />
              </div>
            </div>
          ) : (
            <div className="mt-4 h-2.5 animate-pulse rounded-full bg-white/[0.06]" />
          )}

          <div className="mt-4 flex items-center gap-2">
            <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.16em] text-muted">This over</span>
            <div className="flex flex-1 items-center gap-1.5 overflow-x-auto scrollbar-thin">
              {chips.length === 0 && <span className="text-[10px] text-muted">New over</span>}
              <AnimatePresence initial={false}>
                {chips.map((chip, index) => (
                  <motion.span
                    key={`${index}-${chip.label}`}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                    className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tnum ${chipTone(chip)}`}
                  >
                    {chip.label}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <div className="mt-3 min-h-[42px] rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2">
            <AnimatePresence mode="wait">
              <motion.p
                key={latest?.seq ?? 'idle'}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.22 }}
                className="line-clamp-2 text-[11px] leading-snug text-ink/85"
              >
                <span className="mr-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded bg-turf/20 px-1 text-[9px] font-bold text-turf tnum">
                  {latest ? ballLabel(latest) : '—'}
                </span>
                {commentary}
              </motion.p>
            </AnimatePresence>
          </div>

          <p className="mt-2 flex items-center gap-1 text-[9px] font-medium text-muted/80">
            <Sparkles className="h-2.5 w-2.5 text-turf" /> AI commentary · template fallback ready
          </p>
        </div>
      </div>

      {/* Premium stat strip */}
      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-4 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2">
            <p className="kicker text-[9px] tracking-[0.18em]">{stat.label}</p>
            <p className={`mt-0.5 font-display text-xl font-black leading-none tnum ${stat.tone}`}>{stat.value}</p>
            {stat.hint && <p className="mt-0.5 text-[9px] text-muted">{stat.hint}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
