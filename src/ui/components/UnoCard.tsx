import { memo } from 'react';
import { motion } from 'motion/react';
import type { CardBackStyle, UnoCard as UnoCardModel } from '../../types/uno';

interface UnoCardProps {
  card?: UnoCardModel;
  faceDown?: boolean;
  cardBack?: CardBackStyle;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  interactive?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  invalidShake?: boolean;
  tiltDeg?: number;
  layoutId?: string;
  onClick?: () => void;
}

const SIZE_MAP = {
  xs: { w: 42, h: 60, pip: 9, center: 18 },
  sm: { w: 64, h: 92, pip: 12, center: 26 },
  md: { w: 88, h: 128, pip: 14, center: 36 },
  lg: { w: 108, h: 156, pip: 17, center: 44 }
};

const SUIT_GRADIENT: Record<'red' | 'blue' | 'green' | 'yellow', { top: string; base: string; bot: string; rim: string }> = {
  red: { top: '#EF4444', base: '#DC2626', bot: '#991B1B', rim: '#FCA5A5' },
  blue: { top: '#3B82F6', base: '#1D4ED8', bot: '#1E3A8A', rim: '#93C5FD' },
  green: { top: '#22C55E', base: '#15803D', bot: '#14532D', rim: '#86EFAC' },
  yellow: { top: '#FACC15', base: '#EAB308', bot: '#B45309', rim: '#FEF08A' }
};

const BACK_THEME: Record<CardBackStyle, { bg: string; bg2: string; oval: string; rim: string; text: string }> = {
  gold: { bg: '#151922', bg2: '#090C11', oval: '#D97706', rim: '#FDE68A', text: '#FEF3C7' },
  carbon: { bg: '#18181B', bg2: '#09090B', oval: '#BE123C', rim: '#FDA4AF', text: '#FFFFFF' },
  crimson: { bg: '#7F1D1D', bg2: '#450A0A', oval: '#111827', rim: '#FCD34D', text: '#FDE68A' },
  cobalt: { bg: '#1E3A8A', bg2: '#0F172A', oval: '#D97706', rim: '#93C5FD', text: '#F8FAFC' }
};

function shortPipLabel(value: UnoCardModel['value']): string {
  switch (value) {
    case 'skip':
      return '⊘';
    case 'reverse':
    case 'wild_reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild3':
      return '+3';
    case 'wild4':
      return '+4';
    case 'wild6':
      return '+6';
    case 'wild':
      return 'W';
    case 'swap_hands':
      return 'SWP';
    case 'silence':
      return 'MUTE';
    case 'duel':
      return 'DUEL';
    default:
      return value;
  }
}

/** Crisp custom illustrated SVG art inside each collector card's center oval. */
function renderCenterIllustration(card: UnoCardModel, centerPx: number, inkColor: string) {
  const { value } = card;

  if (value === 'skip') {
    return (
      <svg width={centerPx} height={centerPx} viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="16" stroke={inkColor} strokeWidth="6" />
        <line x1="12.5" y1="35.5" x2="35.5" y2="12.5" stroke={inkColor} strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }

  if (value === 'reverse' || value === 'wild_reverse') {
    const c = card.color === 'wild' ? '#FAF8F2' : inkColor;
    return (
      <svg width={centerPx} height={centerPx} viewBox="0 0 48 48" fill="none">
        <path
          d="M11 22C11 13.5 18 8 27 8H33L28 3M33 8L28 13"
          stroke={c}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M37 26C37 34.5 30 40 21 40H15L20 45M15 40L20 35"
          stroke={c}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (value === 'draw2') {
    return (
      <svg width={centerPx * 1.05} height={centerPx * 1.05} viewBox="0 0 52 52" fill="none">
        <rect x="11" y="13" width="18" height="26" rx="3.5" fill={inkColor} stroke="#0B0F14" strokeWidth="2.4" transform="rotate(-10 20 26)" />
        <rect x="22" y="9" width="18" height="26" rx="3.5" fill={inkColor} stroke="#FAF8F2" strokeWidth="2.4" transform="rotate(8 31 22)" />
        <text
          x="26"
          y="47"
          textAnchor="middle"
          fill={inkColor}
          stroke="#0B0F14"
          strokeWidth="1.2"
          style={{ fontFamily: 'Chakra Petch, sans-serif', fontWeight: 700, fontSize: 13 }}
        >
          +2
        </text>
      </svg>
    );
  }

  if (value === 'wild') {
    return (
      <span
        className="font-display"
        style={{
          fontSize: centerPx * 0.46,
          fontWeight: 700,
          fontStyle: 'italic',
          color: '#FFFFFF',
          WebkitTextStroke: '1.2px #0B0F14',
          textShadow: '0 2px 6px rgba(0,0,0,0.92)',
          letterSpacing: '0.04em'
        }}
      >
        WILD
      </span>
    );
  }

  if (value === 'wild3' || value === 'wild4') {
    const isFour = value === 'wild4';
    return (
      <svg width={centerPx * 1.1} height={centerPx * 1.1} viewBox="0 0 56 56" fill="none">
        <rect x="10" y="16" width="14" height="20" rx="2.5" fill="#EF4444" stroke="#FAF8F2" strokeWidth="1.8" transform="rotate(-14 17 26)" />
        <rect x="18" y="11" width="14" height="20" rx="2.5" fill="#2563EB" stroke="#FAF8F2" strokeWidth="1.8" transform="rotate(-3 25 21)" />
        <rect x="26" y="13" width="14" height="20" rx="2.5" fill="#EAB308" stroke="#FAF8F2" strokeWidth="1.8" transform="rotate(9 33 23)" />
        {isFour && (
          <rect x="31" y="19" width="14" height="20" rx="2.5" fill="#22C55E" stroke="#FAF8F2" strokeWidth="1.8" transform="rotate(20 38 29)" />
        )}
        <text
          x="28"
          y="51"
          textAnchor="middle"
          fill="#FAF8F2"
          stroke="#0B0F14"
          strokeWidth="2.5"
          paintOrder="stroke"
          style={{ fontFamily: 'Chakra Petch, sans-serif', fontWeight: 700, fontSize: 15 }}
        >
          {isFour ? '+4' : '+3'}
        </text>
      </svg>
    );
  }

  if (value === 'wild6') {
    return (
      <svg width={centerPx * 1.15} height={centerPx * 1.15} viewBox="0 0 60 60" fill="none">
        {/* Explosion burst behind 3 staggered cards matching reference sheet */}
        <polygon
          points="30,3 35,14 48,9 43,21 56,26 44,33 50,45 37,41 31,54 25,42 12,47 17,34 5,28 17,22 12,10 24,15"
          fill="#F59E0B"
          stroke="#DC2626"
          strokeWidth="2"
        />
        <rect x="13" y="18" width="13" height="19" rx="2.5" fill="#2563EB" stroke="#FAF8F2" strokeWidth="1.7" transform="rotate(-12 19 27)" />
        <rect x="23" y="15" width="13" height="19" rx="2.5" fill="#DC2626" stroke="#FAF8F2" strokeWidth="1.7" />
        <rect x="33" y="18" width="13" height="19" rx="2.5" fill="#16A34A" stroke="#FAF8F2" strokeWidth="1.7" transform="rotate(12 39 27)" />
        <text
          x="30"
          y="53"
          textAnchor="middle"
          fill="#FEF08A"
          stroke="#090D12"
          strokeWidth="3"
          paintOrder="stroke"
          style={{ fontFamily: 'Chakra Petch, sans-serif', fontWeight: 700, fontSize: 17 }}
        >
          +6
        </text>
      </svg>
    );
  }

  if (value === 'swap_hands') {
    return (
      <svg width={centerPx * 1.08} height={centerPx * 1.08} viewBox="0 0 56 56" fill="none">
        {/* Dual hands exchanging cards + arrows matching user card reference sheet */}
        <path d="M12 12H34L29 7M34 12L29 17" stroke="#34D399" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 44H22L27 39M22 44L27 49" stroke="#FDE68A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="13" y="21" width="11" height="15" rx="2" fill="#34D399" stroke="#090D12" strokeWidth="1.5" transform="rotate(-10 18 28)" />
        <rect x="32" y="20" width="11" height="15" rx="2" fill="#FDE68A" stroke="#090D12" strokeWidth="1.5" transform="rotate(10 37 27)" />
      </svg>
    );
  }

  if (value === 'silence') {
    return (
      <svg width={centerPx} height={centerPx} viewBox="0 0 48 48" fill="none">
        <path d="M12 19H19L29 11V37L19 29H12V19Z" fill="#FAF8F2" stroke="#E11D48" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M34 17C36.5 20.5 36.5 27.5 34 31" stroke="#FDA4AF" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="9" y1="39" x2="39" y2="9" stroke="#E11D48" strokeWidth="4.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (value === 'duel') {
    return (
      <svg width={centerPx * 1.05} height={centerPx * 1.05} viewBox="0 0 52 52" fill="none">
        <path d="M12 40L38 14M38 14L32 13M38 14L39 20" stroke="#FDE68A" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 33L19 42" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M40 40L14 14M14 14L20 13M14 14L13 20" stroke="#FAF8F2" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M42 33L33 42" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="26" cy="26" r="3" fill="#E11D48" />
      </svg>
    );
  }

  const underline6or9 = value === '6' || value === '9';
  return (
    <span
      className="font-display"
      style={{
        fontSize: centerPx,
        fontWeight: 700,
        fontStyle: 'italic',
        color: inkColor,
        lineHeight: 1,
        WebkitTextStroke: '1.1px rgba(9, 13, 18, 0.82)',
        textShadow: '2.5px 2.5px 0 rgba(9, 13, 18, 0.34)',
        textDecoration: underline6or9 ? 'underline' : 'none',
        textUnderlineOffset: '3px'
      }}
    >
      {value}
    </span>
  );
}

export const UnoCard = memo(function UnoCard({
  card,
  faceDown = false,
  cardBack = 'gold',
  size = 'md',
  playable = false,
  interactive = false,
  dimmed = false,
  selected = false,
  invalidShake = false,
  tiltDeg = 0,
  layoutId,
  onClick
}: UnoCardProps) {
  const dim = SIZE_MAP[size];

  if (faceDown || !card) {
    const theme = BACK_THEME[cardBack];
    return (
      <motion.div
        layoutId={layoutId}
        initial={{ scale: 0.82, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, rotate: tiltDeg }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        onClick={onClick}
        whileHover={onClick ? { y: -6, scale: 1.03 } : undefined}
        whileTap={onClick ? { scale: 0.96 } : undefined}
        style={{
          width: dim.w,
          height: dim.h,
          borderRadius: 11,
          background: '#FAF8F2',
          padding: 3,
          border: '1px solid #0B0F14',
          boxShadow: '0 10px 22px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255,255,255,0.6)',
          cursor: onClick ? 'pointer' : 'default',
          flexShrink: 0,
          position: 'relative'
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 8,
            background: `linear-gradient(155deg, ${theme.bg} 0%, ${theme.bg2} 100%)`,
            border: `1.5px solid ${theme.rim}55`,
            position: 'relative',
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden'
          }}
        >
          {/* Subtle micro diamond lattice */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: 0.14,
              backgroundImage: `radial-gradient(${theme.rim} 1px, transparent 1px)`,
              backgroundSize: '7px 7px'
            }}
          />
          <div
            style={{
              width: '82%',
              height: '68%',
              borderRadius: '50%',
              background: `radial-gradient(circle at 38% 32%, ${theme.oval} 0%, ${theme.bg2} 95%)`,
              border: `2px solid ${theme.rim}99`,
              transform: 'rotate(-24deg)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.65)'
            }}
          >
            <span
              className="font-display"
              style={{
                fontSize: dim.center * 0.46,
                fontWeight: 700,
                fontStyle: 'italic',
                color: theme.text,
                letterSpacing: '0.06em',
                textShadow: '0 2px 5px rgba(0,0,0,0.9)'
              }}
            >
              UNO
            </span>
          </div>
        </div>
      </motion.div>
    );
  }

  const isWild = card.color === 'wild';
  const grad = card.color === 'wild' ? null : SUIT_GRADIENT[card.color];
  const isHolo = card.value === 'wild4' || card.value === 'wild6';
  const pipText = shortPipLabel(card.value);
  const quadWild = card.value === 'wild' || card.value === 'wild3' || card.value === 'wild_reverse';
  const faceGradient = grad
    ? `linear-gradient(155deg, ${grad.top} 0%, ${grad.base} 52%, ${grad.bot} 100%)`
    : 'linear-gradient(155deg, #1F2937 0%, #0F172A 55%, #070A0F 100%)';

  const canHoverLift = (playable || interactive) && Boolean(onClick);
  return (
    <motion.button
      type="button"
      layoutId={layoutId}
      disabled={!onClick}
      onClick={onClick}
      className={invalidShake ? 'animate-invalid-shake' : undefined}
      whileHover={canHoverLift ? { y: -20, scale: 1.08, rotate: 0, zIndex: 40 } : undefined}
      whileTap={canHoverLift ? { scale: 0.96 } : undefined}
      initial={{ scale: 0.86, opacity: 0 }}
      animate={{
        scale: selected ? 1.09 : 1,
        opacity: 1,
        rotate: tiltDeg,
        y: selected ? -18 : playable && onClick ? -6 : 0
      }}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      style={{
        width: dim.w,
        height: dim.h,
        borderRadius: 12,
        background: '#FAF8F2',
        padding: 3.5,
        border: invalidShake
          ? '2px solid #FB7185'
          : playable
          ? '2px solid #FDE68A'
          : '1px solid #090D12',
        filter: dimmed ? 'brightness(0.66) saturate(0.75)' : undefined,
        boxShadow: playable
          ? '0 12px 24px rgba(0,0,0,0.58), 0 0 14px rgba(253, 230, 138, 0.48)'
          : '0 8px 16px rgba(0, 0, 0, 0.5)',
        cursor: canHoverLift ? 'pointer' : 'default',
        position: 'relative',
        flexShrink: 0,
        textAlign: 'left',
        willChange: 'transform'
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 8.5,
          background: faceGradient,
          boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.2)',
          position: 'relative',
          overflow: 'hidden',
          display: 'grid',
          placeItems: 'center'
        }}
      >
        {/* Holographic prismatic foil overlay for Wild +4 / +6 */}
        {isHolo && (
          <div
            className="holo-sheen"
            style={{
              position: 'absolute',
              inset: 0,
              opacity: 0.65,
              mixBlendMode: 'screen',
              pointerEvents: 'none'
            }}
          />
        )}

        {/* Top-left card stock specular sheen */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(135deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.04) 38%, transparent 56%)',
            pointerEvents: 'none'
          }}
        />

        {/* Top-left corner pip */}
        <span
          className="font-display"
          style={{
            position: 'absolute',
            top: 4,
            left: 5,
            fontSize: dim.pip,
            fontWeight: 700,
            fontStyle: 'italic',
            color: '#FAF8F2',
            lineHeight: 1,
            textShadow: '0 1.5px 2px rgba(0,0,0,0.9)',
            textDecoration: card.value === '6' || card.value === '9' ? 'underline' : 'none'
          }}
        >
          {pipText}
        </span>

        {/* Signature tilted UNO oval */}
        <div
          style={{
            width: '78%',
            height: '66%',
            borderRadius: '50%',
            transform: 'rotate(-23deg)',
            background: quadWild
              ? 'conic-gradient(#DC2626 0deg 90deg, #2563EB 90deg 180deg, #EAB308 180deg 270deg, #16A34A 270deg 360deg)'
              : isWild
              ? 'radial-gradient(circle at 35% 30%, #1E293B 0%, #090D12 100%)'
              : '#FAF8F2',
            border: isWild ? '2.2px solid #FDE68A' : '2px solid rgba(9, 13, 18, 0.2)',
            boxShadow: isWild
              ? '0 4px 10px rgba(0,0,0,0.6), inset 0 1px 4px rgba(255,255,255,0.18)'
              : 'inset 0 2px 6px rgba(0,0,0,0.18), 0 3px 8px rgba(0,0,0,0.28)',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <div style={{ transform: 'rotate(23deg)', display: 'grid', placeItems: 'center' }}>
            {renderCenterIllustration(card, dim.center, grad ? grad.base : '#111827')}
          </div>
        </div>

        {/* Bottom-right inverted pip */}
        <span
          className="font-display"
          style={{
            position: 'absolute',
            bottom: 4,
            right: 5,
            fontSize: dim.pip,
            fontWeight: 700,
            fontStyle: 'italic',
            color: '#FAF8F2',
            lineHeight: 1,
            transform: 'rotate(180deg)',
            textShadow: '0 1.5px 2px rgba(0,0,0,0.9)',
            textDecoration: card.value === '6' || card.value === '9' ? 'underline' : 'none'
          }}
        >
          {pipText}
        </span>
      </div>
    </motion.button>
  );
});
