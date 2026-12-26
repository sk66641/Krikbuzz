'use client';

import { motion } from 'framer-motion';
import { Activity, Radio } from 'lucide-react';
import { ballLabel, ballTone, clock } from '@/lib/format';
import type { BallEvent, Prediction, ScorecardResponse } from '@/lib/types';
import type { Celebration } from '@/lib/useMatch';
import { QuickPredict } from './QuickPredict';
import { WormChart } from './WormChart';

interface Props {
  scorecard: ScorecardResponse | null;
  balls: BallEvent[];
  predictions: Prediction[];
  predictionLock: { innings: number; over: number; lockAt: string } | null;
  isLoggedIn: boolean;
  onNeedAuth: () => void;
  onPredict: (bucket: string, innings: number, over: number) => Promise<Prediction>;
  onToast: (message: string) => void;
  celebration: Celebration | null;
}

function describe(ball: BallEvent): string {
  if (ball.isWicket) return `${ball.bowler} to ${ball.batsman} — OUT! ${ball.wicketType ?? 'Wicket'}`;
  if (ball.extraType === 'WIDE') return `${ball.bowler} to ${ball.batsman} — wide, ${ball.runs} run(s)`;
  if (ball.extraType === 'NO_BALL') return `${ball.bowler} to ${ball.batsman} — no-ball, ${ball.runs} run(s)`;
  if (ball.extraType === 'BYE') return `${ball.bowler} to ${ball.batsman} — ${ball.runs} bye(s)`;
  if (ball.extraType === 'LEG_BYE') return `${ball.bowler} to ${ball.batsman} — ${ball.runs} leg bye(s)`;
  return `${ball.bowler} to ${ball.batsman} — ${ball.runs} run${ball.runs === 1 ? '' : 's'}`;
}

export function LiveTab({ scorecard, balls, predictions, predictionLock, isLoggedIn, onNeedAuth, onPredict, onToast, celebration }: Props) {
  const feed = [...balls].slice(-60).reverse();

  return (
    <div className="space-y-4">
      <WormChart innings={scorecard?.innings ?? []} />

      <QuickPredict
        scorecard={scorecard}
        predictions={predictions}
        predictionLock={predictionLock}
        isLoggedIn={isLoggedIn}
        onNeedAuth={onNeedAuth}
        onPredict={onPredict}
        onToast={onToast}
      />

      <section className="glass" aria-labelledby="feed-title">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-turf/15 text-turf">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <h2 id="feed-title" className="text-sm font-bold">Ball by ball</h2>
              <p className="text-xs text-muted">AI commentary streams in after each delivery</p>
            </div>
          </div>
          <span className="chip bg-white/[0.05] text-muted tnum">{feed.length} balls</span>
        </div>

        {feed.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <Activity className="mx-auto h-7 w-7 text-muted" />
            <p className="mt-2 text-sm font-medium">Waiting for the first ball</p>
            <p className="text-xs text-muted">The live feed starts as soon as play begins.</p>
          </div>
        ) : (
          <ol className="max-h-[560px] divide-y divide-white/[0.04] overflow-y-auto scrollbar-thin" aria-live="polite" aria-relevant="additions">
            {feed.map((ball) => {
              const isLatest = celebration?.ball.seq === ball.seq;
              return (
                <motion.li
                  key={ball.seq}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`flex gap-3 px-4 py-3 ${isLatest ? 'bg-white/[0.03]' : ''}`}
                >
                  <div className="flex w-10 shrink-0 flex-col items-center gap-1">
                    <span className={`pill-ball ${ballTone(ball)}`}>{ballLabel(ball)}</span>
                    <span className="text-[10px] text-muted tnum">{ball.over}.{ball.ballInOver}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <p className={`text-sm font-medium ${ball.isWicket ? 'text-crimson' : ball.runs >= 4 ? 'text-gold' : 'text-ink'}`}>
                        {describe(ball)}
                      </p>
                      <span className="text-[10px] text-muted tnum">{clock(ball.timestamp)}</span>
                    </div>
                    {ball.commentary ? (
                      <p className="mt-1 text-sm leading-snug text-muted">{ball.commentary}</p>
                    ) : (
                      <div className="mt-1.5 flex items-center gap-1.5" aria-label="AI commentary loading">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-turf/70" />
                        <span className="h-1.5 w-24 animate-pulse rounded bg-white/[0.07]" />
                        <span className="h-1.5 w-16 animate-pulse rounded bg-white/[0.05]" />
                      </div>
                    )}
                    <p className="mt-1 text-[10px] text-muted tnum">
                      {ball.scoreboard.runs}/{ball.scoreboard.wickets} · {ball.scoreboard.overs} ov
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
