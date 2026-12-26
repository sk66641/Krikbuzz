'use client';

import { useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { THEMES, THEME_EVENT, applyTheme, currentTheme, isThemeId, type ThemeId } from '@/lib/theme';

export function ThemeSwitcher() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>('midnight');

  useEffect(() => {
    setTheme(currentTheme());
    const onChange = () => setTheme(currentTheme());
    window.addEventListener(THEME_EVENT, onChange);
    return () => window.removeEventListener(THEME_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('click', close);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const active = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 text-[11px] font-semibold text-ink/90 transition hover:bg-white/[0.08]"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${active.label}. Change theme`}
        title={`Theme: ${active.label}`}
      >
        <Palette className="h-3.5 w-3.5 text-turf" />
        <span className="hidden xl:inline">{active.label}</span>
        <span className="flex gap-0.5" aria-hidden="true">
          {active.swatch.map((color) => (
            <span key={color} className="h-2.5 w-2.5 rounded-full border border-white/20" style={{ background: color }} />
          ))}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Choose theme"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            onClick={(e) => e.stopPropagation()}
            className="glass absolute right-0 top-10 z-50 w-60 p-1.5"
          >
            {THEMES.map((item) => {
              const selected = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    if (isThemeId(item.id)) applyTheme(item.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                    selected ? 'bg-turf/10' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="flex shrink-0 gap-0.5" aria-hidden="true">
                    {item.swatch.map((color) => (
                      <span key={color} className="h-4 w-2 rounded-sm border border-white/15" style={{ background: color }} />
                    ))}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">{item.label}</span>
                    <span className="block truncate text-[10px] text-muted">{item.hint}</span>
                  </span>
                  {selected && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-turf" aria-hidden="true" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
