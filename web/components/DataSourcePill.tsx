'use client';

import { useEffect, useState } from 'react';
import { Bot, Zap } from 'lucide-react';
import { API_URL } from '@/lib/api';

interface Quota {
  used: number;
  limit: number;
  remaining: number;
  mode: 'live_api' | 'simulator_fallback';
  fallbackActive: boolean;
  reason: string | null;
  matches: number;
}

export function DataSourcePill() {
  const [quota, setQuota] = useState<Quota | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/api/quota`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as Quota;
        if (alive) setQuota(data);
      } catch {
        /* offline: keep the last value */
      }
    };
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  if (!quota) return null;

  const live = quota.mode === 'live_api';
  return (
    <span
      className={`chip hidden border md:inline-flex ${
        live ? 'border-turf/30 bg-turf/10 text-turf' : 'border-white/10 bg-white/[0.04] text-muted'
      }`}
      title={
        live
          ? `CricAPI live scores · ${quota.remaining} requests left today`
          : `Simulator mode · ${quota.reason ?? 'CricAPI quota fallback'}`
      }
      aria-label={live ? 'Data source: CricAPI live' : 'Data source: simulator fallback'}
    >
      {live ? <Zap className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
      <span className="tnum">
        {live ? `CricAPI ${quota.used}/${quota.limit}` : 'Simulator Mode'}
      </span>
    </span>
  );
}
