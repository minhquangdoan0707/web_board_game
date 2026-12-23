import type { BangCard, BangCardName, BangRole, BangSuit } from '@boardgame/shared';

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const ROLES_BY_COUNT: Record<number, readonly BangRole[]> = {
  4: ['sheriff', 'renegade', 'outlaw', 'outlaw'],
  5: ['sheriff', 'renegade', 'outlaw', 'outlaw', 'deputy'],
  6: ['sheriff', 'renegade', 'outlaw', 'outlaw', 'outlaw', 'deputy'],
  7: ['sheriff', 'renegade', 'outlaw', 'outlaw', 'outlaw', 'deputy', 'deputy'],
};

type CardSpec = readonly [BangCardName, BangSuit, number];

function range(
  name: BangCardName,
  suit: BangSuit,
  from: number,
  to: number,
): CardSpec[] {
  const out: CardSpec[] = [];
  for (let rank = from; rank <= to; rank += 1) {
    out.push([name, suit, rank]);
  }
  return out;
}

const OFFICIAL_DECK_SPECS: readonly CardSpec[] = [
  // BANG! ×25: A♠; 2–A♦ (13); Q♥ K♥ A♥; 2–9♣ (8)
  ['bang', 'spades', 14],
  ...range('bang', 'diamonds', 2, 14),
  ['bang', 'hearts', 12],
  ['bang', 'hearts', 13],
  ['bang', 'hearts', 14],
  ...range('bang', 'clubs', 2, 9),

  // Missed! ×12: 10–A♣ (5); 2–8♠ (7)
  ...range('missed', 'clubs', 10, 14),
  ...range('missed', 'spades', 2, 8),

  // Beer ×6: 6–J♥
  ...range('beer', 'hearts', 6, 11),

  // Saloon ×1: 5♥
  ['saloon', 'hearts', 5],

  // Stagecoach ×2: 9♠ ×2
  ['stagecoach', 'spades', 9],
  ['stagecoach', 'spades', 9],

  // Wells Fargo ×1: 3♥
  ['wells_fargo', 'hearts', 3],

  // Panic! ×4: J♥ Q♥ A♥ 8♦
  ['panic', 'hearts', 11],
  ['panic', 'hearts', 12],
  ['panic', 'hearts', 14],
  ['panic', 'diamonds', 8],

  // Cat Balou ×4: K♥ 9♦ 10♦ J♦
  ['cat_balou', 'hearts', 13],
  ['cat_balou', 'diamonds', 9],
  ['cat_balou', 'diamonds', 10],
  ['cat_balou', 'diamonds', 11],

  // Duel ×3: Q♦ J♠ 8♣
  ['duel', 'diamonds', 12],
  ['duel', 'spades', 11],
  ['duel', 'clubs', 8],

  // General Store ×2: 9♣ Q♠
  ['general_store', 'clubs', 9],
  ['general_store', 'spades', 12],

  // Indians! ×2: K♦ A♦
  ['indians', 'diamonds', 13],
  ['indians', 'diamonds', 14],

  // Gatling ×1: 10♥
  ['gatling', 'hearts', 10],

  // Barrel ×2: Q♠ K♠
  ['barrel', 'spades', 12],
  ['barrel', 'spades', 13],

  // Dynamite ×1: 2♥
  ['dynamite', 'hearts', 2],

  // Jail ×3: J♠ 10♠ 4♥
  ['jail', 'spades', 11],
  ['jail', 'spades', 10],
  ['jail', 'hearts', 4],

  // Mustang ×2: 8♥ 9♥
  ['mustang', 'hearts', 8],
  ['mustang', 'hearts', 9],

  // Scope ×1: A♠
  ['scope', 'spades', 14],

  // Volcanic ×2: 10♠ 10♣
  ['volcanic', 'spades', 10],
  ['volcanic', 'clubs', 10],

  // Schofield ×3: J♣ Q♣ K♠
  ['schofield', 'clubs', 11],
  ['schofield', 'clubs', 12],
  ['schofield', 'spades', 13],

  // Remington ×1: K♣
  ['remington', 'clubs', 13],

  // Rev. Carabine ×1: A♣
  ['rev_carabine', 'clubs', 14],

  // Winchester ×1: 8♠
  ['winchester', 'spades', 8],
];

export function createBangDeck(): BangCard[] {
  return OFFICIAL_DECK_SPECS.map(([name, suit, rank], idx) => ({
    id: `bang-${idx + 1}`,
    name,
    suit,
    rank,
  }));
}
