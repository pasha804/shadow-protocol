import { motion } from 'motion/react';
import {
  Ban,
  RefreshCw,
  Swords,
  VolumeX,
  ArrowLeftRight
} from 'lucide-react';
import {
  UNO_SUIT_META,
  type CardBackStyle,
  type UnoCard as UnoCardModel
} from '../../types/uno';

interface UnoCardProps {
  card?: UnoCardModel;
  faceDown?: boolean;
  cardBack?: CardBackStyle;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  tiltDeg?: number;
  layoutId?: string;
  onClick?: () => void;
}

const SIZE_MAP = {
  xs: { w: 40, h: 58, pip: 9, center: 16 },
  sm: { w: 58, h: 84, pip: 11, center: 22 },
  md: { w: 86, h: 126, pip: 14, center: 34 },
  lg: { w: 102, h: 150, pip: 16, center: 40 }
};

const BACK_THEME: Record<CardBackStyle, { bg: string; oval: string; text: string }> = {
  gold: { bg: '#0F172A', oval: '#D97706', text: '#FDE68A' },
  carbon: { bg: '#111827', oval: '#E11D48', text: '#F8FAFC' },
  crimson: { bg: '#7F1D1D', oval: '#111827', text: '#FDE68A' },
  cobalt: { bg: '#1E3A8A', oval: '#F59E0B', text: '#F8FAFC' }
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

function renderCenterArt(card: UnoCardModel, centerPx: number, cardBg: string) {
  const { value } = card;
  if (value === 'skip') {
    return <Ban size={centerPx * 0.9} strokeWidth={3} color={cardBg} />;
  }
  if (value === 'reverse' || value === 'wild_reverse') {
    return (
      <RefreshCw
        size={centerPx * 0.85}
        strokeWidth={3}
        color={card.color === 'wild' ? '#F8FAFC' : cardBg}
      />
    );
  }
  if (value === 'swap_hands') {
    return <ArrowLeftRight size={centerPx * 0.9} strokeWidth={3} color="#34D399" />;
  }
  if (value === 'silence') {
    return <VolumeX size={centerPx * 0.9} strokeWidth={3} color="#E11D48" />;
  }
  if (value === 'duel') {
    return <Swords size={centerPx * 0.9} strokeWidth={2.8} color="#F59E0B" />;
  }
  if (value === 'wild') {
    return (
      <span
        className="font-display"
        style={{
          fontSize: centerPx * 0.44,
          fontWeight: 700,
          color: '#FFFFFF',
          textShadow: '0 2px 6px rgba(0,0,0,0.9)',
          letterSpacing: '0.06em'
        }}
      >
        WILD
      </span>
    );
  }
  if (value === 'draw2' || value === 'wild3' || value === 'wild4' || value === 'wild6') {
    const label = shortPipLabel(value);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
        <div style={{ position: 'relative', width: centerPx * 0.95, height: centerPx * 0.72 }}>
          <span
            style={{
              position: 'absolute',
              left: 2,
              top: 4,
              width: centerPx * 0.42,
              height: centerPx * 0.56,
              borderRadius: 4,
              background: value === 'draw2' ? cardBg : '#2563EB',
              border: '2px solid #FFF'
            }}
          />
          <span
            style={{
              position: 'absolute',
              right: 2,
              top: 0,
              width: centerPx * 0.42,
              height: centerPx * 0.56,
              borderRadius: 4,
              background: value === 'draw2' ? cardBg : '#E11D48',
              border: '2px solid #FFF'
            }}
          />
        </div>
        <span
          className="font-display"
          style={{
            marginTop: 2,
            fontSize: centerPx * 0.44,
            fontWeight: 700,
            color: card.color === 'wild' ? '#FFFFFF' : cardBg,
            textShadow: card.color === 'wild' ? '0 2px 6px #000' : 'none'
          }}
        >
          {label}
        </span>
      </div>
    );
  }

  const underline6or9 = value === '6' || value === '9';
  return (
    <span
      className="font-display"
      style={{
        fontSize: centerPx,
        fontWeight: 700,
        color: cardBg,
        lineHeight: 1,
        textDecoration: underline6or9 ? 'underline' : 'none',
        textUnderlineOffset: '3px'
      }}
    >
      {value}
    </span>
  );
}

export function UnoCard({
  card,
  faceDown = false,
  cardBack = 'gold',
  size = 'md',
  playable = false,
  dimmed = false,
  selected = false,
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
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, rotate: tiltDeg }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        onClick={onClick}
        style={{
          width: dim.w,
          height: dim.h,
          borderRadius: 10,
          background: '#F8FAFC',
          padding: 3,
          boxShadow: '0 8px 20px rgba(0, 0, 0, 0.55)',
          cursor: onClick ? 'pointer' : 'default',
          flexShrink: 0
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 7,
            background: theme.bg,
            border: '1px solid #0B0F14',
            position: 'relative',
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              width: '82%',
              height: '72%',
              borderRadius: '50%',
              background: `radial-gradient(circle, ${theme.oval} 0%, ${theme.bg} 100%)`,
              border: `2px solid ${theme.text}66`,
              transform: 'rotate(-24deg)',
              display: 'grid',
              placeItems: 'center'
            }}
          >
            <span
              className="font-display"
              style={{
                fontSize: dim.center * 0.48,
                fontWeight: 700,
                color: theme.text,
                letterSpacing: '0.08em',
                textShadow: '0 2px 6px rgba(0,0,0,0.85)'
              }}
            >
              UNO
            </span>
          </div>
        </div>
      </motion.div>
    );
  }

  const suitMeta = card.color === 'wild' ? null : UNO_SUIT_META[card.color];
  const isWild = suitMeta === null;
  const isHolo = card.value === 'wild4' || card.value === 'wild6';
  const suitColor = suitMeta ? suitMeta.hex : '#111827';
  const rimColor = suitMeta ? suitMeta.rimHex : '#FDE68A';
  const pipText = shortPipLabel(card.value);
  const quadWild =
    card.value === 'wild' || card.value === 'wild3' || card.value === 'wild_reverse';

  return (
    <motion.button
      type="button"
      layoutId={layoutId}
      disabled={!onClick}
      onClick={onClick}
      whileHover={playable && onClick ? { y: -18, scale: 1.07, rotate: 0, zIndex: 30 } : undefined}
      whileTap={playable && onClick ? { scale: 0.96 } : undefined}
      initial={{ scale: 0.86, opacity: 0 }}
      animate={{
        scale: selected ? 1.08 : 1,
        opacity: dimmed ? 0.62 : 1,
        rotate: tiltDeg,
        y: selected ? -16 : 0
      }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      style={{
        width: dim.w,
        height: dim.h,
        borderRadius: 12,
        background: '#F8FAFC',
        padding: 4,
        border: playable ? `2px solid ${rimColor}` : '1px solid #0B0F14',
        boxShadow: playable
          ? `0 12px 26px rgba(0,0,0,0.55), 0 0 18px ${isWild ? '#F59E0B77' : suitColor + '88'}`
          : '0 8px 18px rgba(0, 0, 0, 0.5)',
        cursor: playable && onClick ? 'pointer' : 'default',
        position: 'relative',
        flexShrink: 0,
        textAlign: 'left'
      }}
    >
      <div
        className={isHolo ? 'holo-sheen' : undefined}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 8,
          backgroundColor: suitColor,
          position: 'relative',
          overflow: 'hidden',
          display: 'grid',
          placeItems: 'center'
        }}
      >
        {/* Top-left corner pip */}
        <span
          className="font-display"
          style={{
            position: 'absolute',
            top: 4,
            left: 5,
            fontSize: dim.pip,
            fontWeight: 700,
            color: '#FFFFFF',
            lineHeight: 1,
            textShadow: '0 1px 2px rgba(0,0,0,0.85)',
            textDecoration: card.value === '6' || card.value === '9' ? 'underline' : 'none'
          }}
        >
          {pipText}
        </span>

        {/* Tilted UNO signature oval */}
        <div
          style={{
            width: '78%',
            height: '66%',
            borderRadius: '50%',
            transform: 'rotate(-22deg)',
            background: quadWild
              ? 'conic-gradient(#E11D48 0deg 90deg, #2563EB 90deg 180deg, #F59E0B 180deg 270deg, #10B981 270deg 360deg)'
              : isWild
              ? '#111827'
              : '#F8FAFC',
            border: isWild ? '2.5px solid #FDE68A' : '2px solid rgba(11, 15, 20, 0.25)',
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.2)',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <div style={{ transform: 'rotate(22deg)' }}>
            {renderCenterArt(card, dim.center, suitColor)}
          </div>
        </div>

        {/* Bottom-right inverted corner pip */}
        <span
          className="font-display"
          style={{
            position: 'absolute',
            bottom: 4,
            right: 5,
            fontSize: dim.pip,
            fontWeight: 700,
            color: '#FFFFFF',
            lineHeight: 1,
            transform: 'rotate(180deg)',
            textShadow: '0 1px 2px rgba(0,0,0,0.85)',
            textDecoration: card.value === '6' || card.value === '9' ? 'underline' : 'none'
          }}
        >
          {pipText}
        </span>
      </div>
    </motion.button>
  );
}
