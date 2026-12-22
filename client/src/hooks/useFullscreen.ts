import { useCallback, useEffect, useState } from 'react';

interface OrientationWithLock {
  lock?: (orientation: 'landscape') => Promise<void>;
  unlock?: () => void;
}

/** Manages browser Fullscreen API + best-effort landscape lock on Android/Desktop (gracefully hidden on iOS Safari). */
export function useFullscreen() {
  const supported =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.requestFullscreen === 'function';

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );

  useEffect(() => {
    if (!supported) return;
    const handleChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, [supported]);

  const toggleFullscreen = useCallback(async () => {
    if (!supported) return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const orientation = screen.orientation as OrientationWithLock | undefined;
        await orientation?.lock?.('landscape').catch(() => {});
      } else {
        const orientation = screen.orientation as OrientationWithLock | undefined;
        orientation?.unlock?.();
        await document.exitFullscreen();
      }
    } catch {
      // Ignore permission or orientation-lock rejections
    }
  }, [supported]);

  return { supported, isFullscreen, toggleFullscreen };
}
