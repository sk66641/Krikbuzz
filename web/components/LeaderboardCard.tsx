'use client';

import { motion } from 'framer-motion';
import { Award, Trophy } from 'lucide-react';
import { rankTone } from '@/lib/format';
import type { LeaderboardRow } from '@/lib/types';

export function LeaderboardCard({
  rows,
  currentUserId,
  limit,
}: {
  rows: LeaderboardRow[];
  currentUserId?: string;
  limit?: number;
}) {
  const visible = limit ? rows.slice(0, limit) : rows;

  return (
    <section className="glass p-4" aria-labelledby="leaderboard-title">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/15 text-gold">
          <Trophy className="h-4 w-4" />
        </span>
        <div>
          <h2 id="leaderboard-title" className="text-sm font-bold">Leaderboard</h2>
          <p className="text-xs text-muted">Live prediction points</p>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
          <Award className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-2 text-sm font-medium">No predictions yet</p>
          <p className="text-xs text-muted">Be the first on the board.</p>
        </div>
      ) : (
        <ol className="space-y-1.5">
          {visible.map((row) => (
            <motion.li
              layout
              key={row.userId}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 ${
                currentUserId === row.userId ? 'border border-turf/25 bg-turf/[0.06]' : 'bg-white/[0.02]'
              }`}
            >
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black tnum ${rankTone(row.rank)}`}>
                {row.rank}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{row.name}</span>
              <span className="text-[11px] text-muted tnum">{row.exactHits} exact</span>
              <span className="w-9 text-right text-sm font-bold text-turf tnum">{row.points}</span>
            </motion.li>
          ))}
        </ol>
      )}
    </section>
  );
}
