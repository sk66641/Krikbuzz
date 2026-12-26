import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: token('obsidian'),
        surface: token('surface'),
        elevated: token('elevated'),
        turf: token('turf'),
        gold: token('gold'),
        crimson: token('crimson'),
        ink: token('ink'),
        muted: token('muted'),
      },
      boxShadow: {
        glow: '0 0 32px rgb(var(--turf) / 0.18)',
        card: '0 18px 50px rgba(0, 0, 0, 0.35)',
        premium: '0 34px 90px -28px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgb(var(--line) / 0.08)',
        gold: '0 0 44px rgb(var(--gold) / 0.24)',
        turfRing: '0 0 0 1px rgb(var(--turf) / 0.35), 0 18px 60px -20px rgb(var(--turf) / 0.35)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgb(var(--turf) / 0.35)' },
          '50%': { boxShadow: '0 0 0 8px rgb(var(--turf) / 0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        aurora: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)', opacity: '0.9' },
          '50%': { transform: 'translate3d(4%, -4%, 0) scale(1.12)', opacity: '1' },
        },
        floatY: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        sheen: {
          '0%': { transform: 'translateX(-130%)' },
          '100%': { transform: 'translateX(240%)' },
        },
        riseIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scorePop: {
          '0%': { opacity: '0.35', transform: 'translateY(-6px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        pulseGlow: 'pulseGlow 2s infinite',
        aurora: 'aurora 18s ease-in-out infinite',
        floatY: 'floatY 7s ease-in-out infinite',
        marquee: 'marquee 42s linear infinite',
        riseIn: 'riseIn 0.5s ease both',
        scorePop: 'scorePop 0.35s ease both',
      },
    },
  },
  plugins: [],
};

export default config;
