'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { AuthShell } from '@/components/AuthShell';
import { GoogleSignIn } from '@/components/GoogleSignIn';

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = useCallback(() => {
    setError(null);
    router.push('/');
  }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await auth.login(email.trim(), password);
      finish();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to predict overs, chat with fans and climb the leaderboard."
      footer={
        <>
          New here?{' '}
          <Link href="/signup" className="font-semibold text-turf hover:underline">
            Create a fan account
          </Link>
        </>
      }
    >
      <div>
          <GoogleSignIn
            onCredential={(credential) => {
              setBusy(true);
              auth
                .googleLogin(credential)
                .then(() => finish())
                .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Google sign-in failed'))
                .finally(() => setBusy(false));
            }}
            onError={setError}
          />
        </div>

        <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-muted">
          <span className="h-px flex-1 bg-white/10" /> or use email <span className="h-px flex-1 bg-white/10" />
        </div>

        <form className="space-y-3" onSubmit={(e) => void submit(e)}>
          <div>
            <label htmlFor="login-email" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Email</label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Password</label>
            <div className="relative">
              <input
                id="login-password"
                type={show ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="field pr-10"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {error && <p className="rounded-lg border border-crimson/25 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson" role="alert">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            <LogIn className="h-4 w-4" /> {busy ? 'Please wait…' : 'Log in'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setEmail('admin@krikbuzz.live');
            setPassword('Admin@123');
          }}
          className="btn-ghost mt-3 w-full py-2 text-xs"
        >
          Use demo admin: admin@krikbuzz.live
        </button>
    </AuthShell>
  );
}
