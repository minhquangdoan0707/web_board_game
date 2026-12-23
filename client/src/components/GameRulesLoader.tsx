import { lazy, Suspense } from 'react';
import type { GameId } from '@boardgame/shared';

const LazySamLocRules = lazy(() =>
  import('../games/sam-loc/RulesModal').then((m) => ({ default: m.RulesModal })),
);
const LazySplendorRules = lazy(() =>
  import('../games/splendor/SplendorRulesModal').then((m) => ({ default: m.SplendorRulesModal })),
);
const LazyBangRules = lazy(() =>
  import('../games/bang/BangRulesModal').then((m) => ({ default: m.BangRulesModal })),
);

interface GameRulesLoaderProps {
  gameId: GameId | null;
  betMultiplier?: number;
  playerCount?: number;
  onClose: () => void;
}

export function GameRulesLoader({
  gameId,
  betMultiplier = 1,
  playerCount = 4,
  onClose,
}: GameRulesLoaderProps) {
  if (!gameId) return null;

  return (
    <Suspense fallback={null}>
      {gameId === 'splendor' ? (
        <LazySplendorRules onClose={onClose} />
      ) : gameId === 'bang' ? (
        <LazyBangRules onClose={onClose} />
      ) : (
        <LazySamLocRules
          betMultiplier={betMultiplier}
          playerCount={Math.max(2, playerCount)}
          onClose={onClose}
        />
      )}
    </Suspense>
  );
}
