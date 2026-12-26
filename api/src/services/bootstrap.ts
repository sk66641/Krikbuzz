import bcrypt from 'bcryptjs';
import { config } from '../config';
import { createDemoMatchState } from '../cricket/engine';
import { Store } from '../store/types';

export const DEMO_MATCH_NAME = 'India vs Australia — Live T20';

/** Idempotent startup seed: admin account + always-present live demo match. */
export async function bootstrap(store: Store): Promise<void> {
  const passwordHash = await bcrypt.hash(config.adminPassword, 10);
  await store.upsertAdmin({ email: config.adminEmail, name: config.adminName, passwordHash });

  await store.ensureMatch({
    id: config.demoMatchId,
    name: DEMO_MATCH_NAME,
    simState: createDemoMatchState(config.demoMatchId),
  });

  const match = await store.getMatch(config.demoMatchId);
  if (match && !match.simState) {
    await store.saveMatchState(config.demoMatchId, createDemoMatchState(config.demoMatchId));
  }
}
