import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameId, RoomPublicState } from '@boardgame/shared';

export interface GameModuleProps {
  room: RoomPublicState;
  currentPlayerId: string;
  gameView: unknown;
  error: string | null;
  onAction: (action: unknown) => void;
  onStartNextRound: () => void;
  onReturnLobby: () => void;
}

export const GAME_COMPONENTS: Record<GameId, LazyExoticComponent<ComponentType<GameModuleProps>>> = {
  'sam-loc': lazy(() => import('./sam-loc/index')),
  splendor: lazy(() => import('./splendor/index')),
  bang: lazy(() => import('./bang/index')),
};
