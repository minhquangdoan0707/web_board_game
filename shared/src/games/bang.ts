export type BangSuit = 'hearts' | 'diamonds' | 'clubs' | 'spades';

export const BANG_SUIT_SYMBOL: Record<BangSuit, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

export function formatBangRank(rank: number): string {
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  if (rank === 14) return 'A';
  return String(rank);
}

export type BangCardName =
  | 'bang'
  | 'missed'
  | 'beer'
  | 'saloon'
  | 'stagecoach'
  | 'wells_fargo'
  | 'panic'
  | 'cat_balou'
  | 'duel'
  | 'general_store'
  | 'indians'
  | 'gatling'
  | 'barrel'
  | 'dynamite'
  | 'jail'
  | 'mustang'
  | 'scope'
  | 'volcanic'
  | 'schofield'
  | 'remington'
  | 'rev_carabine'
  | 'winchester';

export interface BangCard {
  readonly id: string;
  readonly name: BangCardName;
  readonly suit: BangSuit;
  readonly rank: number;
}

export interface BangCardInfo {
  readonly label: string;
  readonly color: 'brown' | 'blue';
  readonly kind: 'action' | 'equipment' | 'weapon';
  readonly range?: number;
  readonly icon: string;
  readonly description: string;
}

export const BANG_CARD_INFO: Record<BangCardName, BangCardInfo> = {
  bang: {
    label: 'BANG!',
    color: 'brown',
    kind: 'action',
    icon: '💥',
    description: 'Bắn 1 người chơi trong tầm súng. Đối thủ phải đánh MISSED! hoặc bị mất 1 máu.',
  },
  missed: {
    label: 'MISSED!',
    color: 'brown',
    kind: 'action',
    icon: '🛡️',
    description: 'Hủy bỏ 1 phát đạn BANG! hoặc GATLING đang nhắm vào bạn.',
  },
  beer: {
    label: 'BEER',
    color: 'brown',
    kind: 'action',
    icon: '🍺',
    description: 'Hồi lại 1 máu (không vượt quá tối đa). Không dùng được khi chỉ còn 2 người sống.',
  },
  saloon: {
    label: 'SALOON',
    color: 'brown',
    kind: 'action',
    icon: '🍻',
    description: 'Tất cả người chơi còn sống đều được hồi lại 1 máu (không vượt quá tối đa).',
  },
  stagecoach: {
    label: 'STAGECOACH',
    color: 'brown',
    kind: 'action',
    icon: '🐎',
    description: 'Rút thêm 2 lá bài từ chồng bài rút.',
  },
  wells_fargo: {
    label: 'WELLS FARGO',
    color: 'brown',
    kind: 'action',
    icon: '💰',
    description: 'Rút thêm 3 lá bài từ chồng bài rút.',
  },
  panic: {
    label: 'PANIC!',
    color: 'brown',
    kind: 'action',
    icon: '🤏',
    description: 'Rút 1 lá bài (trên tay hoặc trước mặt) của người chơi cách bạn khoảng cách tối đa 1.',
  },
  cat_balou: {
    label: 'CAT BALOU',
    color: 'brown',
    kind: 'action',
    icon: '🐈',
    description: 'Bắt 1 người chơi bất kỳ bỏ 1 lá bài (trên tay hoặc trước mặt).',
  },
  duel: {
    label: 'DUEL',
    color: 'brown',
    kind: 'action',
    icon: '⚔️',
    description: 'Thách đấu 1 người chơi bất kỳ. Hai bên luân phiên đánh BANG!, ai không đánh sẽ mất 1 máu.',
  },
  general_store: {
    label: 'GENERAL STORE',
    color: 'brown',
    kind: 'action',
    icon: '🏪',
    description: 'Lật số lá bài bằng số người còn sống. Bắt đầu từ bạn, lần lượt mỗi người lấy 1 lá.',
  },
  indians: {
    label: 'INDIANS!',
    color: 'brown',
    kind: 'action',
    icon: '🏹',
    description: 'Tất cả người chơi khác phải đánh 1 lá BANG!, nếu không sẽ bị mất 1 máu.',
  },
  gatling: {
    label: 'GATLING',
    color: 'brown',
    kind: 'action',
    icon: '🔥',
    description: 'Bắn tất cả người chơi khác (không tính giới hạn BANG!). Cần MISSED! để né.',
  },
  barrel: {
    label: 'BARREL',
    color: 'blue',
    kind: 'equipment',
    icon: '🛢️',
    description: 'Khi bị bắn, bạn được "Bốc!": nếu là lá chất Cơ (♥) coi như đã đánh MISSED!.',
  },
  dynamite: {
    label: 'DYNAMITE',
    color: 'blue',
    kind: 'equipment',
    icon: '💣',
    description: 'Đặt trước mặt bạn. Đầu lượt "Bốc!": nếu là Bích (♠) từ 2–9 sẽ nổ và mất 3 máu, ngược lại chuyển sang người bên trái.',
  },
  jail: {
    label: 'JAIL',
    color: 'blue',
    kind: 'equipment',
    icon: '🔒',
    description: 'Đặt trước mặt bất cứ người chơi nào (trừ Sheriff). Đầu lượt "Bốc!": nếu là lá Cơ (♥) sẽ thoát, không thì mất lượt.',
  },
  mustang: {
    label: 'MUSTANG',
    color: 'blue',
    kind: 'equipment',
    icon: '🐴',
    description: 'Khoảng cách từ người chơi khác nhìn tới bạn được cộng thêm +1.',
  },
  scope: {
    label: 'SCOPE',
    color: 'blue',
    kind: 'equipment',
    icon: '🔭',
    description: 'Khoảng cách từ bạn nhìn tới tất cả người chơi khác được giảm -1 (tối thiểu 1).',
  },
  volcanic: {
    label: 'VOLCANIC',
    color: 'blue',
    kind: 'weapon',
    range: 1,
    icon: '🔫',
    description: 'Tầm bắn 1. Bạn được phép đánh bao nhiêu lá BANG! tùy thích trong lượt của mình.',
  },
  schofield: {
    label: 'SCHOFIELD',
    color: 'blue',
    kind: 'weapon',
    range: 2,
    icon: '🔫',
    description: 'Tầm bắn 2. Thay thế vũ khí hiện tại của bạn.',
  },
  remington: {
    label: 'REMINGTON',
    color: 'blue',
    kind: 'weapon',
    range: 3,
    icon: '🔫',
    description: 'Tầm bắn 3. Thay thế vũ khí hiện tại của bạn.',
  },
  rev_carabine: {
    label: 'REV. CARABINE',
    color: 'blue',
    kind: 'weapon',
    range: 4,
    icon: '🔫',
    description: 'Tầm bắn 4. Thay thế vũ khí hiện tại của bạn.',
  },
  winchester: {
    label: 'WINCHESTER',
    color: 'blue',
    kind: 'weapon',
    range: 5,
    icon: '🔫',
    description: 'Tầm bắn 5. Thay thế vũ khí hiện tại của bạn.',
  },
};

export type BangRole = 'sheriff' | 'deputy' | 'outlaw' | 'renegade';

export interface BangRoleInfo {
  readonly name: string;
  readonly description: string;
}

export const BANG_ROLE_INFO: Record<BangRole, BangRoleInfo> = {
  sheriff: {
    name: 'Sheriff',
    description: 'Loại bỏ toàn bộ Outlaw và Renegade. Công khai vai trò & nhận +1 máu tối đa.',
  },
  deputy: {
    name: 'Deputy',
    description: 'Bảo vệ Sheriff và cùng loại bỏ toàn bộ Outlaw & Renegade.',
  },
  outlaw: {
    name: 'Outlaw',
    description: 'Hạ gục Sheriff để giành chiến thắng. Ai hạ Outlaw được thưởng 3 lá bài.',
  },
  renegade: {
    name: 'Renegade',
    description: 'Trở thành người sống sót cuối cùng sau khi hạ gục Sheriff.',
  },
};

export const BANG_ROLE_LABEL_VI: Record<BangRole, string> = {
  sheriff: 'Sheriff',
  deputy: 'Deputy',
  outlaw: 'Outlaw',
  renegade: 'Renegade',
};

export type BangCharacterId =
  | 'bart_cassidy'
  | 'black_jack'
  | 'calamity_janet'
  | 'el_gringo'
  | 'jesse_jones'
  | 'jourdonnais'
  | 'kit_carlson'
  | 'lucky_duke'
  | 'paul_regret'
  | 'pedro_ramirez'
  | 'rose_doolan'
  | 'sid_ketchum'
  | 'slab_the_killer'
  | 'suzy_lafayette'
  | 'vulture_sam'
  | 'willy_the_kid';

export interface BangCharacterInfo {
  readonly name: string;
  readonly life: number;
  readonly ability: string;
}

export const BANG_CHARACTERS: Record<BangCharacterId, BangCharacterInfo> = {
  bart_cassidy: {
    name: 'Bart Cassidy',
    life: 4,
    ability: 'Mỗi khi mất 1 máu, rút 1 lá bài từ chồng bài rút.',
  },
  black_jack: {
    name: 'Black Jack',
    life: 4,
    ability: 'Khi rút bài, lật lá thứ 2: nếu là Cơ (♥) hoặc Rô (♦) thì rút thêm 1 lá.',
  },
  calamity_janet: {
    name: 'Calamity Janet',
    life: 4,
    ability: 'Có thể dùng lá BANG! như MISSED! và ngược lại.',
  },
  el_gringo: {
    name: 'El Gringo',
    life: 3,
    ability: 'Mỗi khi mất 1 máu do người chơi khác, rút ngẫu nhiên 1 lá bài trên tay họ.',
  },
  jesse_jones: {
    name: 'Jesse Jones',
    life: 4,
    ability: 'Lá đầu tiên khi rút bài có thể lấy ngẫu nhiên từ tay 1 người chơi khác.',
  },
  jourdonnais: {
    name: 'Jourdonnais',
    life: 4,
    ability: 'Luôn có hiệu ứng như đang trang bị lá BARREL trước mặt.',
  },
  kit_carlson: {
    name: 'Kit Carlson',
    life: 4,
    ability: 'Khi rút bài, xem 3 lá trên cùng, giữ 2 lá và trả 1 lá lên đỉnh chồng bài.',
  },
  lucky_duke: {
    name: 'Lucky Duke',
    life: 4,
    ability: 'Mỗi khi phải "Bốc!" kiểm tra, lật 2 lá và chọn kết quả có lợi.',
  },
  paul_regret: {
    name: 'Paul Regret',
    life: 3,
    ability: 'Khoảng cách từ người chơi khác tới bạn luôn +1 (như có MUSTANG).',
  },
  pedro_ramirez: {
    name: 'Pedro Ramirez',
    life: 4,
    ability: 'Lá đầu tiên khi rút bài có thể lấy lá trên cùng của chồng bài bỏ.',
  },
  rose_doolan: {
    name: 'Rose Doolan',
    life: 4,
    ability: 'Khoảng cách từ bạn tới mọi người chơi khác luôn -1 (như có SCOPE).',
  },
  sid_ketchum: {
    name: 'Sid Ketchum',
    life: 4,
    ability: 'Có thể bỏ 2 lá bài trên tay để hồi lại 1 máu bất cứ khi nào cần.',
  },
  slab_the_killer: {
    name: 'Slab the Killer',
    life: 4,
    ability: 'Khi bắn BANG!, đối thủ phải dùng 2 lá MISSED! mới né được.',
  },
  suzy_lafayette: {
    name: 'Suzy Lafayette',
    life: 4,
    ability: 'Ngay khi trên tay không còn lá bài nào, lập tức rút 1 lá.',
  },
  vulture_sam: {
    name: 'Vulture Sam',
    life: 4,
    ability: 'Mỗi khi có người bị loại, bạn lấy toàn bộ bài trên tay và trước mặt họ.',
  },
  willy_the_kid: {
    name: 'Willy the Kid',
    life: 4,
    ability: 'Được bắn bao nhiêu lá BANG! tùy thích trong lượt của mình.',
  },
};

export type BangTargetCard =
  | { readonly zone: 'hand' }
  | { readonly zone: 'inPlay'; readonly cardId: string };

export type BangDrawSource =
  | { readonly kind: 'deck' }
  | { readonly kind: 'player'; readonly playerId: string }
  | { readonly kind: 'discard' };

export type BangAction =
  | { readonly type: 'choose_character'; readonly characterId: BangCharacterId }
  | { readonly type: 'draw'; readonly source?: BangDrawSource }
  | {
      readonly type: 'play';
      readonly cardId: string;
      readonly targetId?: string;
      readonly targetCard?: BangTargetCard;
    }
  | { readonly type: 'respond'; readonly cardIds: readonly string[] }
  | { readonly type: 'take_hit' }
  | { readonly type: 'pick_store'; readonly cardId: string }
  | { readonly type: 'kit_return'; readonly cardId: string }
  | { readonly type: 'sid_heal'; readonly cardIds: readonly string[] }
  | { readonly type: 'end_turn'; readonly discardIds: readonly string[] }
  | { readonly type: 'timeout' };

export interface BangPendingView {
  readonly kind: 'bang' | 'indians' | 'duel' | 'general_store' | 'kit_carlson';
  readonly responderId: string;
  readonly attackerId?: string;
  readonly missedRequired?: number;
  readonly missedSoFar?: number;
  readonly storeCards?: readonly BangCard[];
  readonly kitCards?: readonly BangCard[];
  readonly deadline: number | null;
}

export interface BangCharacterSelectView {
  readonly myChoices: readonly [BangCharacterId, BangCharacterId] | null;
  readonly myChosen: BangCharacterId | null;
  readonly chosenPlayerIds: readonly string[];
  readonly deadline: number | null;
}

export interface BangPlayerPublic {
  readonly playerId: string;
  readonly nickname: string;
  readonly avatar?: string;
  readonly seatIndex: number;
  readonly connected: boolean;
  readonly isBot: boolean;
  readonly alive: boolean;
  readonly life: number;
  readonly maxLife: number;
  readonly character: BangCharacterId | null;
  readonly role: BangRole | null;
  readonly handCount: number;
  readonly inPlay: readonly BangCard[];
  readonly distanceFromMe: number | null;
  readonly inRangeOfMe: boolean;
}

export interface BangResult {
  readonly winnerTeam: 'law' | 'outlaws' | 'renegade';
  readonly winnerIds: readonly string[];
  readonly summary: string;
}

export interface BangPlayerView {
  readonly phase: 'character_select' | 'playing' | 'finished';
  readonly players: readonly BangPlayerPublic[];
  readonly myRole: BangRole | null;
  readonly myHand: readonly BangCard[];
  readonly myWeaponRange: number;
  readonly bangsPlayedThisTurn: number;
  readonly unlimitedBang: boolean;
  readonly currentTurnId: string | null;
  readonly turnStage: 'draw' | 'play';
  readonly characterSelect: BangCharacterSelectView | null;
  readonly pending: BangPendingView | null;
  readonly deckCount: number;
  readonly discardTop: BangCard | null;
  readonly log: readonly string[];
  readonly lastEvent: string | null;
  readonly result: BangResult | null;
}
