'use client';

import { RefreshCw, TriangleAlert } from 'lucide-react';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="glass max-w-md p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-crimson/15 text-crimson">
          <TriangleAlert className="h-6 w-6" />
        </span>
        <h1 className="mt-3 text-lg font-bold">The feed took a short rain break</h1>
        <p className="mt-1 text-sm text-muted">
          Something went wrong while rendering the match centre. Your cached scorecard is safe.
        </p>
        <button type="button" onClick={reset} className="btn-primary mt-4">
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      </div>
    </main>
  );
}
