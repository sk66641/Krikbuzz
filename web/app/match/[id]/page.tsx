'use client';

import { useParams } from 'next/navigation';
import { LiveMatchBoard } from '@/components/LiveMatchBoard';
import { MatchCentre } from '@/components/MatchCentre';

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params?.id ?? 'demo'));

  if (id.startsWith('cricapi-')) return <LiveMatchBoard matchId={id} />;
  return <MatchCentre matchId={id === 'demo' ? 'demo' : id} />;
}
