'use client';

import Link from 'next/link';
import { LogIn, LogOut, Shield, Trophy, UserRound } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';

export default function ProfilePage() {
  const auth = useAuth();

  if (auth.ready && !auth.user) {
    return (
      <div className="mx-auto w-full max-w-md px-4 pt-10">
        <div className="glass px-4 py-10 text-center">
          <UserRound className="mx-auto h-8 w-8 text-muted" />
          <h1 className="mt-2 text-lg font-black tracking-tight">Guest viewer</h1>
          <p className="mt-1 text-xs text-muted">Sign in to save predictions and show your rank.</p>
          <Link href="/login" className="btn-primary mt-4 px-4 py-2 text-sm">
            <LogIn className="h-4 w-4" /> Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (!auth.user) return <div className="mx-auto h-40 max-w-md px-4 pt-10"><div className="glass h-40 skeleton" /></div>;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-6">
      <h1 className="font-display text-2xl font-black tracking-tight">My profile</h1>
      <div className="glass mt-3 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-turf/15 text-xl font-black text-turf">
            {auth.user.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{auth.user.name}</p>
            <p className="truncate text-xs text-muted">{auth.user.email}</p>
            <span className={`chip mt-1 border ${auth.user.role === 'admin' ? 'border-crimson/30 bg-crimson/10 text-crimson' : 'border-turf/30 bg-turf/10 text-turf'}`}>
              {auth.user.role === 'admin' ? <Shield className="h-3 w-3" /> : <UserRound className="h-3 w-3" />}
              {auth.user.role === 'admin' ? 'Admin' : 'Fan'}
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Link href="/match/demo?tab=predict" className="glass-soft flex items-center gap-2 p-3 text-xs font-semibold transition hover:bg-white/[0.05]">
            <Trophy className="h-4 w-4 text-gold" /> My predictions & leaderboard
          </Link>
          <Link href="/match/demo?tab=chat" className="glass-soft flex items-center gap-2 p-3 text-xs font-semibold transition hover:bg-white/[0.05]">
            <UserRound className="h-4 w-4 text-turf" /> Fan zone chat
          </Link>
          {auth.user.role === 'admin' && (
            <Link href="/match/demo?admin=1" className="glass-soft flex items-center gap-2 p-3 text-xs font-semibold text-crimson transition hover:bg-crimson/10">
              <Shield className="h-4 w-4" /> Open admin panel
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => auth.logout()}
          className="btn-ghost mt-5 w-full py-2 text-xs"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </div>
  );
}
