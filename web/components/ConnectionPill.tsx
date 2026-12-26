'use client';

import { Loader2, WifiOff } from 'lucide-react';
import type { ConnectionStatus } from '@/lib/types';

export function ConnectionPill({ status }: { status: ConnectionStatus }) {
  if (status === 'live') {
    return (
      <span className="chip border border-turf/30 bg-turf/10 text-turf" role="status" aria-label="Live connection">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-turf opacity-70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-turf" />
        </span>
        LIVE
      </span>
    );
  }
  if (status === 'offline') {
    return (
      <span className="chip border border-white/15 bg-white/[0.05] text-muted" role="status" aria-label="Offline, showing cached scorecard">
        <WifiOff className="h-3 w-3" />
        <span className="sm:hidden">OFFLINE</span>
        <span className="hidden sm:inline">OFFLINE — Cached Scorecard</span>
      </span>
    );
  }
  if (status === 'connecting') {
    return (
      <span className="chip border border-white/10 bg-white/[0.05] text-muted" role="status">
        <Loader2 className="h-3 w-3 animate-spin" /> CONNECTING
      </span>
    );
  }
  return (
    <span className="chip border border-gold/30 bg-gold/10 text-gold" role="status" aria-label="Reconnecting and catching up">
      <Loader2 className="h-3 w-3 animate-spin" />
      <span className="sm:hidden">Catching up...</span>
      <span className="hidden sm:inline">RECONNECTING — Catching up...</span>
    </span>
  );
}
