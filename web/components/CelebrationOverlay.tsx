'use client';

import { AnimatePresence, motion } from 'framer-motion';
import type { Celebration } from '@/lib/useMatch';

const CONFIG = {
  four: {
    title: 'FOUR!',
    tone: 'text-gold',
    ring: 'from-gold/30 via-gold/5 to-transparent',
    border: 'border-gold/40',
  },
  six: {
    title: 'SIX!',
    tone: 'text-gold',
    ring: 'from-gold/40 via-gold/10 to-transparent',
    border: 'border-gold/50',
  },
  wicket: {
    title: 'WICKET!',
    tone: 'text-crimson',
    ring: 'from-crimson/40 via-crimson/10 to-transparent',
    border: 'border-crimson/50',
  },
} as const;

export function CelebrationOverlay({ celebration }: { celebration: Celebration | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:inset-x-auto lg:bottom-6 lg:left-6 lg:justify-start" aria-hidden="true">
      <AnimatePresence>
        {celebration && (
          <motion.div
            key={`${celebration.ball.seq}-${celebration.at}`}
            initial={{ opacity: 0, y: -24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className={`relative w-full max-w-sm overflow-hidden rounded-xl border ${CONFIG[celebration.kind].border} bg-obsidian/90 px-4 py-3 shadow-card backdrop-blur-xl`}
          >
            <div className={`absolute inset-0 -z-10 rounded-2xl bg-gradient-to-b ${CONFIG[celebration.kind].ring}`} />
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className={`font-display text-2xl font-black tracking-tight ${CONFIG[celebration.kind].tone}`}>
                  {CONFIG[celebration.kind].title}
                </p>
                <p className="mt-0.5 text-sm text-ink/90">
                  {celebration.ball.batsman} {celebration.kind === 'wicket' ? `(${celebration.ball.wicketType ?? 'out'})` : `smashes ${celebration.ball.runs} off ${celebration.ball.bowler}`}
                </p>
              </div>
              <div className="text-right tnum">
                <p className="text-xl font-bold">{celebration.ball.scoreboard.runs}/{celebration.ball.scoreboard.wickets}</p>
                <p className="text-xs text-muted">{celebration.ball.scoreboard.overs} ov</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
