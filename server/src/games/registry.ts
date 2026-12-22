import type { GameEngine, GameId, GameMeta } from '@boardgame/shared';
import { samLocEngine } from './sam-loc/index.js';

const GAME_REGISTRY = new Map<GameId, GameEngine<any, any, any>>([
  ['sam-loc', samLocEngine],
]);

export function getGameEngine(gameId: GameId): GameEngine | undefined {
  return GAME_REGISTRY.get(gameId);
}

export function listGameMetas(): GameMeta[] {
  return Array.from(GAME_REGISTRY.values()).map((engine) => engine.meta);
}
