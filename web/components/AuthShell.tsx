'use client';

import Link from 'next/link';
import { MessagesSquare, Radio, Sparkles, Trophy } from 'lucide-react';

const FEATURES = [
  { icon: Radio, title: 'Ball-by-ball broadcast', text: 'Every delivery lands in the match centre in about three seconds.' },
  { icon: Sparkles, title: 'AI commentary', text: 'Short, grounded calls on wickets, boundaries and extras.' },
  { icon: Trophy, title: 'Predict the next over', text: 'Call the runs, score points and climb the match leaderboard.' },
  { icon: MessagesSquare, title: 'Moderated fan zone', text: 'Chat with the crowd. Blocked messages never reach the room.' },
];

/** Split-screen account shell: brand showcase on the left, form on the right. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-6 sm:py-8 lg:grid-cols-[1.05fr_minmax(0,420px)] lg:items-center lg:gap-8 lg:py-12">
      {/* Brand showcase */}
      <section className="relative hidden overflow-hidden rounded-[28px] border border-white/[0.08] bg-obsidian/60 p-7 lg:block">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-24 -top-32 h-80 w-80 animate-aurora rounded-full bg-turf/25 blur-[90px]" />
          <div className="absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-gold/12 blur-[90px]" />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{ backgroundImage: 'linear-gradient(rgb(255 255 255 / 0.7) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.7) 1px, transparent 1px)', backgroundSize: '44px 44px' }}
          />
        </div>

        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-turf to-turf/55 text-base font-black text-obsidian shadow-glow">
              K
            </span>
            <span className="font-display text-base font-black tracking-tight">
              KRIKBUZZ <span className="text-turf">LIVE</span>
            </span>
          </Link>

          <span className="chip mt-8 inline-flex border border-crimson/30 bg-crimson/10 text-crimson">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson" /> Demo match live now
          </span>
          <h2 className="mt-3 font-display text-4xl font-black leading-[0.95] tracking-[-0.02em]">
            The match centre that talks back.
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Live scores, AI commentary, predictions and the fan zone in one broadcast panel.
          </p>

          <ul className="mt-6 space-y-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-turf/25 bg-turf/10 text-turf">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <span className="block text-xs font-bold">{feature.title}</span>
                    <span className="block text-[11px] leading-snug text-muted">{feature.text}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Form */}
      <section className="mx-auto w-full min-w-0 max-w-md lg:max-w-none">
        <div className="glass glass-edge p-5 sm:p-6">
          <Link href="/" className="mb-4 inline-flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-turf to-turf/55 text-sm font-black text-obsidian">K</span>
            <span className="font-display text-sm font-black tracking-tight">
              KRIKBUZZ <span className="text-turf">LIVE</span>
            </span>
          </Link>
          <p className="kicker text-turf">Krikbuzz account</p>
          <h1 className="mt-1 font-display text-2xl font-black tracking-tight">{title}</h1>
          <p className="mt-1 text-xs leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
        <div className="mt-4 text-center text-xs text-muted">{footer}</div>
      </section>
    </div>
  );
}
