'use client';

import { BarChart3, MessageCircle, Radio, Sparkles, Trophy } from 'lucide-react';
import type { TabId } from '@/lib/nav';

const ITEMS: { id: TabId; label: string; icon: typeof Radio }[] = [
  { id: 'live', label: 'Live', icon: Radio },
  { id: 'scorecard', label: 'Scorecard', icon: BarChart3 },
  { id: 'predict', label: 'Predict', icon: Trophy },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
];

export function BottomNav({ tab, onChange }: { tab: TabId; onChange: (tab: TabId) => void }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-obsidian/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      aria-label="Primary"
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                active ? 'text-turf' : 'text-muted hover:text-ink'
              }`}
            >
              {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-turf" />}
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
