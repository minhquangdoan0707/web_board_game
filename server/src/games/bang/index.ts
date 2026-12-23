import type { BangAction, BangPlayerView, GameEngine } from '@boardgame/shared';
import {
  applyBangAction,
  createBangState,
  getBangPlayerView,
  type BangState,
} from './engine.js';

export const bangEngine: GameEngine<BangState, BangPlayerView, BangAction> = {
  meta: {
    id: 'bang',
    name: 'BANG!',
    description:
      'Đấu súng miền Viễn Tây (4–7 người). Vai trò bí mật, 16 nhân vật, đủ 80 lá gốc & Bot AI tự chơi.',
    minPlayers: 4,
    maxPlayers: 7,
    supportsBetting: false,
    coverImage: '/images/bang-cover.webp',
  },
  createInitialState(players) {
    return createBangState(players);
  },
  applyAction(state, playerId, action) {
    return applyBangAction(state, playerId, action);
  },
  getPlayerView(state, playerId) {
    return getBangPlayerView(state, playerId);
  },
};
