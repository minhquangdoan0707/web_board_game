import { AVATAR_PRESETS } from '@boardgame/shared';

interface PlayerAvatarProps {
  nickname: string;
  avatar?: string;
  isBot?: boolean;
  className?: string;
  emojiClassName?: string;
}

export function PlayerAvatar({
  nickname,
  avatar,
  isBot = false,
  className = 'h-10 w-10 text-sm',
  emojiClassName = 'text-xl',
}: PlayerAvatarProps) {
  if (avatar && avatar.startsWith('data:image/')) {
    return (
      <div className={`overflow-hidden rounded-full bg-black/40 ${className}`}>
        <img
          src={avatar}
          alt={nickname}
          className="h-full w-full object-cover"
          draggable={false}
        />
      </div>
    );
  }

  if (avatar && avatar.startsWith('preset:')) {
    const presetId = avatar.slice('preset:'.length);
    const preset = AVATAR_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      return (
        <div
          className={`flex items-center justify-center rounded-full bg-gradient-to-b ${preset.bg} select-none ${className}`}
          aria-label={preset.label}
        >
          <span className={`leading-none ${emojiClassName}`}>{preset.emoji}</span>
        </div>
      );
    }
  }

  if (isBot) {
    return (
      <div
        className={`flex items-center justify-center rounded-full bg-gradient-to-b from-sky-200 via-sky-500 to-blue-800 font-black text-white select-none ${className}`}
      >
        <span className={`leading-none ${emojiClassName}`}>🤖</span>
      </div>
    );
  }

  const initial = (nickname.trim().slice(0, 1) || '?').toUpperCase();
  return (
    <div
      className={`flex items-center justify-center rounded-full bg-gradient-to-b from-amber-100 via-amber-400 to-amber-700 font-black text-[#3a1a00] select-none ${className}`}
    >
      {initial}
    </div>
  );
}
