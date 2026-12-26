import { DeliveryInput, ExtraType } from './engine';

/**
 * Realistic T20 delivery generator. Weights roughly mirror a hard-hitting power
 * game: mostly singles and dots, a steady boundary rate, ~4.5% wicket chance.
 */
const WICKET_TYPES = ['bowled', 'caught', 'lbw', 'stumped', 'run out'];

interface Weighted {
  weight: number;
  make: () => DeliveryInput;
}

const TABLE: Weighted[] = [
  { weight: 25, make: () => ({ runs: 0, extraType: null, wicketType: null }) },
  { weight: 31, make: () => ({ runs: 1, extraType: null, wicketType: null }) },
  { weight: 9, make: () => ({ runs: 2, extraType: null, wicketType: null }) },
  { weight: 2, make: () => ({ runs: 3, extraType: null, wicketType: null }) },
  { weight: 12, make: () => ({ runs: 4, extraType: null, wicketType: null }) },
  { weight: 6, make: () => ({ runs: 6, extraType: null, wicketType: null }) },
  { weight: 3, make: () => ({ runs: 1, extraType: 'WIDE', wicketType: null }) },
  { weight: 1, make: () => ({ runs: 2, extraType: 'WIDE', wicketType: null }) },
  { weight: 2, make: () => ({ runs: 2, extraType: 'NO_BALL', wicketType: null }) },
  { weight: 1, make: () => ({ runs: 1, extraType: 'BYE', wicketType: null }) },
  { weight: 1, make: () => ({ runs: 1, extraType: 'LEG_BYE', wicketType: null }) },
  {
    weight: 4.5,
    make: () => ({
      runs: 0,
      extraType: null,
      wicketType: WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)],
    }),
  },
];

const TOTAL_WEIGHT = TABLE.reduce((sum, row) => sum + row.weight, 0);

export function randomDelivery(rng: () => number = Math.random): DeliveryInput {
  let roll = rng() * TOTAL_WEIGHT;
  for (const row of TABLE) {
    roll -= row.weight;
    if (roll <= 0) return row.make();
  }
  return { runs: 1, extraType: null, wicketType: null };
}

export const ALL_EXTRA_TYPES: ExtraType[] = ['WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', null];
