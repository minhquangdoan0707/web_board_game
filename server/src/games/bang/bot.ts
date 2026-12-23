import {
  BANG_CARD_INFO,
  type BangAction,
  type BangCard,
  type BangCardName,
  type BangCharacterId,
  type BangRole,
} from '@boardgame/shared';
import {
  computeDistance,
  getBangActorId,
  weaponRange,
  type BangPlayerState,
  type BangState,
} from './engine.js';

function isBangLike(card: BangCard, player: BangPlayerState): boolean {
  return card.name === 'bang' || (player.character === 'calamity_janet' && card.name === 'missed');
}

function isMissedLike(card: BangCard, player: BangPlayerState): boolean {
  return card.name === 'missed' || (player.character === 'calamity_janet' && card.name === 'bang');
}

function hasInPlay(player: BangPlayerState, name: BangCardName): boolean {
  return player.inPlay.some((c) => c.name === name);
}

function aliveCount(state: BangState): number {
  return state.seatOrder.filter((id) => state.players[id].alive).length;
}

function cardKeepScore(card: BangCard, player: BangPlayerState, totalAlive: number): number {
  const hurt = player.life < player.maxLife;
  switch (card.name) {
    case 'beer':
      return totalAlive > 2 ? (hurt ? 100 : 82) : 5;
    case 'missed':
      return 85;
    case 'bang':
      return 78;
    case 'barrel':
      return hasInPlay(player, 'barrel') ? 12 : 76;
    case 'mustang':
      return hasInPlay(player, 'mustang') ? 12 : 72;
    case 'wells_fargo':
      return 90;
    case 'stagecoach':
      return 88;
    case 'gatling':
      return 75;
    case 'panic':
      return 70;
    case 'cat_balou':
      return 66;
    case 'indians':
      return 64;
    case 'duel':
      return 58;
    case 'scope':
      return hasInPlay(player, 'scope') ? 10 : 62;
    case 'jail':
      return 60;
    case 'saloon':
      return hurt ? 74 : 20;
    case 'general_store':
      return 48;
    case 'winchester':
      return 68;
    case 'rev_carabine':
      return 63;
    case 'remington':
      return 57;
    case 'schofield':
      return 50;
    case 'volcanic':
      return 45;
    case 'dynamite':
      return 4;
  }
}

function pickEnemies(state: BangState, botId: string): string[] {
  const bot = state.players[botId];
  const others = state.seatOrder
    .filter((id) => id !== botId && state.players[id].alive)
    .map((id) => state.players[id]);
  if (others.length === 0) return [];

  const sheriff = others.find((p) => p.role === 'sheriff');

  if (bot.role === 'outlaw') {
    const scored = others.map((p) => {
      const suspicion = state.attacksOnSheriff[p.info.id] ?? 0;
      let prio = 50;
      if (p.role === 'sheriff') prio = 100;
      else if (suspicion === 0) prio = 60;
      else prio = 15;
      return { id: p.info.id, prio, dist: computeDistance(state, botId, p.info.id) };
    });
    return scored.sort((a, b) => b.prio - a.prio || a.dist - b.dist).map((x) => x.id);
  }

  if (bot.role === 'sheriff' || bot.role === 'deputy') {
    const candidates = others.filter((p) => p.role !== 'sheriff');
    return candidates
      .map((p) => ({
        id: p.info.id,
        suspicion: state.attacksOnSheriff[p.info.id] ?? 0,
        dist: computeDistance(state, botId, p.info.id),
      }))
      .sort((a, b) => b.suspicion - a.suspicion || a.dist - b.dist)
      .map((x) => x.id);
  }

  // Renegade: fight non-sheriff suspects while > 2 alive, then finish Sheriff
  if (others.length > 1 && sheriff) {
    const candidates = others.filter((p) => p.role !== 'sheriff');
    return candidates
      .map((p) => ({
        id: p.info.id,
        suspicion: state.attacksOnSheriff[p.info.id] ?? 0,
        dist: computeDistance(state, botId, p.info.id),
      }))
      .sort((a, b) => b.suspicion - a.suspicion || a.dist - b.dist)
      .map((x) => x.id);
  }
  return others.map((p) => p.info.id);
}

function chooseTargetEquipment(target: BangPlayerState): BangCard | null {
  const priority: BangCardName[] = [
    'barrel',
    'mustang',
    'winchester',
    'rev_carabine',
    'remington',
    'schofield',
    'volcanic',
    'scope',
  ];
  for (const name of priority) {
    const found = target.inPlay.find((c) => c.name === name);
    if (found) return found;
  }
  return null;
}

function characterPickScore(charId: BangCharacterId, role: BangRole): number {
  if (role === 'sheriff' || role === 'deputy') {
    const prefs: Partial<Record<BangCharacterId, number>> = {
      jourdonnais: 100,
      bart_cassidy: 95,
      sid_ketchum: 90,
      paul_regret: 88,
      lucky_duke: 84,
      calamity_janet: 82,
      kit_carlson: 80,
      suzy_lafayette: 78,
      willy_the_kid: 75,
      pedro_ramirez: 72,
      black_jack: 70,
    };
    return prefs[charId] ?? 50;
  }
  const prefs: Partial<Record<BangCharacterId, number>> = {
    willy_the_kid: 100,
    slab_the_killer: 96,
    calamity_janet: 92,
    rose_doolan: 90,
    vulture_sam: 88,
    suzy_lafayette: 85,
    bart_cassidy: 82,
    jesse_jones: 80,
    kit_carlson: 78,
    jourdonnais: 76,
    black_jack: 74,
  };
  return prefs[charId] ?? 50;
}

export function chooseBangBotAction(state: BangState, botId: string): BangAction | null {
  if (state.phase === 'character_select') {
    const bot = state.players[botId];
    const choices = state.characterChoices?.[botId];
    if (!bot || !choices || state.chosenCharacters?.[botId]) return null;
    const [c1, c2] = choices;
    const best =
      characterPickScore(c2, bot.role) > characterPickScore(c1, bot.role) ? c2 : c1;
    return { type: 'choose_character', characterId: best };
  }

  if (state.phase !== 'playing') return null;
  if (getBangActorId(state) !== botId) return null;

  const bot = state.players[botId];
  if (!bot || !bot.alive) return null;
  const totalAlive = aliveCount(state);

  // Pending responses
  if (state.pending) {
    const p = state.pending;

    if (p.kind === 'kit_carlson') {
      const worst = [...p.cards].sort(
        (a, b) => cardKeepScore(a, bot, totalAlive) - cardKeepScore(b, bot, totalAlive),
      )[0];
      return { type: 'kit_return', cardId: worst.id };
    }

    if (p.kind === 'general_store') {
      const best = [...p.cards].sort(
        (a, b) => cardKeepScore(b, bot, totalAlive) - cardKeepScore(a, bot, totalAlive),
      )[0];
      return { type: 'pick_store', cardId: best.id };
    }

    if (p.kind === 'bang') {
      const needed = p.missedRequired - p.missedSoFar;
      // Prefer real missed cards before Calamity Janet spends bangs
      const candidates = [...bot.hand]
        .filter((c) => isMissedLike(c, bot))
        .sort((a, b) => (a.name === 'missed' ? 0 : 1) - (b.name === 'missed' ? 0 : 1));
      if (candidates.length >= needed) {
        return { type: 'respond', cardIds: candidates.slice(0, needed).map((c) => c.id) };
      }
      return { type: 'take_hit' };
    }

    if (p.kind === 'indians' || p.kind === 'duel') {
      const candidates = [...bot.hand]
        .filter((c) => isBangLike(c, bot))
        .sort((a, b) => (a.name === 'bang' ? 0 : 1) - (b.name === 'bang' ? 0 : 1));
      if (candidates.length >= 1) {
        return { type: 'respond', cardIds: [candidates[0].id] };
      }
      return { type: 'take_hit' };
    }
  }

  const enemies = pickEnemies(state, botId);

  // Draw stage
  if (state.turnStage === 'draw') {
    if (bot.character === 'jesse_jones') {
      const stealFrom = enemies.find((id) => state.players[id].hand.length > 0);
      if (stealFrom) {
        return { type: 'draw', source: { kind: 'player', playerId: stealFrom } };
      }
    }
    if (bot.character === 'pedro_ramirez' && state.discard.length > 0) {
      const top = state.discard[state.discard.length - 1];
      if (top.name === 'bang' || top.name === 'missed' || top.name === 'beer') {
        return { type: 'draw', source: { kind: 'discard' } };
      }
    }
    return { type: 'draw', source: { kind: 'deck' } };
  }

  // Play stage
  // 1. Sid Ketchum heal if low HP and plenty of cards
  if (bot.character === 'sid_ketchum' && bot.life <= 2 && bot.life < bot.maxLife && bot.hand.length >= 4) {
    const worst = [...bot.hand]
      .sort((a, b) => cardKeepScore(a, bot, totalAlive) - cardKeepScore(b, bot, totalAlive))
      .slice(0, 2);
    return { type: 'sid_heal', cardIds: worst.map((c) => c.id) };
  }

  // 2. Drink Beer if hurt and > 2 alive
  if (bot.life < bot.maxLife && totalAlive > 2) {
    const beer = bot.hand.find((c) => c.name === 'beer');
    if (beer) return { type: 'play', cardId: beer.id };
  }

  // 3. Equip defensive / scope cards
  for (const eq of ['barrel', 'mustang', 'scope'] as const) {
    if (!hasInPlay(bot, eq)) {
      const card = bot.hand.find((c) => c.name === eq);
      if (card) return { type: 'play', cardId: card.id };
    }
  }

  // 4. Equip better weapon
  const currentRange = weaponRange(state, botId);
  const betterWeapon = bot.hand
    .filter((c) => {
      const info = BANG_CARD_INFO[c.name];
      return info.kind === 'weapon' && (info.range ?? 1) > currentRange;
    })
    .sort((a, b) => (BANG_CARD_INFO[b.name].range ?? 1) - (BANG_CARD_INFO[a.name].range ?? 1))[0];
  if (betterWeapon) {
    return { type: 'play', cardId: betterWeapon.id };
  }

  // 5. Card draw actions
  const wells = bot.hand.find((c) => c.name === 'wells_fargo');
  if (wells) return { type: 'play', cardId: wells.id };
  const stage = bot.hand.find((c) => c.name === 'stagecoach');
  if (stage) return { type: 'play', cardId: stage.id };

  // 6. General store
  const store = bot.hand.find((c) => c.name === 'general_store');
  if (store) return { type: 'play', cardId: store.id };

  // 7. Panic! on enemy within distance 1
  const panic = bot.hand.find((c) => c.name === 'panic');
  if (panic) {
    const targetId = enemies.find((id) => {
      const t = state.players[id];
      return computeDistance(state, botId, id) <= 1 && (t.hand.length > 0 || t.inPlay.length > 0);
    });
    if (targetId) {
      const t = state.players[targetId];
      const eq = chooseTargetEquipment(t);
      if (eq) {
        return {
          type: 'play',
          cardId: panic.id,
          targetId,
          targetCard: { zone: 'inPlay', cardId: eq.id },
        };
      }
      if (t.hand.length > 0) {
        return { type: 'play', cardId: panic.id, targetId, targetCard: { zone: 'hand' } };
      }
      if (t.inPlay.length > 0) {
        return {
          type: 'play',
          cardId: panic.id,
          targetId,
          targetCard: { zone: 'inPlay', cardId: t.inPlay[0].id },
        };
      }
    }
  }

  // 8. Cat Balou on enemy
  const cat = bot.hand.find((c) => c.name === 'cat_balou');
  if (cat) {
    const targetId = enemies.find((id) => {
      const t = state.players[id];
      return t.hand.length > 0 || t.inPlay.length > 0;
    });
    if (targetId) {
      const t = state.players[targetId];
      const eq = chooseTargetEquipment(t);
      if (eq) {
        return {
          type: 'play',
          cardId: cat.id,
          targetId,
          targetCard: { zone: 'inPlay', cardId: eq.id },
        };
      }
      if (t.hand.length > 0) {
        return { type: 'play', cardId: cat.id, targetId, targetCard: { zone: 'hand' } };
      }
      if (t.inPlay.length > 0) {
        return {
          type: 'play',
          cardId: cat.id,
          targetId,
          targetCard: { zone: 'inPlay', cardId: t.inPlay[0].id },
        };
      }
    }
  }

  // 9. Jail non-sheriff enemy
  const jail = bot.hand.find((c) => c.name === 'jail');
  if (jail) {
    const targetId = enemies.find(
      (id) => state.players[id].role !== 'sheriff' && !hasInPlay(state.players[id], 'jail'),
    );
    if (targetId) {
      return { type: 'play', cardId: jail.id, targetId };
    }
  }

  // 10. Dynamite if not sheriff
  if (bot.role !== 'sheriff' && !hasInPlay(bot, 'dynamite')) {
    const dyn = bot.hand.find((c) => c.name === 'dynamite');
    if (dyn) return { type: 'play', cardId: dyn.id };
  }

  // 11. Play BANG! on enemy in range
  const unlimited = bot.character === 'willy_the_kid' || hasInPlay(bot, 'volcanic');
  if (unlimited || state.bangsPlayedThisTurn < 1) {
    const bangCard = [...bot.hand]
      .filter((c) => isBangLike(c, bot))
      .sort((a, b) => (a.name === 'bang' ? 0 : 1) - (b.name === 'bang' ? 0 : 1))[0];
    if (bangCard) {
      const range = weaponRange(state, botId);
      const targetId = enemies.find((id) => computeDistance(state, botId, id) <= range);
      if (targetId) {
        return { type: 'play', cardId: bangCard.id, targetId };
      }
    }
  }

  // 12. Duel if holding >= 2 bangs
  const bangCount = bot.hand.filter((c) => isBangLike(c, bot)).length;
  const duel = bot.hand.find((c) => c.name === 'duel');
  if (duel && bangCount >= 2 && enemies.length > 0) {
    return { type: 'play', cardId: duel.id, targetId: enemies[0] };
  }

  // 13. Gatling / Indians (avoid if Deputy so we don't hurt Sheriff needlessly)
  if (bot.role !== 'deputy') {
    const gatling = bot.hand.find((c) => c.name === 'gatling');
    if (gatling) return { type: 'play', cardId: gatling.id };
    const indians = bot.hand.find((c) => c.name === 'indians');
    if (indians) return { type: 'play', cardId: indians.id };
  }

  // 14. End turn, discarding lowest priority cards down to life
  const needed = Math.max(0, bot.hand.length - bot.life);
  const discardIds = [...bot.hand]
    .sort((a, b) => cardKeepScore(a, bot, totalAlive) - cardKeepScore(b, bot, totalAlive))
    .slice(0, needed)
    .map((c) => c.id);

  return { type: 'end_turn', discardIds };
}
