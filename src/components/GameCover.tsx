import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import type { GameCategory } from '../types';

const CATEGORY_GRADIENTS: Record<GameCategory, string> = {
  Action: 'from-[#312e81] via-[#1e1b4b] to-[#0f172a]',
  Adventure: 'from-[#0f766e] via-[#134e4a] to-[#0f172a]',
  Racing: 'from-[#9a3412] via-[#7c2d12] to-[#0f172a]',
  RPG: 'from-[#581c87] via-[#3b0764] to-[#0f172a]',
  Simulation: 'from-[#1d4ed8] via-[#1e3a8a] to-[#0f172a]',
  Puzzle: 'from-[#0e7490] via-[#164e63] to-[#0f172a]',
  Sports: 'from-[#047857] via-[#064e3b] to-[#0f172a]',
  Other: 'from-[#334155] via-[#1e293b] to-[#0f172a]',
};

interface GameCoverProps {
  src: string;
  alt: string;
  category: GameCategory;
  className?: string;
  compact?: boolean;
}

export function GameCover({ src, alt, category, className = '', compact = false }: GameCoverProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = /^https?:\/\//i.test((src || '').trim()) ? src.trim() : '';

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
      className={`bg-gradient-to-br ${CATEGORY_GRADIENTS[category] || CATEGORY_GRADIENTS.Other} flex flex-col items-center justify-center text-white/90 ${className}`}
      role="img"
      aria-label={alt}
    >
      <Gamepad2 className={compact ? 'w-5 h-5 text-indigo-200' : 'w-10 h-10 text-indigo-200/90'} strokeWidth={1.6} />
      {!compact && (
        <span className="mt-2 text-xs font-semibold text-indigo-100/80 px-3 text-center truncate max-w-full">
          {alt}
        </span>
      )}
    </div>
  );
}
