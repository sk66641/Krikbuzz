'use client';

import { CheckCircle2, Clock3, Target, Trophy } from 'lucide-react';
import { pointsTone } from '@/lib/format';
import type { LeaderboardRow, Prediction, ScorecardResponse } from '@/lib/types';
import { QuickPredict } from './QuickPredict';
import { LeaderboardCard } from './LeaderboardCard';

interface Props {
  scorecard: ScorecardResponse | null;
  predictions: Prediction[];
  leaderboard: LeaderboardRow[];
  predictionLock: { innings: number; over: number; lockAt: string } | null;
  isLoggedIn: boolean;
  currentUserId?: string;
  onNeedAuth: () => void;
  onPredict: (bucket: string, innings: number, over: number) => Promise<Prediction>;
  onToast: (message: string) => void;
}

export function PredictTab({
  scorecard,
  predictions,
  leaderboard,
  predictionLock,
  isLoggedIn,
  currentUserId,
  onNeedAuth,
  onPredict,
  onToast,
}: Props) {
  const match = scorecard?.match;

  function statusOf(p: Prediction): 'settled' | 'pending' {
    if (!match) return 'pending';
    if (match.innings > p.innings) return 'settled';
    if (match.innings === p.innings && match.overIndex > p.over) return 'settled';
    if (match.innings === p.innings && match.overIndex === p.over && (match.currentOver?.length ?? 0) > 0) return 'pending';
    return 'pending';
  }

  return (
    <div className="space-y-4">
      <QuickPredict
        scorecard={scorecard}
        predictions={predictions}
        predictionLock={predictionLock}
        isLoggedIn={isLoggedIn}
        onNeedAuth={onNeedAuth}
        onPredict={onPredict}
        onToast={onToast}
      />

      <section className="glass p-4" aria-labelledby="history-title">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-turf/15 text-turf">
            <Target className="h-4 w-4" />
          </span>
          <div>
            <h2 id="history-title" className="text-sm font-bold">Your predictions</h2>
            <p className="text-xs text-muted">+10 exact · +3 adjacent · 0 otherwise</p>
          </div>
        </div>

        {!isLoggedIn ? (
          <button type="button" onClick={onNeedAuth} className="btn-primary w-full py-2.5">
            Sign in to track your points
          </button>
        ) : predictions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
            <Target className="mx-auto h-6 w-6 text-muted" />
            <p className="mt-2 text-sm font-medium">No predictions yet</p>
            <p className="text-xs text-muted">Pick a bucket above before the next over begins.</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {predictions.map((p) => {
              const status = statusOf(p);
              return (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-[11px] font-bold tnum">
                    O{p.over + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold tnum">
                      {p.bucket} runs <span className="font-normal text-muted">· innings {p.innings}</span>
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-muted">
                      {status === 'settled' ? <CheckCircle2 className="h-3 w-3 text-turf" /> : <Clock3 className="h-3 w-3" />}
                      {status === 'settled' ? 'Scored' : 'Awaiting result'}
                    </p>
                  </div>
                  <span className={`w-10 text-right text-sm font-black tnum ${status === 'settled' ? pointsTone(p.points) : 'text-muted'}`}>
                    {status === 'settled' ? (p.points > 0 ? `+${p.points}` : '0') : '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <LeaderboardCard rows={leaderboard} currentUserId={currentUserId} />

      <section className="glass p-4 text-xs leading-relaxed text-muted">
        <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-ink">
          <Trophy className="h-4 w-4 text-gold" /> Scoring rules
        </p>
        <p>Predict the runs scored in the next over. An exact bucket earns 10 points. A neighbouring bucket earns 3. Anything else earns 0.</p>
        <p className="mt-1.5">One prediction per over. Your pick locks the moment the first ball of that over is bowled.</p>
      </section>
    </div>
  );
}
