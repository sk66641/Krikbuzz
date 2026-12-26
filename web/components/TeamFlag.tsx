import type { ReactNode } from 'react';

/** Simplified but recognisable SVG flags. Falls back to a coloured code crest. */
const FLAGS: Record<string, ReactNode> = {
  IND: (
    <>
      <rect width="60" height="13.33" fill="#FF9933" />
      <rect y="13.33" width="60" height="13.34" fill="#FFFFFF" />
      <rect y="26.67" width="60" height="13.33" fill="#138808" />
      <circle cx="30" cy="20" r="4.4" fill="none" stroke="#000080" strokeWidth="1.3" />
      <circle cx="30" cy="20" r="1.1" fill="#000080" />
    </>
  ),
  AUS: (
    <>
      <rect width="60" height="40" fill="#00247D" />
      <path d="M0 0h24v4H4v14H0z" fill="#FFFFFF" fillOpacity="0.9" />
      <path d="M0 0l24 18M24 0L0 18" stroke="#FFFFFF" strokeWidth="1.2" />
      <circle cx="46" cy="10" r="1.8" fill="#FFFFFF" />
      <circle cx="52" cy="20" r="1.2" fill="#FFFFFF" />
      <circle cx="42" cy="24" r="1.2" fill="#FFFFFF" />
      <circle cx="48" cy="32" r="1.6" fill="#FFFFFF" />
      <circle cx="36" cy="32" r="1" fill="#FFFFFF" />
    </>
  ),
  ENG: (
    <>
      <rect width="60" height="40" fill="#FFFFFF" />
      <rect x="24" width="12" height="40" fill="#CE1124" />
      <rect y="14" width="60" height="12" fill="#CE1124" />
    </>
  ),
  SA: (
    <>
      <rect width="60" height="20" fill="#007A4D" />
      <rect y="20" width="60" height="20" fill="#DE3831" />
      <rect y="14" width="60" height="12" fill="#FFB612" />
      <path d="M0 0l26 20L0 40z" fill="#000000" />
      <path d="M0 4l20 16L0 36z" fill="#FFB612" />
      <path d="M0 8l13 12L0 32z" fill="#007A4D" />
    </>
  ),
  NZ: (
    <>
      <rect width="60" height="40" fill="#00247D" />
      <path d="M0 0h22v4H4v12H0z" fill="#FFFFFF" fillOpacity="0.85" />
      <path d="M0 0l22 16M22 0L0 16" stroke="#CC142B" strokeWidth="1.2" />
      <circle cx="44" cy="14" r="1.6" fill="#CC142B" />
      <circle cx="50" cy="24" r="1.3" fill="#CC142B" />
      <circle cx="40" cy="28" r="1.3" fill="#CC142B" />
      <circle cx="48" cy="34" r="1.1" fill="#CC142B" />
    </>
  ),
  PAK: (
    <>
      <rect width="60" height="40" fill="#01411C" />
      <rect width="12" height="40" fill="#FFFFFF" />
      <circle cx="36" cy="20" r="8" fill="#FFFFFF" />
      <circle cx="40" cy="17" r="8" fill="#01411C" />
      <circle cx="48" cy="10" r="1.4" fill="#FFFFFF" />
    </>
  ),
  SL: (
    <>
      <rect width="60" height="40" fill="#8D153A" />
      <rect width="10" height="20" fill="#007A33" />
      <rect y="20" width="10" height="20" fill="#FF7900" />
      <rect x="10" y="2" width="46" height="36" fill="none" stroke="#FFB612" strokeWidth="2.4" />
      <circle cx="33" cy="20" r="8" fill="#FFB612" />
      <circle cx="33" cy="20" r="5" fill="#8D153A" />
    </>
  ),
  WI: (
    <>
      <rect width="60" height="40" fill="#7B0041" />
      <path d="M0 8h60M0 32h60" stroke="#FCD116" strokeWidth="2" />
      <path d="M18 20l6-6 6 6-6 6z" fill="#00778B" />
      <circle cx="44" cy="20" r="5" fill="#FCD116" opacity="0.8" />
    </>
  ),
  BAN: (
    <>
      <rect width="60" height="40" fill="#006A4E" />
      <circle cx="26" cy="20" r="9" fill="#F42A41" />
    </>
  ),
  AFG: (
    <>
      <rect width="20" height="40" fill="#000000" />
      <rect x="20" width="20" height="40" fill="#D32011" />
      <rect x="40" width="20" height="40" fill="#007A36" />
      <circle cx="30" cy="20" r="4" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
    </>
  ),
  THA: (
    <>
      <rect width="60" height="40" fill="#A51931" />
      <rect y="6.67" width="60" height="26.66" fill="#F4F5F8" />
      <rect y="13.33" width="60" height="13.34" fill="#2D2A4A" />
    </>
  ),
  PHL: (
    <>
      <rect width="60" height="20" fill="#0038A8" />
      <rect y="20" width="60" height="20" fill="#CE1126" />
      <path d="M0 0l26 20L0 40z" fill="#FFFFFF" />
      <circle cx="9" cy="20" r="3" fill="#FCD116" />
    </>
  ),
  SGP: (
    <>
      <rect width="60" height="20" fill="#EF3340" />
      <rect y="20" width="60" height="20" fill="#FFFFFF" />
      <circle cx="18" cy="10" r="6" fill="#FFFFFF" />
      <circle cx="21" cy="8.5" r="6" fill="#EF3340" />
      <circle cx="26" cy="4.5" r="1" fill="#FFFFFF" />
      <circle cx="31" cy="7" r="1" fill="#FFFFFF" />
      <circle cx="31" cy="12" r="1" fill="#FFFFFF" />
      <circle cx="26" cy="14.5" r="1" fill="#FFFFFF" />
    </>
  ),
  UAE: (
    <>
      <rect width="60" height="13.33" fill="#00732F" />
      <rect y="13.33" width="60" height="13.34" fill="#FFFFFF" />
      <rect y="26.67" width="60" height="13.33" fill="#000000" />
      <rect width="16" height="40" fill="#FF0000" />
    </>
  ),
  IRE: (
    <>
      <rect width="20" height="40" fill="#169B62" />
      <rect x="20" width="20" height="40" fill="#FFFFFF" />
      <rect x="40" width="20" height="40" fill="#FF883E" />
    </>
  ),
  SCO: (
    <>
      <rect width="60" height="40" fill="#0065BD" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#FFFFFF" strokeWidth="5" />
    </>
  ),
  ZIM: (
    <>
      <rect width="60" height="13.33" fill="#319208" />
      <rect y="13.33" width="60" height="13.34" fill="#FFD200" />
      <rect y="26.67" width="60" height="13.33" fill="#D40000" />
      <path d="M0 0l24 20L0 40z" fill="#000000" />
      <path d="M0 0v40l14-20z" fill="#FFFFFF" />
      <circle cx="9" cy="20" r="2.4" fill="#D40000" />
    </>
  ),
  NEP: (
    <>
      <rect width="60" height="40" fill="#003893" />
      <path d="M8 2l26 18H8z" fill="#DC143C" />
      <path d="M8 20l30 18H8z" fill="#DC143C" />
      <circle cx="18" cy="12" r="2" fill="#FFFFFF" />
      <circle cx="20" cy="30" r="2.6" fill="#FFFFFF" />
    </>
  ),
  OMA: (
    <>
      <rect width="60" height="13.33" fill="#FFFFFF" />
      <rect y="13.33" width="60" height="13.34" fill="#DB161B" />
      <rect y="26.67" width="60" height="13.33" fill="#008000" />
      <rect width="15" height="40" fill="#DB161B" />
    </>
  ),
};

const FALLBACK_TONES = [
  ['#1D4ED8', '#3B82F6'],
  ['#B45309', '#F59E0B'],
  ['#047857', '#10B981'],
  ['#B91C1C', '#F87171'],
  ['#6D28D9', '#A78BFA'],
  ['#0E7490', '#22D3EE'],
];

function toneFor(code: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < code.length; i += 1) hash = (hash * 31 + code.charCodeAt(i)) % 997;
  return FALLBACK_TONES[hash % FALLBACK_TONES.length] as [string, string];
}

/**
 * Crisp SVG team flag. `size` is the width in pixels; the flag keeps a 3:2 shape.
 * Unknown teams get a coloured crest with the team code.
 */
export function TeamFlag({ code, name, size = 28, className = '' }: { code: string; name?: string; size?: number; className?: string }) {
  const key = (code || '').toUpperCase().slice(0, 4);
  const flag = FLAGS[key];
  const height = Math.round(size * 0.68);
  const label = name ?? code;

  if (!flag) {
    const [from, to] = toneFor(key || 'XX');
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[3px] font-black text-white ring-1 ring-white/20 ${className}`}
        style={{ width: size, height, fontSize: Math.max(8, Math.round(size * 0.32)), background: `linear-gradient(135deg, ${from}, ${to})` }}
        role="img"
        aria-label={label}
      >
        {key.slice(0, 3) || 'TBD'}
      </span>
    );
  }

  return (
    <svg
      viewBox="0 0 60 40"
      width={size}
      height={height}
      role="img"
      aria-label={`${label} flag`}
      className={`shrink-0 overflow-hidden rounded-[3px] ring-1 ring-white/20 ${className}`}
      style={{ background: '#0B1220' }}
    >
      {flag}
    </svg>
  );
}
