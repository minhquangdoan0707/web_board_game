import type { BangPlayerView } from '@boardgame/shared';
import type { GameModuleProps } from '../registry';
import { BangTable } from './BangTable';

function isBangView(value: unknown): value is BangPlayerView {
  return (
    typeof value === 'object' &&
    value !== null &&
    'myHand' in value &&
    Array.isArray((value as BangPlayerView).myHand) &&
    'players' in value &&
    Array.isArray((value as BangPlayerView).players) &&
    'turnStage' in value
  );
}

export default function BangModule({
  room,
  currentPlayerId,
  gameView,
  error,
  onAction,
  onStartNextRound,
  onReturnLobby,
}: GameModuleProps) {
  if (!isBangView(gameView)) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#2a1810] p-6 text-sm text-amber-100/85">
        Đang chia bài BANG!...
      </main>
    );
  }

  return (
    <BangTable
      room={room}
      currentPlayerId={currentPlayerId}
      view={gameView}
      error={error}
      onAction={onAction}
      onStartNextRound={onStartNextRound}
      onReturnLobby={onReturnLobby}
    />
  );
}
