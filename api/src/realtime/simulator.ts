import { DeliveryInput } from '../cricket/engine';
import { randomDelivery } from '../cricket/sim';
import { Store } from '../store/types';
import { config } from '../config';

type Ingest = (matchId: string, input: DeliveryInput) => Promise<unknown>;

/**
 * Always-live demo simulator. One ball every 3 seconds (speed adjustable via
 * the admin drawer). Every tick takes the Redis distributed lock inside
 * ingestDelivery, so only one API node generates the ball.
 */
export class DemoSimulator {
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(
    private store: Store,
    private ingest: Ingest,
    private matchId = config.demoMatchId,
  ) {}

  start(): void {
    this.stopped = false;
    void this.loop();
  }

  private async loop(): Promise<void> {
    if (this.stopped) return;
    const started = Date.now();
    try {
      const match = await this.store.getMatch(this.matchId);
      if (match?.simState && !match.simState.paused) {
        await this.ingest(this.matchId, randomDelivery());
      }
    } catch (error) {
      console.error('[simulator] tick failed', error);
    }
    const match = await this.store.getMatch(this.matchId).catch(() => null);
    const speed = Math.max(600, match?.simState?.speedMs ?? config.simIntervalMs);
    const delay = Math.max(200, speed - (Date.now() - started));
    this.timer = setTimeout(() => void this.loop(), delay);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
