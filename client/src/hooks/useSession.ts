import { useCallback, useState } from 'react';
import type { SessionCredentials } from '@boardgame/shared';

const STORAGE_KEY = 'web-board-game:session:v1';

function readStoredSession(): SessionCredentials | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionCredentials>;
    if (
      typeof parsed.playerId === 'string' &&
      typeof parsed.reconnectToken === 'string' &&
      typeof parsed.roomCode === 'string' &&
      typeof parsed.nickname === 'string'
    ) {
      return parsed as SessionCredentials;
    }
    return null;
  } catch {
    return null;
  }
}

export function useSession() {
  const [session, setSessionState] = useState<SessionCredentials | null>(() => readStoredSession());

  const saveSession = useCallback((next: SessionCredentials) => {
    setSessionState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in private mode
    }
  }, []);

  const clearSession = useCallback(() => {
    setSessionState(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return { session, saveSession, clearSession };
}
