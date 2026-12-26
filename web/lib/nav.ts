export type TabId = 'live' | 'scorecard' | 'analytics' | 'predict' | 'chat' | 'ask';

export const TABS: { id: TabId; label: string }[] = [
  { id: 'live', label: 'Live feed' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'predict', label: 'Predictions' },
  { id: 'chat', label: 'Fan zone' },
  { id: 'ask', label: 'Ask AI' },
];
