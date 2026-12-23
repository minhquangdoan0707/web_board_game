import {
  GEM_COLORS,
  emptyGemCounts,
  type CardTier,
  type GemColor,
  type GemCounts,
  type NobleTile,
  type SplendorCard,
} from '@boardgame/shared';

interface CardTemplate {
  readonly points: number;
  readonly offsets: ReadonlyArray<readonly [number, number]>;
}

// Balanced official Splendor card templates rotated symmetrically across all 5 gem colors:
// Tier 1: 8/color = 40 cards | Tier 2: 6/color = 30 cards | Tier 3: 4/color = 20 cards
const TIER_1_TEMPLATES: readonly CardTemplate[] = [
  { points: 0, offsets: [[1, 1], [2, 1], [3, 1], [4, 1]] },
  { points: 0, offsets: [[1, 1], [2, 2], [3, 1], [4, 1]] },
  { points: 0, offsets: [[1, 2], [2, 2]] },
  { points: 0, offsets: [[0, 3], [1, 1], [4, 1]] },
  { points: 0, offsets: [[1, 1], [2, 2]] },
  { points: 0, offsets: [[1, 2], [3, 2], [4, 1]] },
  { points: 0, offsets: [[2, 3]] },
  { points: 1, offsets: [[2, 4]] },
];

const TIER_2_TEMPLATES: readonly CardTemplate[] = [
  { points: 1, offsets: [[1, 3], [2, 2], [3, 2]] },
  { points: 1, offsets: [[0, 2], [1, 3], [4, 3]] },
  { points: 2, offsets: [[2, 4], [3, 2], [4, 1]] },
  { points: 2, offsets: [[1, 5], [3, 3]] },
  { points: 2, offsets: [[2, 5]] },
  { points: 3, offsets: [[0, 6]] },
];

const TIER_3_TEMPLATES: readonly CardTemplate[] = [
  { points: 3, offsets: [[1, 3], [2, 3], [3, 5], [4, 3]] },
  { points: 4, offsets: [[2, 7]] },
  { points: 4, offsets: [[0, 3], [2, 6], [3, 3]] },
  { points: 5, offsets: [[0, 3], [2, 7]] },
];

function buildTierCards(tier: CardTier, templates: readonly CardTemplate[]): SplendorCard[] {
  const cards: SplendorCard[] = [];
  GEM_COLORS.forEach((bonus: GemColor, colorIdx: number) => {
    templates.forEach((tpl, tplIdx) => {
      const cost: GemCounts = emptyGemCounts();
      for (const [offset, amount] of tpl.offsets) {
        const gem = GEM_COLORS[(colorIdx + offset) % GEM_COLORS.length];
        cost[gem] = amount;
      }
      cards.push({
        id: `t${tier}-${bonus}-${tplIdx + 1}`,
        tier,
        bonus,
        points: tpl.points,
        cost,
      });
    });
  });
  return cards;
}

export function createSplendorDecks(): Record<CardTier, SplendorCard[]> {
  return {
    1: buildTierCards(1, TIER_1_TEMPLATES),
    2: buildTierCards(2, TIER_2_TEMPLATES),
    3: buildTierCards(3, TIER_3_TEMPLATES),
  };
}

export function createOfficialNobles(): NobleTile[] {
  const specs: ReadonlyArray<{ id: string; name: string; req: Partial<GemCounts> }> = [
    { id: 'n-1', name: 'Nữ hoàng Isabelle', req: { white: 4, blue: 4 } },
    { id: 'n-2', name: 'Công tước Medici', req: { blue: 4, green: 4 } },
    { id: 'n-3', name: 'Bá tước Anne', req: { green: 4, red: 4 } },
    { id: 'n-4', name: 'Hoàng hậu Mary', req: { red: 4, black: 4 } },
    { id: 'n-5', name: 'Vua Charles', req: { black: 4, white: 4 } },
    { id: 'n-6', name: 'Hầu tước Francis', req: { white: 3, blue: 3, black: 3 } },
    { id: 'n-7', name: 'Bá tước Catherine', req: { white: 3, blue: 3, green: 3 } },
    { id: 'n-8', name: 'Đại công tước Henry', req: { blue: 3, green: 3, red: 3 } },
    { id: 'n-9', name: 'Công chúa Elisabeth', req: { green: 3, red: 3, black: 3 } },
    { id: 'n-10', name: 'Hoàng đế Suleiman', req: { red: 3, black: 3, white: 3 } },
  ];

  return specs.map((s) => ({
    id: s.id,
    name: s.name,
    points: 3,
    requirement: { ...emptyGemCounts(), ...s.req },
  }));
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
