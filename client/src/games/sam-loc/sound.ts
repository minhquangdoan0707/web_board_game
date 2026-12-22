// 0-KB Web Audio API sound effects (no MP3 assets downloaded)

const MUTE_KEY = 'web-board-game:muted:v1';

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function isSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function playTone(
  frequency: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  startOffsetSec = 0,
  endFrequency?: number,
): void {
  if (isSoundMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(endFrequency, now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore autoplay errors before user gesture
  }
}

export function playCardTick(): void {
  playTone(520, 0.06, 'triangle', 0.14, 0, 220);
}

export function playBaoAlert(): void {
  playTone(660, 0.14, 'sawtooth', 0.09, 0);
  playTone(880, 0.18, 'sawtooth', 0.1, 0.13);
}

export function playChopImpact(): void {
  playTone(180, 0.18, 'square', 0.12, 0, 70);
  playTone(440, 0.16, 'triangle', 0.1, 0.05, 160);
}

export function playRoundWin(): void {
  playTone(523.25, 0.12, 'triangle', 0.12, 0); // C5
  playTone(659.25, 0.12, 'triangle', 0.12, 0.1); // E5
  playTone(783.99, 0.14, 'triangle', 0.13, 0.2); // G5
  playTone(1046.5, 0.28, 'triangle', 0.14, 0.32); // C6
}
