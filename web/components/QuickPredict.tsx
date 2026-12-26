'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Sparkles, Timer } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { BUCKET_LABELS, pointsTone } from '@/lib/format';
import type { Bucket, Prediction, ScorecardResponse } from '@/lib/types';

const BUCKETS: { value: Bucket; label: string; hint: string }[] = [
  { value: '0-5', label: '0–5', hint: 'Tight over' },
  { value: '6-10', label: '6–10', hint: 'Steady flow' },
  { value: '11+', label: '11+', hint: 'Run fest' },
];

interface Props {
  scorecard: ScorecardResponse | null;
  predictions: Prediction[];
  predictionLock: { innings: number; over: number; lockAt: string } | null;
  isLoggedIn: boolean;
  onNeedAuth: () => void;
  onPredict: (bucket: string, innings: number, over: number) => Promise<Prediction>;
  onToast: (message: string) => void;
  compact?: boolean;
}

export function QuickPredict({ scorecard, predictions, predictionLock, isLoggedIn, onNeedAuth, onPredict, onToast, compact }: Props) {
  const match = scorecard?.match;
  const [now, setNow] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState<Bucket | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (!match) {
    return <div className="glass h-44 skeleton" />;
  }

  // Target the next over that hasn't started. A live countdown applies to the
  // over that is about to begin; once it expires (first ball bowled) we move on
  // to the following over so fans can always pre-predict.
  const lock = predictionLock && predictionLock.innings === match.innings ? predictionLock : null;
  const lockAt = lock?.lockAt ? new Date(lock.lockAt).getTime() : null;
  const secondsLeft = lockAt !== null ? Math.max(0, Math.ceil((lockAt - now) / 1000)) : null;
  const lockExpired = secondsLeft === 0;
  const overStarted = (match.currentOver?.length ?? 0) > 0;
  const targetInnings = match.innings;
  const targetOver = overStarted
    ? match.overIndex + 1
    : lock
      ? lockExpired
        ? lock.over + 1
        : lock.over
      : match.overIndex;
  const existing = predictions.find((p) => p.innings === targetInnings && p.over === targetOver);
  const showCountdown = secondsLeft !== null && !lockExpired && !overStarted;

  async function submit(bucket: Bucket) {
    if (!isLoggedIn) {
      onNeedAuth();
      return;
    }
    setError(null);
    setSubmitting(bucket);
    try {
      const prediction = await onPredict(bucket, targetInnings, targetOver);
      onToast(`Prediction locked: ${prediction.bucket} runs in over ${targetOver + 1}`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not save that prediction';
      setError(message);
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <section className="glass overflow-hidden" aria-labelledby="quick-predict-title">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/15 text-gold">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 id="quick-predict-title" className="text-sm font-bold">Next over predictor</h2>
            <p className="text-xs text-muted tnum">
              Innings {targetInnings} · Over {targetOver + 1} · How many runs?
            </p>
          </div>
        </div>
        {showCountdown && secondsLeft !== null ? (
          <span
            className="chip tnum border border-turf/30 bg-turf/10 text-turf"
            aria-live="polite"
          >
            <Timer className="h-3 w-3" />
            Locks in {secondsLeft}s
          </span>
        ) : (
          <span className="chip bg-white/[0.05] text-muted">
            <Lock className="h-3 w-3" /> Locks at first ball
          </span>
        )}
      </div>

      <div className="p-4">
        {existing ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-turf/25 bg-turf/[0.07] px-4 py-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-turf">Your prediction</p>
              <p className="text-lg font-bold tnum">
                Over {existing.over + 1} · {existing.bucket} runs
              </p>
            </div>
            <span className={`text-2xl font-black tnum ${pointsTone(existing.points)}`}>
              {existing.points > 0 ? `+${existing.points}` : '—'}
            </span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Predict runs in the next over">
              {BUCKETS.map((bucket) => (
                <motion.button
                  key={bucket.value}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={submitting !== null}
                  onClick={() => void submit(bucket.value)}
                  className="group flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-2 py-3 transition hover:border-turf/40 hover:bg-turf/[0.07] disabled:cursor-not-allowed disabled:opacity-45"
                  aria-label={`Predict ${bucket.label} runs, ${BUCKET_LABELS[bucket.value]}`}
                >
                  <span className="tnum text-xl font-black text-ink group-hover:text-turf">{bucket.label}</span>
                  <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">{bucket.hint}</span>
                </motion.button>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] text-muted">
              Exact bucket <b className="text-turf">+10 pts</b> · adjacent <b className="text-gold">+3 pts</b>
              {!compact && ' · one prediction per over'}
            </p>
            {!isLoggedIn && (
              <button type="button" onClick={onNeedAuth} className="btn-primary mt-3 w-full py-2 text-sm">
                Sign in to play
              </button>
            )}
          </>
        )}
        {error && <p className="mt-2 text-center text-xs text-crimson">{error}</p>}
      </div>
    </section>
  );
}
