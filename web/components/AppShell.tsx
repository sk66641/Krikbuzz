'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellOff,
  Home,
  LogIn,
  Menu,
  MessagesSquare,
  Radio,
  Search,
  Trophy,
  UserRound,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AUTH_EVENT, useAuth } from '@/lib/useAuth';
import { useConnection } from '@/lib/useConnection';
import { useLiveMatches } from '@/lib/useLiveMatches';
import { AuthModal } from './AuthModal';
import { CommandPalette } from './CommandPalette';
import { DataSourcePill } from './DataSourcePill';
import { MatchTicker } from './MatchTicker';
import { Sidebar } from './Sidebar';
import { SiteFooter } from './SiteFooter';
import { ThemeSwitcher } from './ThemeSwitcher';

const SIDEBAR_KEY = 'kb:sidebar-collapsed';
const NOTIFY_KEY = 'kb:notify:wickets';

function NotificationBell() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const read = () =>
      setEnabled(localStorage.getItem(NOTIFY_KEY) === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted');
    read();
    window.addEventListener(AUTH_EVENT, read);
    return () => window.removeEventListener(AUTH_EVENT, read);
  }, []);

  async function toggle() {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return;
    }
    const next = !enabled;
    localStorage.setItem(NOTIFY_KEY, next ? '1' : '0');
    setEnabled(next);
    window.dispatchEvent(new Event('kb:notify-change'));
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={enabled}
      className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
        enabled ? 'border-gold/40 bg-gold/10 text-gold' : 'border-white/10 bg-white/[0.03] text-muted hover:text-ink'
      }`}
      title={enabled ? 'Wicket alerts on' : 'Alert me on wickets'}
      aria-label={enabled ? 'Turn off wicket alerts' : 'Turn on wicket alerts'}
    >
      {enabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
    </button>
  );
}

function ConnectionBadge({ idle = false }: { idle?: boolean }) {
  const status = useConnection();
  if (idle && status !== 'offline') {
    return (
      <span className="chip hidden border border-turf/30 bg-turf/10 text-turf lg:inline-flex" title="API reachable">
        <Wifi className="h-3 w-3" /> ONLINE
      </span>
    );
  }
  const map = {
    live: { label: 'LIVE', tone: 'border-turf/30 bg-turf/10 text-turf', icon: Wifi },
    connecting: { label: 'CONNECTING', tone: 'border-gold/30 bg-gold/10 text-gold', icon: Wifi },
    reconnecting: { label: 'RECONNECTING', tone: 'border-gold/30 bg-gold/10 text-gold', icon: Wifi },
    offline: { label: 'OFFLINE', tone: 'border-white/10 bg-white/[0.04] text-muted', icon: WifiOff },
  }[status];
  const Icon = map.icon;
  return (
    <span       className={`chip border ${map.tone} hidden lg:inline-flex`} title={`WebSocket: ${status}`}>
      <Icon className="h-3 w-3" />
      {map.label}
    </span>
  );
}

const MOBILE_NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/live', label: 'Live', icon: Radio },
  { href: '/match/demo?tab=predict', label: 'Predict', icon: Trophy },
  { href: '/match/demo?tab=chat', label: 'Chat', icon: MessagesSquare },
  { href: '/profile', label: 'Profile', icon: UserRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = useAuth();
  const { matches } = useLiveMatches();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    setCollapsed(localStorage.getItem(SIDEBAR_KEY) === '1');
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      localStorage.setItem(SIDEBAR_KEY, value ? '0' : '1');
      return !value;
    });
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  useEffect(() => setSearch(window.location.search), [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeMatchId = pathname.startsWith('/match/') ? decodeURIComponent(pathname.split('/')[2] ?? '') : undefined;
  const liveCount = matches.filter((match) => match.state === 'live').length;

  return (
    <div className="min-h-dvh">
      <Sidebar
        collapsed={collapsed}
        onToggle={toggleCollapsed}
        user={auth.user}
        liveCount={liveCount}
        onSignIn={() => setAuthOpen(true)}
        onLogout={() => {
          auth.logout();
          showToast('Signed out.');
        }}
      />

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.button
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative h-full w-64 border-r border-white/10 bg-obsidian"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-2 top-3 rounded-lg border border-white/10 p-1.5 text-muted"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
              <Sidebar
                collapsed={false}
                onToggle={() => setMobileOpen(false)}
                user={auth.user}
                liveCount={liveCount}
                onSignIn={() => {
                  setMobileOpen(false);
                  setAuthOpen(true);
                }}
                onLogout={() => {
                  auth.logout();
                  setMobileOpen(false);
                }}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className={`min-h-dvh transition-[padding] duration-200 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-obsidian/80 backdrop-blur-2xl">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-turf/25 to-transparent" aria-hidden="true" />
          <div className="flex h-14 items-center gap-2 px-3 sm:px-4">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-muted lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Link href="/" className="flex items-center gap-2 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-turf to-turf/60 text-sm font-black text-obsidian shadow-glow">K</span>
              <span className="hidden font-display text-sm font-black tracking-tight sm:block">
                KRIKBUZZ <span className="text-turf">LIVE</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-left text-xs text-muted transition hover:border-white/20 hover:bg-white/[0.05] sm:max-w-sm"
              aria-label="Search matches (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="truncate">Search matches, teams…</span>
              <kbd className="ml-auto hidden rounded border border-white/10 bg-white/[0.04] px-1 py-0.5 text-[10px] font-semibold sm:block">⌘K</kbd>
            </button>

            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <DataSourcePill />
              <ConnectionBadge idle={pathname !== '/match/demo'} />
              <NotificationBell />
              <ThemeSwitcher />
              {auth.user ? (
                <Link
                  href="/profile"
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-semibold transition ${
                auth.user
                  ? 'border-turf/25 bg-turf/[0.08] text-ink/90 hover:bg-turf/[0.14]'
                  : 'border-white/10 bg-white/[0.03] text-ink/90 hover:bg-white/[0.08]'
              }`}
                  title={`${auth.user.name} · ${auth.user.email}`}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-turf/20 text-[10px] font-black text-turf">
                    {auth.user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[90px] truncate sm:inline">{auth.user.name}</span>
                </Link>
              ) : (
                <Link href="/login" className="btn-primary h-8 rounded-lg px-2.5 py-0 text-xs sm:px-3">
                  <LogIn className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign in</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        <MatchTicker matches={matches} activeId={activeMatchId} />

        <div className="pb-20 lg:pb-8">
          {children}
          <SiteFooter />
        </div>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-obsidian/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        aria-label="Primary"
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const [hrefPath, hrefQuery] = item.href.split('?');
            const currentTab = new URLSearchParams(search).get('tab') ?? 'predict';
            const itemTab = new URLSearchParams(hrefQuery ?? '').get('tab') ?? 'predict';
            const active =
              hrefPath === '/'
                ? pathname === '/'
                : pathname.startsWith(hrefPath!) && (!hrefQuery || currentTab === itemTab);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                  active ? 'text-turf' : 'text-muted hover:text-ink'
                }`}
              >
                {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-turf" />}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} matches={matches} />
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onLogin={auth.login}
        onSignup={auth.signup}
        onToast={showToast}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-none fixed inset-x-0 bottom-24 z-[65] flex justify-center px-4 lg:bottom-8"
            role="status"
          >
            <div className="rounded-xl border border-turf/30 bg-surface px-4 py-2 text-sm font-medium shadow-card">{toast}</div>
          </motion.div>
        )}
      </AnimatePresence>
      <span className="sr-only" aria-live="polite">
        {liveCount > 0 ? `${liveCount} live matches` : ''}
      </span>
    </div>
  );
}
