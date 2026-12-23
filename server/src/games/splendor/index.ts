import type { GameEngine, SplendorAction, SplendorPlayerView } from '@boardgame/shared';
import {
  applySplendorAction,
  createSplendorState,
  getSplendorPlayerView,
  type SplendorState,
} from './engine.js';

export const splendorEngine: GameEngine<SplendorState, SplendorPlayerView, SplendorAction> = {
  meta: {
    id: 'splendor',
    name: 'Splendor',
    description:
      'Board game đá quý Phục Hưng (2–4 người). Đủ 90 thẻ gốc, 10 Quý tộc, giới hạn 10 đá & Bot AI tự chơi.',
    minPlayers: 2,
    maxPlayers: 4,
    supportsBetting: false,
    coverImage: '/images/splendor-cover.webp',
  },
  createInitialState(players) {
    return createSplendorState(players);
  },
  applyAction(state, playerId, action) {
    return applySplendorAction(state, playerId, action);
  },
  getPlayerView(state, playerId) {
    return getSplendorPlayerView(state, playerId);
  },
};
