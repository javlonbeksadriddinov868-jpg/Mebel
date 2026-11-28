import React, { useState } from 'react';
import { Armchair } from 'lucide-react';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  className?: string;
}

export function ImageWithFallback({ src, alt, className = '' }: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EEEEEA] text-[#A67C52] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Armchair className="w-8 h-8 opacity-60 mb-1.5" />
        <span className="text-[11px] font-medium text-[#6B675E] px-3 text-center line-clamp-1">
          {alt}
        </span>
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
    />
  );
}
