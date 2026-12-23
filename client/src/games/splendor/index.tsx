import type { SplendorPlayerView } from '@boardgame/shared';
import type { GameModuleProps } from '../registry';
import { SplendorTable } from './SplendorTable';

function isSplendorView(value: unknown): value is SplendorPlayerView {
  return (
    typeof value === 'object' &&
    value !== null &&
    'bank' in value &&
    'market' in value
  );
}

export default function SplendorModule({
  room,
  currentPlayerId,
  gameView,
  error,
  onAction,
  onStartNextRound,
  onReturnLobby,
}: GameModuleProps) {
  if (!isSplendorView(gameView)) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6 text-sm text-amber-100/85">
        Đang bày bàn đá quý Splendor...
      </main>
    );
  }

  return (
    <SplendorTable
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
