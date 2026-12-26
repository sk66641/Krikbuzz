'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CornerDownLeft, Radio, Search, Sparkles, Trophy, UserRound, X } from 'lucide-react';
import type { MatchCard } from '@/lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  matches: MatchCard[];
}

interface Result {
  key: string;
  label: string;
  hint: string;
  href: string;
  icon: typeof Radio;
}

const QUICK: Result[] = [
  { key: 'home', label: 'Match centre home', hint: 'All live matches', href: '/', icon: Radio },
  { key: 'predict', label: 'Predict the next over', hint: 'Demo match · predictions', href: '/match/demo?tab=predict', icon: Trophy },
  { key: 'ask', label: 'Ask the match', hint: 'AI answers from live facts', href: '/match/demo?tab=ask', icon: Sparkles },
  { key: 'profile', label: 'My profile', hint: 'Account and stats', href: '/profile', icon: UserRound },
];

export function CommandPalette({ open, onClose, matches }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      const id = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    const matchResults = matches
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.teams.some((t) => t.name.toLowerCase().includes(q)))
      .map((m) => ({
        key: m.id,
        label: `${m.teams[0]?.name ?? 'Team'} vs ${m.teams[1]?.name ?? 'Team'}`,
        hint: `${m.source === 'simulator' ? 'Simulator' : m.format} · ${m.status}`,
        href: `/match/${m.id}`,
        icon: Radio,
      }));
    const quick = QUICK.filter((item) => !q || item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q));
    return [...matchResults, ...quick].slice(0, 12);
  }, [matches, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((v) => Math.min(v + 1, Math.max(0, results.length - 1)));
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((v) => Math.max(0, v - 1));
      }
      if (event.key === 'Enter' && results[active]) {
        event.preventDefault();
        router.push(results[active].href);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, active, onClose, router]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
      <button type="button" aria-label="Close search" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div role="dialog" aria-modal="true" aria-labelledby="palette-title" className="glass relative w-full max-w-xl overflow-hidden p-0">
        <h2 id="palette-title" className="sr-only">Search matches</h2>
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Search matches, teams, pages…"
            className="h-8 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            aria-label="Search matches, teams and pages"
          />
          <button type="button" onClick={onClose} className="rounded-md border border-white/10 p-1 text-muted hover:text-ink" aria-label="Close">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <ul className="max-h-[52vh] overflow-y-auto scrollbar-thin p-2" role="listbox" aria-label="Search results">
          {results.length === 0 && <li className="px-3 py-6 text-center text-xs text-muted">No match found.</li>}
          {results.map((result, index) => {
            const Icon = result.icon;
            return (
              <li key={result.key} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => {
                    router.push(result.href);
                    onClose();
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition ${
                    index === active ? 'bg-turf/10' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <span className={`flex h-7 w-7 items-center justify-center rounded-md ${index === active ? 'bg-turf/20 text-turf' : 'bg-white/[0.05] text-muted'}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold">{result.label}</span>
                    <span className="block truncate text-[10px] text-muted">{result.hint}</span>
                  </span>
                  {index === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[10px] text-muted">
          <span>↑ ↓ to move · Enter to open</span>
          <span className="tnum">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
