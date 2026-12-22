import type { SamLocPlayerView } from '@boardgame/shared';
import type { GameModuleProps } from '../registry';
import { SamLocTable } from './SamLocTable';

function isSamLocView(value: unknown): value is SamLocPlayerView {
  return (
    typeof value === 'object' &&
    value !== null &&
    'myHand' in value &&
    Array.isArray((value as SamLocPlayerView).myHand)
  );
}

export default function SamLocModule({
  room,
  currentPlayerId,
  gameView,
  error,
  onAction,
  onStartNextRound,
  onReturnLobby,
}: GameModuleProps) {
  if (!isSamLocView(gameView)) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6 text-sm text-amber-100/85">
        Đang chia bài Sâm Lốc...
      </main>
    );
  }

  return (
    <SamLocTable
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
