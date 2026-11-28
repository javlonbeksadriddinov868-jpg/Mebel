import React from 'react';
import { PatternOption } from '../types/woodcraft';

export function PatternThumbnail({
  pattern,
  baseColor = '#D8C3A5',
}: {
  pattern: PatternOption;
  baseColor?: string;
}) {
  const stroke = pattern.accentColor || '#A67C52';

  return (
    <svg
      viewBox="0 0 64 64"
      className="w-full h-full rounded-lg border border-[#E2DDD3]"
      style={{ backgroundColor: baseColor }}
      aria-hidden="true"
    >
      {pattern.proceduralType === 'fluted' && (
        <g stroke={stroke} strokeWidth="2" opacity="0.65">
          {[8, 16, 24, 32, 40, 48, 56].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="64" />
          ))}
        </g>
      )}
      {pattern.proceduralType === 'uzbek_star' && (
        <g fill="none" stroke={stroke} strokeWidth="2">
          <rect x="16" y="16" width="32" height="32" />
          <rect x="16" y="16" width="32" height="32" transform="rotate(45 32 32)" />
          <circle cx="32" cy="32" r="7" />
        </g>
      )}
      {pattern.proceduralType === 'uzbek_arch' && (
        <g fill="none" stroke={stroke} strokeWidth="2.2">
          <path d="M16 56 V28 Q16 12 32 8 Q48 12 48 28 V56" />
          <path d="M23 56 V32 Q23 20 32 17 Q41 20 41 32 V56" opacity="0.55" />
        </g>
      )}
      {pattern.proceduralType === 'geometric_grid' && (
        <g fill="none" stroke={stroke} strokeWidth="1.8">
          <rect x="10" y="10" width="44" height="44" />
          <line x1="10" y1="10" x2="54" y2="54" />
          <line x1="54" y1="10" x2="10" y2="54" />
          <line x1="32" y1="10" x2="32" y2="54" />
          <line x1="10" y1="32" x2="54" y2="32" />
        </g>
      )}
      {pattern.proceduralType === 'chevron_luxury' && (
        <g fill="none" stroke={stroke} strokeWidth="2">
          {[14, 28, 42, 56].map((y) => (
            <polyline key={y} points={`6,${y} 32,${y - 12} 58,${y}`} />
          ))}
        </g>
      )}
      {pattern.proceduralType === 'botanical_relief' && (
        <g fill="none" stroke={stroke} strokeWidth="1.8">
          <ellipse cx="22" cy="24" rx="10" ry="5" transform="rotate(-25 22 24)" />
          <ellipse cx="42" cy="24" rx="10" ry="5" transform="rotate(25 42 24)" />
          <ellipse cx="22" cy="42" rx="10" ry="5" transform="rotate(-25 22 42)" />
          <ellipse cx="42" cy="42" rx="10" ry="5" transform="rotate(25 42 42)" />
          <line x1="32" y1="10" x2="32" y2="54" />
        </g>
      )}
      {pattern.proceduralType === 'walnut_grain' && (
        <g fill="none" stroke={stroke} strokeWidth="1.5" opacity="0.65">
          {[10, 20, 32, 44, 54].map((x) => (
            <path key={x} d={`M${x} 0 Q${x + 4} 32 ${x - 2} 64`} />
          ))}
        </g>
      )}
      {pattern.proceduralType === 'marble_vein' && (
        <g fill="none" stroke={stroke} strokeWidth="1.5" opacity="0.7">
          <path d="M0 16 Q22 26 42 12 T64 20" />
          <path d="M0 44 Q24 34 44 48 T64 40" />
        </g>
      )}
      {pattern.proceduralType === 'abstract_wave' && (
        <g fill="none" stroke={stroke} strokeWidth="2" opacity="0.75">
          {[16, 30, 44].map((y) => (
            <path key={y} d={`M0 ${y} Q16 ${y - 8} 32 ${y} T64 ${y}`} />
          ))}
        </g>
      )}
    </svg>
  );
}
