export type ThemeId = 'midnight' | 'cricbuzz-light' | 'broadcast-gold' | 'pitch-emerald';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  hint: string;
  /** Swatch colours for the switcher (bg, accent, gold). */
  swatch: [string, string, string];
}

export const THEMES: ThemeMeta[] = [
  { id: 'midnight', label: 'Midnight Stadium', hint: 'Default night look', swatch: ['#090A10', '#10E88A', '#F59E0B'] },
  { id: 'cricbuzz-light', label: 'Daylight Classic', hint: 'Cricbuzz-style light', swatch: ['#F8FAFC', '#009270', '#CA8A04'] },
  { id: 'broadcast-gold', label: 'Broadcast Neon', hint: 'IPL final night', swatch: ['#060B19', '#38BDF8', '#FBBF24'] },
  { id: 'pitch-emerald', label: 'Pitch Emerald', hint: 'Turf dark', swatch: ['#06130E', '#34D399', '#FACC15'] },
];

export const THEME_KEY = 'kb:theme';
export const THEME_EVENT = 'kb:theme-change';

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

export function currentTheme(): ThemeId {
  if (typeof document === 'undefined') return 'midnight';
  const attr = document.documentElement.dataset.theme;
  return isThemeId(attr) ? attr : 'midnight';
}

export function applyTheme(id: ThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {
    /* storage may be blocked */
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: id }));
}

/** Inline pre-paint script: sets data-theme before first paint (no flicker). */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t&&['midnight','cricbuzz-light','broadcast-gold','pitch-emerald'].indexOf(t)>-1){document.documentElement.dataset.theme=t;}}catch(e){}})();`;
