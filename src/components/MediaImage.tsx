import { CSSProperties, useState } from 'react';
import { Film } from 'lucide-react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  style?: CSSProperties;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  style,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0D132B] via-[#1B1445] to-[#082438] text-slate-300 ${className}`}
        style={style}
        role="img"
        aria-label={alt}
      >
        <Film className="h-8 w-8 text-[#00E5FF]/80 mb-2" />
        {fallbackTitle ? (
          <span className="px-4 text-center text-xs font-medium text-slate-300 line-clamp-2">
            {fallbackTitle}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
