import { EventEmitter } from 'events';
import { redis } from '../redis';

export const BUS_CHANNEL = 'krikbuzz:events';

export interface RealtimeEvent {
  type: string;
  matchId: string;
  seq?: number;
  [key: string]: unknown;
}

const emitter = new EventEmitter();
emitter.setMaxListeners(50);

export async function initBus(): Promise<void> {
  await redis.init();
  if (redis.available) {
    await redis.subscribe(BUS_CHANNEL, (message) => {
      try {
        emitter.emit('event', JSON.parse(message) as RealtimeEvent);
      } catch {
        /* ignore malformed bus payloads */
      }
    });
  }
}

/**
 * Publish a realtime event. With Redis every API node receives it through its
 * subscriber; without Redis the local emitter fans out to this node's sockets.
 */
export async function publishEvent(event: RealtimeEvent): Promise<void> {
  if (redis.available) {
    const ok = await redis.publish(BUS_CHANNEL, JSON.stringify(event));
    if (ok) return;
  }
  emitter.emit('event', event);
}

export function onEvent(handler: (event: RealtimeEvent) => void): void {
  emitter.on('event', handler);
}
