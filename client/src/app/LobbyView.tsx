import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { AVATAR_PRESETS, type GameId, type GameMeta } from '@boardgame/shared';
import { GameRulesLoader } from '../components/GameRulesLoader';
import {
  BookOpenIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  HubLogoIcon,
  PlayIcon,
  QrWifiIcon,
  SearchIcon,
  UploadIcon,
  UsersIcon,
} from '../components/HubIcons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { compressAvatarFile, readSavedAvatar, saveAvatar } from '../utils/avatar';
import { copyTextToClipboard } from '../utils/clipboard';

const NICKNAME_STORAGE_KEY = 'web-board-game:nickname:v1';

function readSavedNickname(): string {
  try {
    return window.localStorage.getItem(NICKNAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveNickname(value: string): void {
  try {
    window.localStorage.setItem(NICKNAME_STORAGE_KEY, value);
  } catch {
    // Ignore storage quota errors in private mode
  }
}

type FilterId = 'all' | '2-4' | 'party' | 'betting';

const FILTER_OPTIONS: readonly { id: FilterId; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: '2-4', label: '2–4 người' },
  { id: 'party', label: '4–7 người' },
  { id: 'betting', label: 'Tính điểm' },
];

interface GameCatalogMeta {
  readonly genre: string;
  readonly duration: string;
  readonly badgeClass: string;
}

const GAME_META_EXTRA: Partial<Record<GameId, GameCatalogMeta>> = {
  'sam-loc': {
    genre: 'Bài lá miền Bắc',
    duration: '5–10 phút',
    badgeClass: 'border-rose-400/30 bg-rose-500/15 text-rose-200',
  },
  splendor: {
    genre: 'Chiến thuật đá quý',
    duration: '20–30 phút',
    badgeClass: 'border-sky-400/30 bg-sky-500/15 text-sky-200',
  },
  bang: {
    genre: 'Đấu trí vai trò ẩn',
    duration: '15–25 phút',
    badgeClass: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
  },
};

const DEFAULT_EXTRA: GameCatalogMeta = {
  genre: 'Board game',
  duration: '15–30 phút',
  badgeClass: 'border-slate-400/30 bg-slate-500/15 text-slate-200',
};

interface LobbyViewProps {
  games: readonly GameMeta[];
  lanUrl: string;
  initialNickname: string;
  initialRoomCode: string;
  connected: boolean;
  error: string | null;
  busy: boolean;
  onCreateRoom: (nickname: string, gameId: GameId, avatar: string) => void;
  onJoinRoom: (roomCode: string, nickname: string, avatar: string) => void;
}

export function LobbyView({
  games,
  lanUrl,
  initialNickname,
  initialRoomCode,
  connected,
  error,
  busy,
  onCreateRoom,
  onJoinRoom,
}: LobbyViewProps) {
  const [nickname, setNickname] = useState(() => initialNickname || readSavedNickname());
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string>(() => readSavedAvatar());
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [showInvite, setShowInvite] = useState(false);
  const [copiedLan, setCopiedLan] = useState(false);
  const [rulesGameId, setRulesGameId] = useState<GameId | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameInputRef = useRef<HTMLInputElement | null>(null);

  const handleNicknameChange = (value: string) => {
    setNickname(value);
    saveNickname(value);
    if (nicknameError && value.trim().length > 0) {
      setNicknameError(null);
    }
  };

  const chooseAvatar = (next: string) => {
    setAvatarError(null);
    setAvatar(next);
    saveAvatar(next);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    setUploading(true);
    try {
      const compressed = await compressAvatarFile(file);
      chooseAvatar(compressed);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const ensureNickname = (): string | null => {
    const trimmed = nickname.trim();
    if (!trimmed) {
      setNicknameError('Vui lòng nhập tên hiển thị trước khi vào bàn.');
      nicknameInputRef.current?.focus();
      return null;
    }
    setNicknameError(null);
    return trimmed;
  };

  const handleCreate = (gameId: GameId) => {
    const valid = ensureNickname();
    if (!valid) return;
    onCreateRoom(valid, gameId, avatar);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const valid = ensureNickname();
    if (!valid) return;
    onJoinRoom(roomCode, valid, avatar);
  };

  const handleCopyLan = async () => {
    const ok = await copyTextToClipboard(lanUrl);
    if (ok) {
      setCopiedLan(true);
      window.setTimeout(() => setCopiedLan(false), 1800);
    }
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((game) => {
      const matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === '2-4' && game.minPlayers <= 2 && game.maxPlayers <= 4) ||
        (activeFilter === 'party' && game.maxPlayers >= 5) ||
        (activeFilter === 'betting' && game.supportsBetting);

      if (!matchesFilter) return false;
      if (!q) return true;

      const extra = GAME_META_EXTRA[game.id];
      return (
        game.name.toLowerCase().includes(q) ||
        game.description.toLowerCase().includes(q) ||
        (extra?.genre.toLowerCase().includes(q) ?? false)
      );
    });
  }, [games, searchQuery, activeFilter]);

  const resetFilters = () => {
    setSearchQuery('');
    setActiveFilter('all');
  };

  const displayError = avatarError ?? error;

  return (
    <main className="hub-motion mx-auto min-h-dvh w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      {/* Top Header Bar */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="flex items-center gap-3.5">
          <HubLogoIcon className="h-10 w-10 shrink-0" />
          <div>
            <h1 className="text-xl font-bold tracking-[-0.02em] text-slate-100 sm:text-2xl">
              Board Game Hub
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
              Chơi cùng nhau qua Wi-Fi nội bộ · Không cần tài khoản
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="status"
            aria-live="polite"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/[0.08] bg-[#121824] px-3.5 text-xs font-medium text-slate-300"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'
              }`}
              aria-hidden="true"
            />
            {connected ? 'Sẵn sàng · LAN' : 'Đang kết nối...'}
          </div>

          <button
            type="button"
            onClick={() => setShowInvite((prev) => !prev)}
            aria-expanded={showInvite}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold transition active:scale-[0.98] ${
              showInvite
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border-white/[0.12] bg-[#182030] text-slate-100 hover:border-white/25 hover:bg-[#1f293d]'
            }`}
          >
            <QrWifiIcon className="h-4 w-4" />
            <span>Mời qua Wi-Fi</span>
          </button>
        </div>
      </header>

      {/* Collapsible LAN QR Invite Bar */}
      {showInvite && (
        <section
          aria-label="Chia sẻ kết nối Wi-Fi nội bộ"
          className="mb-6 flex flex-col items-start gap-4 rounded-2xl border border-white/[0.1] bg-[#121824] p-4 sm:flex-row sm:items-center sm:p-5"
        >
          <div className="shrink-0 rounded-xl bg-white p-2.5">
            <QRCodeSVG value={lanUrl} size={96} level="M" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Mở trên điện thoại cùng mạng Wi-Fi
                </h2>
                <p className="mt-0.5 text-sm text-slate-400">
                  Quét mã QR hoặc gửi đường dẫn dưới đây cho bạn bè truy cập ngay.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                aria-label="Đóng khung mời qua Wi-Fi"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] bg-[#182030] text-slate-400 transition hover:text-slate-100"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="min-h-[44px] flex-1 truncate rounded-xl border border-white/[0.08] bg-[#0b0f17] px-3.5 py-2.5 font-mono text-sm text-sky-300">
                {lanUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyLan()}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-950 transition hover:bg-white active:scale-[0.98]"
              >
                {copiedLan ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
                <span>{copiedLan ? 'Đã sao chép' : 'Sao chép link'}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Direct Room Invite Callout */}
      {initialRoomCode && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
        >
          <p>
            Bạn đang vào bàn{' '}
            <strong className="font-mono font-bold tracking-widest text-amber-300">
              #{initialRoomCode}
            </strong>{' '}
            — kiểm tra tên hiển thị rồi bấm <strong>Vào phòng</strong>.
          </p>
        </div>
      )}

      {/* Server / Avatar Error Alert */}
      {displayError && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-100"
        >
          {displayError}
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        {/* Left Column: Player Profile + Quick Join */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          {/* Player Profile Card */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121824] p-4 sm:p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-100">Hồ sơ người chơi</h2>

            <div className="flex items-start gap-3.5">
              <PlayerAvatar
                nickname={nickname || '?'}
                avatar={avatar}
                className="mt-5 h-14 w-14 shrink-0 ring-2 ring-amber-400/60"
                emojiClassName="text-3xl"
              />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="nickname"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Tên hiển thị
                </label>
                <input
                  ref={nicknameInputRef}
                  id="nickname"
                  type="text"
                  maxLength={16}
                  value={nickname}
                  onChange={(e) => handleNicknameChange(e.target.value)}
                  placeholder="Ví dụ: Minh, Linh..."
                  autoComplete="nickname"
                  aria-invalid={Boolean(nicknameError)}
                  aria-describedby={nicknameError ? 'nickname-error' : undefined}
                  className={`min-h-[44px] w-full rounded-xl border bg-[#0b0f17] px-3.5 text-base text-slate-100 placeholder-slate-500 transition outline-none ${
                    nicknameError
                      ? 'border-rose-400/70 focus:border-rose-400'
                      : 'border-white/[0.1] focus:border-amber-400/70'
                  }`}
                />
                {nicknameError && (
                  <p id="nickname-error" role="alert" className="mt-1.5 text-xs text-rose-300">
                    {nicknameError}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">Ảnh đại diện</span>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#182030] px-2.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#1f293d] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <UploadIcon className="h-3.5 w-3.5" />
                  <span>{uploading ? 'Đang xử lý...' : 'Tải ảnh'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_PRESETS.map((preset) => {
                  const value = `preset:${preset.id}`;
                  const active = avatar === value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => chooseAvatar(value)}
                      title={preset.label}
                      aria-label={`Chọn avatar ${preset.label}`}
                      aria-pressed={active}
                      className={`flex aspect-square cursor-pointer items-center justify-center rounded-full bg-gradient-to-b ${preset.bg} text-base transition active:scale-[0.92] ${
                        active
                          ? 'scale-105 ring-2 ring-amber-400 ring-offset-2 ring-offset-[#121824]'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <span className="leading-none">{preset.emoji}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Quick Join Card */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121824] p-4 sm:p-5">
            <h2 className="text-base font-semibold text-slate-100">Vào phòng có sẵn</h2>
            <p className="mt-1 text-xs text-slate-400">
              Nhập mã phòng 4–6 ký tự từ màn hình chủ phòng.
            </p>
            <form onSubmit={handleJoin} className="mt-3.5 flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="MÃ PHÒNG"
                aria-label="Mã phòng"
                autoCapitalize="characters"
                className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#0b0f17] px-3 text-center font-mono text-base font-semibold uppercase tracking-[0.18em] text-amber-300 tabular-nums placeholder-slate-500 transition outline-none focus:border-amber-400/70"
              />
              <button
                type="submit"
                disabled={!connected || busy || uploading}
                className="min-h-[46px] shrink-0 cursor-pointer rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Vào phòng
              </button>
            </form>
          </section>
        </aside>

        {/* Right Column: Game Catalog */}
        <section aria-label="Danh sách trò chơi" className="space-y-4">
          {/* Catalog Header & Filter Toolbar */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-100">
                Chọn trò chơi
              </h2>
              <span className="rounded-full border border-white/[0.08] bg-[#121824] px-2.5 py-0.5 text-xs font-medium text-slate-400 tabular-nums">
                {filteredGames.length} trò chơi
              </span>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-xs">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên trò chơi..."
                  aria-label="Tìm tên trò chơi"
                  className="min-h-[42px] w-full rounded-xl border border-white/[0.08] bg-[#121824] pl-9 pr-9 text-sm text-slate-100 placeholder-slate-500 transition outline-none focus:border-amber-400/60"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-slate-100"
                  >
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc trò chơi">
                {FILTER_OPTIONS.map((option) => {
                  const active = activeFilter === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveFilter(option.id)}
                      className={`min-h-[38px] cursor-pointer rounded-full border px-3.5 text-xs font-medium transition active:scale-[0.97] ${
                        active
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                          : 'border-white/[0.08] bg-[#121824] text-slate-400 hover:border-white/20 hover:text-slate-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Independent Game Cards Grid */}
          {filteredGames.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredGames.map((game) => {
                const extra = GAME_META_EXTRA[game.id] ?? DEFAULT_EXTRA;
                return (
                  <article
                    key={game.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121824] transition duration-200 hover:border-white/20"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#182030]">
                      {game.coverImage ? (
                        <img
                          src={game.coverImage}
                          alt={`Ảnh bìa trò chơi ${game.name}`}
                          fetchPriority="high"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-slate-400">
                          {game.name}
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#121824] via-[#121824]/25 to-transparent"
                      />

                      <div className="absolute right-3 top-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0b0f17]/80 px-2.5 py-1 text-xs font-medium text-slate-100 backdrop-blur-sm tabular-nums">
                          <UsersIcon className="h-3.5 w-3.5 text-slate-300" />
                          {game.minPlayers}–{game.maxPlayers} người
                        </span>
                      </div>

                      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm ${extra.badgeClass}`}
                        >
                          {extra.genre}
                        </span>
                        <span className="rounded-full border border-white/10 bg-[#0b0f17]/75 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 backdrop-blur-sm">
                          {extra.duration}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="text-lg font-bold tracking-[-0.01em] text-slate-100">
                        {game.name}
                      </h3>
                      <p className="mt-1.5 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-400">
                        {game.description}
                      </p>

                      <div className="mt-4 flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={!connected || busy || uploading}
                          onClick={() => handleCreate(game.id)}
                          className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <PlayIcon className="h-3.5 w-3.5" />
                          <span>{busy ? 'Đang tạo...' : 'Tạo phòng'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRulesGameId(game.id)}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#182030] px-3.5 text-sm font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#1f293d] active:scale-[0.98]"
                        >
                          <BookOpenIcon className="h-4 w-4 text-slate-300" />
                          <span>Luật</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div
              role="status"
              className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[#121824]/60 px-6 py-12 text-center"
            >
              <SearchIcon className="h-8 w-8 text-slate-500" />
              <h3 className="mt-3 text-base font-semibold text-slate-200">
                Không tìm thấy trò chơi phù hợp
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Thử đổi từ khóa hoặc chọn lại bộ lọc số người chơi.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 min-h-[42px] cursor-pointer rounded-xl border border-white/[0.12] bg-[#182030] px-4 text-sm font-medium text-slate-100 transition hover:bg-[#1f293d]"
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Lazy-loaded Rules Modal directly from homepage */}
      <GameRulesLoader gameId={rulesGameId} onClose={() => setRulesGameId(null)} />
    </main>
  );
}
