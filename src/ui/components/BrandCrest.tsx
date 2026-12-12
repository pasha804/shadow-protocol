import React from 'react';

export const BrandCrest: React.FC<{ size?: number; showWordmark?: boolean }> = ({
  size = 44,
  showWordmark = true
}) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
      >
        <circle cx="64" cy="64" r="52" stroke="#F5A623" strokeWidth="3.5" strokeDasharray="22 8" />
        <circle cx="64" cy="64" r="41" stroke="#E63946" strokeWidth="2.5" />
        <path
          d="M64 8V25M64 103V120M8 64H25M103 64H120"
          stroke="#E63946"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M64 26C56 26 51 31 51 38C51 43 55 47 64 50C73 47 77 43 77 38C77 31 72 26 64 26Z"
          fill="#F5A623"
        />
        <path
          d="M38 52L64 42L90 52V74C90 91 78 103 64 109C50 103 38 91 38 74V52Z"
          fill="#171F2A"
          stroke="#F5A623"
          strokeWidth="3.5"
        />
        <circle cx="64" cy="68" r="7.5" fill="#F5A623" />
        <path d="M60 73L57.5 90H70.5L68 73H60Z" fill="#F5A623" />
      </svg>
      {showWordmark && (
        <div style={{ lineHeight: 1.05 }}>
          <div
            className="font-display"
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#F5A623'
            }}
          >
            SHADOW PROTOCOL
          </div>
          <div
            className="font-mono"
            style={{
              fontSize: 10,
              letterSpacing: '0.26em',
              color: '#E63946',
              marginTop: 2
            }}
          >
            COVERT DEDUCTION
          </div>
        </div>
      )}
    </div>
  );
};
