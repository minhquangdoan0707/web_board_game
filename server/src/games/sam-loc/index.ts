import type { GameEngine, SamLocAction, SamLocPlayerView } from '@boardgame/shared';
import {
  applySamLocAction,
  createSamLocState,
  getSamLocPlayerView,
  type SamLocState,
} from './engine.js';

export const samLocEngine: GameEngine<SamLocState, SamLocPlayerView, SamLocAction> = {
  meta: {
    id: 'sam-loc',
    name: 'Sâm Lốc',
    description:
      'Bài truyền thống miền Bắc (2–4 người, 10 lá). Đầy đủ Ăn trắng, Báo Sâm, Đền Sâm, Báo 1 & Thối 2.',
    minPlayers: 2,
    maxPlayers: 4,
    supportsBetting: true,
    coverImage: '/images/sam-loc-cover.webp',
  },
  createInitialState(players, settings, previousWinnerId) {
    return createSamLocState(players, settings.betMultiplier, { previousWinnerId });
  },
  applyAction(state, playerId, action, betMultiplier) {
    return applySamLocAction(state, playerId, action, betMultiplier);
  },
  getPlayerView(state, playerId) {
    return getSamLocPlayerView(state, playerId);
  },
};
