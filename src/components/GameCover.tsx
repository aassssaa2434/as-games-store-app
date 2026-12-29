import { useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';

export function isSafeImageSrc(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) return trimmed;
  return '';
}

interface GameCoverProps {
  src: string;
  alt: string;
  className?: string;
  compact?: boolean;
}

export function GameCover({ src, alt, className = '', compact = false }: GameCoverProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = isSafeImageSrc(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (validSrc && !failed) {
    return (
      <img
        src={validSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover bg-[#1e293b] ${className}`}
      />
    );
  }

  return (
    <div
      className={`bg-gradient-to-br from-[#312e81] via-[#1e1b4b] to-[#0f172a] flex flex-col items-center justify-center text-white/90 ${className}`}
      role="img"
      aria-label={alt}
    >
      <Gamepad2
        className={compact ? 'w-5 h-5 text-indigo-200' : 'w-10 h-10 text-indigo-200/90'}
        strokeWidth={1.6}
      />
      {!compact && (
        <span className="mt-2 text-xs font-semibold text-indigo-100/80 px-3 text-center truncate max-w-full">
          {alt}
        </span>
      )}
    </div>
  );
}
