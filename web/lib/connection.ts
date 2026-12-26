import type { ConnectionStatus } from './types';

type Listener = (status: ConnectionStatus) => void;

let current: ConnectionStatus = 'connecting';
const listeners = new Set<Listener>();

/** useMatch reports the live WebSocket state here so the shell can show it. */
export function reportConnection(next: ConnectionStatus): void {
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener(next));
}

export function getConnection(): ConnectionStatus {
  return current;
}

export function subscribeConnection(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
