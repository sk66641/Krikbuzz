'use client';

import { useEffect, useState } from 'react';
import { api, MATCH_ID } from './api';
import type { BallChip, MatchCard, MatchState } from './types';

interface RawTeam {
  name?: string;
  code?: string;
  flag?: string;
  img?: string;
  score?: string;
  overs?: string;
}

interface RawMatch {
  id?: string;
  name?: string;
  state?: MatchState;
  status?: string;
  source?: 'cricapi' | 'simulator';
  format?: string;
  venue?: string;
  teams?: RawTeam[];
  score?: string;
  overs?: string;
  updatedAt?: string;
  battingTeam?: { name?: string; code?: string; flag?: string };
  bowlingTeam?: { name?: string; code?: string; flag?: string };
  runs?: number;
  wickets?: number;
  paused?: boolean;
  runRate?: number;
  target?: number | null;
  currentOver?: BallChip[];
  currentBatters?: { name?: string; runs?: number; balls?: number; onStrike?: boolean }[];
}

function fallbackCode(name: string): string {
  return name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'TBD';
}

function normalise(raw: RawMatch, index: number): MatchCard {
  const teamNames =
    raw.teams?.map((t) => t.name ?? 'Team') ?? [raw.battingTeam?.name ?? 'Team A', raw.bowlingTeam?.name ?? 'Team B'];
  const teams = teamNames.slice(0, 2).map((name, i) => {
    const team = raw.teams?.[i];
    const demoTeam = i === 0 ? raw.battingTeam : raw.bowlingTeam;
    const score =
      team?.score ?? (i === 0 && typeof raw.runs === 'number' ? `${raw.runs}/${raw.wickets ?? 0}` : '—');
    const overs = team?.overs ?? (i === 0 ? raw.overs : undefined) ?? '0.0';
    const result: MatchCard['teams'][number] = {
      name,
      code: team?.code ?? demoTeam?.code ?? fallbackCode(name),
      flag: team?.flag ?? demoTeam?.flag ?? '🏏',
      score,
      overs,
    };
    if (team?.img) result.img = team.img;
    return result;
  });
  while (teams.length < 2) {
    teams.push({ name: 'TBD', code: 'TBD', flag: '🏏', score: '—', overs: '0.0' });
  }
  const state: MatchState = raw.state ?? (raw.source === 'simulator' ? 'live' : 'live');
  const card: MatchCard = {
    id: raw.id ?? `match-${index}`,
    name: raw.name ?? `${teams[0].name} vs ${teams[1].name}`,
    state,
    status: raw.paused
      ? 'Simulation paused'
      : raw.source === 'simulator' && raw.status === 'live'
        ? 'Live · 3-second simulator'
        : raw.status ?? '—',
    source: raw.source ?? (String(raw.id ?? '').startsWith('cricapi-') ? 'cricapi' : 'simulator'),
    format: raw.format ?? 'T20',
    venue: raw.venue ?? '—',
    teams,
    score: raw.score ?? teams[0].score,
    overs: raw.overs ?? teams[0].overs,
    updatedAt: raw.updatedAt ?? null,
  };
  if (typeof raw.runRate === 'number') card.crr = raw.runRate;
  if (raw.target !== undefined) card.target = raw.target;
  if (raw.currentOver?.length) card.currentOver = raw.currentOver;
  if (raw.currentBatters?.length) {
    card.batters = raw.currentBatters.slice(0, 2).map((b) => ({
      name: b.name ?? 'Batter',
      runs: b.runs ?? 0,
      balls: b.balls ?? 0,
      onStrike: Boolean(b.onStrike),
    }));
  }
  return card;
}

/**
 * All matches for the shell: the always-live demo match plus CricAPI fixtures.
 * Polls the API only (never the provider), so it costs no CricAPI quota.
 */
export function useLiveMatches(intervalMs = 20_000) {
  const [matches, setMatches] = useState<MatchCard[]>([]);
  const [quota, setQuota] = useState<{ used: number; limit: number; mode: string } | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await api<{ matches: RawMatch[] }>('/api/matches');
        if (!alive) return;
        const list = (res.matches ?? []).map(normalise);
        setMatches(list);
        setLoadedAt(new Date());
        api<{ used: number; limit: number; mode: string }>('/api/quota')
          .then((q) => alive && setQuota(q))
          .catch(() => undefined);
      } catch {
        /* keep the previous list while offline */
      }
    };
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, intervalMs);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [intervalMs]);

  return { matches, quota, loadedAt, demoId: MATCH_ID };
}
