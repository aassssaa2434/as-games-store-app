interface BrandLogoProps {
  size?: 'sm' | 'lg';
}

export function BrandLogo({ size = 'sm' }: BrandLogoProps) {
  const dims = size === 'lg' ? 'w-24 h-24 rounded-[18px]' : 'w-11 h-11 rounded-xl';
  const glow =
    size === 'lg'
      ? 'border-2 border-purple-500/75 shadow-[0_0_24px_rgba(168,85,247,0.45)]'
      : 'border-[1.5px] border-purple-500/75 shadow-[0_0_14px_rgba(168,85,247,0.45)]';
  const textSize = size === 'lg' ? 'text-4xl' : 'text-lg';

  return (
    <div
      className={`${dims} ${glow} shrink-0 bg-gradient-to-br from-[#312e81] via-[#4f46e5] to-[#7c3aed] flex items-center justify-center select-none`}
      aria-hidden="true"
    >
      <span className={`${textSize} font-extrabold tracking-tighter text-white drop-shadow`}>
        AS
      </span>
    </div>
  );
}
