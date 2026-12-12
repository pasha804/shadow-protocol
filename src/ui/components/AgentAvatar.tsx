import React from 'react';
import { SUIT_PALETTES, type SuitColor } from '../../types/game';

interface AgentAvatarProps {
  color: SuitColor;
  size?: number;
  alive?: boolean;
  label?: string;
}

export const AgentAvatar: React.FC<AgentAvatarProps> = ({
  color,
  size = 56,
  alive = true,
  label
}) => {
  const pal = SUIT_PALETTES[color] ?? SUIT_PALETTES.gold;
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ opacity: alive ? 1 : 0.45, filter: alive ? `drop-shadow(0 6px 12px ${pal.hex}33)` : 'grayscale(0.8)' }}
      >
        {/* Tactical coat / shoulders */}
        <path
          d="M16 68C16 52 24 44 40 44C56 44 64 52 64 68V74H16V68Z"
          fill={pal.darkHex}
          stroke={pal.hex}
          strokeWidth="2.5"
        />
        {/* Collar / tactical harness */}
        <path d="M27 45L40 60L53 45" stroke="#0B0F14" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M29 45L40 57L51 45" stroke={pal.hex} strokeWidth="1.5" strokeLinecap="round" />
        {/* Head / Helmet */}
        <circle cx="40" cy="27" r="15" fill={pal.hex} stroke="#0B0F14" strokeWidth="2.5" />
        {/* Visor */}
        <rect x="30" y="21" width="22" height="10" rx="5" fill="#0B0F14" />
        <rect x="33" y="23.5" width="16" height="5" rx="2.5" fill={pal.visorHex} />
        {/* Comms headset */}
        <rect x="22" y="22" width="4" height="10" rx="2" fill="#9FB3C8" />
        {!alive && (
          <path d="M20 20L60 60M60 20L20 60" stroke="#E63946" strokeWidth="4.5" strokeLinecap="round" />
        )}
      </svg>
      {label && (
        <span
          className="font-mono"
          style={{
            fontSize: 10,
            color: pal.hex,
            letterSpacing: '0.08em',
            fontWeight: 700
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
};
