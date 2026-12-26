'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogIn, UserPlus, X } from 'lucide-react';
import { ApiError } from '@/lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<unknown>;
  onSignup: (email: string, password: string, name: string) => Promise<unknown>;
  onToast: (message: string) => void;
}

export function AuthModal({ open, onClose, onLogin, onSignup, onToast }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setError(null);
  }, [open, mode]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const user = (await onLogin(email, password)) as { name: string; role: string };
        onToast(`Welcome back, ${user.name}`);
      } else {
        const user = (await onSignup(email, password, name)) as { name: string };
        onToast(`Welcome to the stands, ${user.name}`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function fillAdmin() {
    setMode('login');
    setEmail('admin@krikbuzz.live');
    setPassword('Admin@123');
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <motion.button
            type="button"
            aria-label="Close sign in"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="glass relative w-full max-w-sm p-5"
          >
            <button type="button" onClick={onClose} className="btn-ghost absolute right-3 top-3 h-8 w-8 rounded-lg p-0" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <h2 id="auth-title" className="text-lg font-black tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Join the stands'}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {mode === 'login' ? 'Sign in to predict, chat and climb the leaderboard.' : 'Create a fan account to play along.'}
            </p>

            <div className="mt-4 flex rounded-xl border border-white/10 bg-white/[0.03] p-1" role="tablist" aria-label="Account mode">
              {(['login', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${mode === m ? 'bg-turf text-obsidian' : 'text-muted hover:text-ink'}`}
                >
                  {m === 'login' ? 'Log in' : 'Sign up'}
                </button>
              ))}
            </div>

            <form className="mt-4 space-y-3" onSubmit={(e) => void submit(e)}>
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Display name</label>
                  <input
                    id="auth-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    maxLength={60}
                    autoComplete="name"
                    placeholder="Super Fan"
                    className="h-11 w-full rounded-xl border border-white/10 bg-obsidian/60 px-3 text-sm outline-none focus:border-turf/50"
                  />
                </div>
              )}
              <div>
                <label htmlFor="auth-email" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-xl border border-white/10 bg-obsidian/60 px-3 text-sm outline-none focus:border-turf/50"
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="At least 6 characters"
                  className="h-11 w-full rounded-xl border border-white/10 bg-obsidian/60 px-3 text-sm outline-none focus:border-turf/50"
                />
              </div>
              {error && <p className="text-xs font-medium text-crimson" role="alert">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full py-3">
                {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create fan account'}
              </button>
            </form>

            <button type="button" onClick={fillAdmin} className="btn-ghost mt-3 w-full py-2 text-xs">
              Use judge demo admin: admin@krikbuzz.live
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
