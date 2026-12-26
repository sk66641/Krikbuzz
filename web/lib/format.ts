import type { BallEvent } from './types';

export function clock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ballLabel(ball: BallEvent): string {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'WIDE') return 'WD';
  if (ball.extraType === 'NO_BALL') return 'NB';
  if (ball.extraType === 'BYE') return 'B';
  if (ball.extraType === 'LEG_BYE') return 'LB';
  return String(ball.runs);
}

export function ballTone(ball: BallEvent): string {
  if (ball.isWicket) return 'bg-crimson/15 text-crimson border border-crimson/40';
  if (ball.runs >= 6) return 'bg-gold/15 text-gold border border-gold/40';
  if (ball.runs >= 4) return 'bg-gold/10 text-gold border border-gold/30';
  if (ball.isLegal) return 'bg-white/[0.06] text-ink border border-white/10';
  return 'bg-crimson/10 text-crimson/90 border border-crimson/25';
}

export function overLabel(index: number): string {
  return `Over ${index + 1}`;
}

export function scoreText(runs: number, wickets: number): string {
  return `${runs}/${wickets}`;
}

export const BUCKET_LABELS: Record<'0-5' | '6-10' | '11+', string> = {
  '0-5': 'Tight over',
  '6-10': 'Steady flow',
  '11+': 'Run fest',
};

export function rankTone(rank: number): string {
  if (rank === 1) return 'bg-gold/20 text-gold border border-gold/40';
  if (rank === 2) return 'bg-white/10 text-ink border border-white/20';
  if (rank === 3) return 'bg-[#cd7f32]/20 text-[#e8a15a] border border-[#cd7f32]/40';
  return 'bg-white/[0.04] text-muted border border-white/10';
}

export function pointsTone(points: number): string {
  if (points === 10) return 'text-turf';
  if (points === 3) return 'text-gold';
  return 'text-muted';
}
