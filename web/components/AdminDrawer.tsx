'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gauge, Pause, Play, RotateCcw, Shield, SkipForward, X, Zap } from 'lucide-react';
import { ApiError } from '@/lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  paused: boolean;
  speedMs: number;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
  onToast: (message: string) => void;
}

const BALL_BUTTONS: { label: string; hint: string; payload: Record<string, unknown>; tone: string }[] = [
  { label: '4 runs', hint: 'Boundary', payload: { action: 'ball', runs: 4, extraType: null }, tone: 'border-gold/40 bg-gold/10 text-gold hover:bg-gold/20' },
  { label: '6 runs', hint: 'Maximum', payload: { action: 'ball', runs: 6, extraType: null }, tone: 'border-gold/40 bg-gold/10 text-gold hover:bg-gold/20' },
  { label: 'Wicket', hint: 'Crimson alert', payload: { action: 'ball', runs: 0, isWicket: true, wicketType: 'bowled' }, tone: 'border-crimson/40 bg-crimson/10 text-crimson hover:bg-crimson/20' },
  { label: 'Wide', hint: 'Extra · no legal ball', payload: { action: 'ball', runs: 1, extraType: 'WIDE' }, tone: 'border-white/15 bg-white/[0.04] text-ink hover:bg-white/[0.08]' },
  { label: 'No-ball', hint: 'Extra · no legal ball', payload: { action: 'ball', runs: 2, extraType: 'NO_BALL' }, tone: 'border-white/15 bg-white/[0.04] text-ink hover:bg-white/[0.08]' },
];

const SPEEDS = [
  { label: '1s', value: 1000 },
  { label: '3s', value: 3000 },
  { label: '5s', value: 5000 },
];

export function AdminDrawer({ open, onClose, paused, speedMs, onAction, onToast }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, payload: Record<string, unknown>, toast: string) {
    setBusy(key);
    setError(null);
    try {
      await onAction(payload);
      onToast(toast);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Command failed. Check your connection.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            aria-label="Close admin panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-title"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0C1322] p-5 pb-8 shadow-card scrollbar-thin"
          >
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-crimson/15 text-crimson">
                <Shield className="h-4 w-4" />
              </span>
              <div>
                <h2 id="admin-title" className="text-base font-bold">Admin simulation control</h2>
                <p className="text-xs text-muted">Inject balls, change pace, end the innings live.</p>
              </div>
              <button type="button" onClick={onClose} className="btn-ghost ml-auto h-9 w-9 rounded-lg p-0" aria-label="Close admin panel">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <Zap className="h-3.5 w-3.5" /> Inject a delivery
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BALL_BUTTONS.map((button) => (
                  <button
                    key={button.label}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void run(button.label, button.payload, `${button.label} sent live`)}
                    className={`rounded-xl border px-3 py-3 text-left transition active:scale-[0.97] disabled:opacity-50 ${button.tone}`}
                  >
                    <span className="block text-sm font-bold">{button.label}</span>
                    <span className="block text-[11px] opacity-75">{button.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <Gauge className="h-3.5 w-3.5" /> Simulator speed
              </p>
              <div className="grid grid-cols-3 gap-2">
                {SPEEDS.map((speed) => (
                  <button
                    key={speed.value}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void run(`speed-${speed.value}`, { action: 'speed', speedMs: speed.value }, `Simulator speed set to ${speed.label}`)}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold tnum transition active:scale-[0.97] disabled:opacity-50 ${
                      speedMs === speed.value ? 'border-turf/50 bg-turf/10 text-turf' : 'border-white/10 bg-white/[0.03] text-muted hover:text-ink'
                    }`}
                  >
                    {speed.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  void run(
                    'pause',
                    { action: paused ? 'resume' : 'pause' },
                    paused ? 'Simulator resumed' : 'Simulator paused',
                  )
                }
                className="btn-ghost py-2.5 text-sm"
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                {paused ? 'Resume' : 'Pause'} simulator
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void run('end', { action: 'end_innings' }, 'Innings ended — AI summary incoming')}
                className="btn-ghost py-2.5 text-sm"
              >
                <SkipForward className="h-4 w-4" /> End innings
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void run('reset', { action: 'reset' }, 'Match reset — sequence continues')}
                className="btn-ghost py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" /> Reset match
              </button>
            </div>

            {error && <p className="mt-3 text-xs text-crimson">{error}</p>}
            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Tip for the demo: trigger a Wicket and watch the ball land in under a second, the crimson alert fire, the push
              notification appear, and the AI commentary stream in right after.
            </p>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
