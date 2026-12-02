import { useId } from 'react';

interface ZunoAppIconProps {
  className?: string;
}

export function ZunoAppIcon({ className = 'h-10 w-10' }: ZunoAppIconProps) {
  const uid = useId().replace(/:/g, '');
  const borderId = `zuno-border-${uid}`;
  const bgId = `zuno-bg-${uid}`;
  const zGradId = `zuno-z-${uid}`;
  const glowId = `zuno-glow-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={borderId} x1="8" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00E5FF" />
          <stop offset="52%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id={bgId} x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#081236" />
          <stop offset="100%" stopColor="#160C3B" />
        </linearGradient>
        <linearGradient id={zGradId} x1="22" y1="26" x2="96" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="48%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
        <filter id={glowId} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#00E5FF" floodOpacity="0.45" />
        </filter>
      </defs>

      <rect
        x="6"
        y="6"
        width="108"
        height="108"
        rx="26"
        fill={`url(#${bgId})`}
        stroke={`url(#${borderId})`}
        strokeWidth="3.5"
      />
      {/* Stylized slanted Z with integrated play triangle */}
      <g filter={`url(#${glowId})`}>
        <path
          d="M36 30H88L79 44H53L46 53H74L63 67H39L32 77H84L75 91H22L31 77L58 44H29L36 30Z"
          fill={`url(#${zGradId})`}
        />
        <path d="M77 50.5L94 60L77 69.5V50.5Z" fill={`url(#${borderId})`} />
      </g>
    </svg>
  );
}

interface ZunoWordmarkProps {
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function ZunoWordmark({ showTagline = false, size = 'md' }: ZunoWordmarkProps) {
  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const oSize =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5 w-5' : 'h-[18px] w-[18px]';

  return (
    <div className="flex flex-col">
      <div className="inline-flex items-center gap-0.5 font-display font-extrabold italic tracking-tight leading-none text-white select-none">
        <span className={textSize}>ZUN</span>
        <span
          className={`relative inline-flex items-center justify-center rounded-full border-[3px] border-white ${oSize} ml-0.5`}
          aria-label="O"
        >
          <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 translate-x-[0.5px]" fill="none">
            <path d="M5 3.5L12.5 8L5 12.5V3.5Z" fill="#00E5FF" />
          </svg>
        </span>
      </div>
      {showTagline && (
        <span className="mt-1 text-[11px] font-medium tracking-wide text-slate-300">
          Connect <span className="text-[#00E5FF]">·</span> Create{' '}
          <span className="text-[#8B5CF6]">·</span> Share{' '}
          <span className="text-[#00E5FF]">·</span> Earn
        </span>
      )}
    </div>
  );
}
