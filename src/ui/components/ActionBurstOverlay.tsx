import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Ban, RefreshCw, Swords, VolumeX, ArrowLeftRight, Zap } from 'lucide-react';
import type { CardBackStyle, TableEvent, UnoPlayerState } from '../../types/uno';
import { UNO_SUIT_META } from '../../types/uno';
import { UnoCard } from './UnoCard';

export interface SeatScreenPoint {
  xPct: number;
  yPct: number;
}

interface ActionBurstOverlayProps {
  event: TableEvent | null;
  players: Record<string, UnoPlayerState>;
  seatCoords: Record<string, SeatScreenPoint>;
  cardBack: CardBackStyle;
}

interface FlyingMissile {
  id: string;
  delay: number;
  target: SeatScreenPoint;
  rotation: number;
}

export function ActionBurstOverlay({
  event,
  players,
  seatCoords,
  cardBack
}: ActionBurstOverlayProps) {
  const [visibleSeq, setVisibleSeq] = useState<number | null>(null);
  const [missiles, setMissiles] = useState<FlyingMissile[]>([]);

  useEffect(() => {
    if (!event || event.seq <= 1) return;
    const isCinema =
      event.kind === 'penalty_barrage' ||
      event.kind === 'uno_caught' ||
      event.kind === 'swap_hands' ||
      event.kind === 'duel_clash' ||
      event.kind === 'silenced' ||
      event.kind === 'skipped' ||
      event.kind === 'reversed' ||
      event.kind === 'uno_called' ||
      (event.kind === 'card_played' && (event.count ?? 0) >= 3);

    if (!isCinema) return;

    setVisibleSeq(event.seq);
    if (
      (event.kind === 'penalty_barrage' || event.kind === 'uno_caught') &&
      event.targetId &&
      seatCoords[event.targetId]
    ) {
      const target = seatCoords[event.targetId];
      const count = Math.min(8, Math.max(2, event.count ?? 2));
      setMissiles(
        Array.from({ length: count }, (_, idx) => ({
          id: `${event.seq}_m_${idx}`,
          delay: idx * 0.085,
          target,
          rotation: (idx % 2 === 0 ? 1 : -1) * (12 + idx * 6)
        }))
      );
    } else {
      setMissiles([]);
    }

    const dur = event.kind === 'duel_clash' ? 2350 : 1450;
    const timer = window.setTimeout(() => {
      setVisibleSeq((curr) => (curr === event.seq ? null : curr));
      setMissiles([]);
    }, dur);
    return () => window.clearTimeout(timer);
  }, [event, seatCoords]);

  if (!event || visibleSeq !== event.seq) return null;

  const actor = players[event.actorId];
  const target = event.targetId ? players[event.targetId] : undefined;
  const suitHex = event.chosenColor ? UNO_SUIT_META[event.chosenColor].hex : '#F59E0B';

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 52, overflow: 'hidden' }}>
      {/* Rapid-fire flying penalty cards shooting from deck to victim seat */}
      {missiles.map((m) => (
        <motion.div
          key={m.id}
          initial={{
            left: '44%',
            top: '48%',
            x: '-50%',
            y: '-50%',
            scale: 0.72,
            rotate: -18,
            opacity: 0
          }}
          animate={{
            left: `${m.target.xPct}%`,
            top: `${m.target.yPct}%`,
            scale: [0.75, 1.15, 0.62],
            rotate: m.rotation + 180,
            opacity: [0, 1, 1, 0]
          }}
          transition={{ duration: 0.56, delay: m.delay, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'fixed' }}
        >
          <UnoCard faceDown cardBack={cardBack} size="sm" />
        </motion.div>
      ))}

      {/* Swap Hands crossing energy cards */}
      {event.kind === 'swap_hands' && event.targetId && seatCoords[event.actorId] && seatCoords[event.targetId] && (
        <>
          {[0, 1].map((leg) => {
            const from = leg === 0 ? seatCoords[event.actorId] : seatCoords[event.targetId!];
            const to = leg === 0 ? seatCoords[event.targetId!] : seatCoords[event.actorId];
            return (
              <motion.div
                key={`swap_${leg}`}
                initial={{ left: `${from.xPct}%`, top: `${from.yPct}%`, x: '-50%', y: '-50%', scale: 0.9, opacity: 1 }}
                animate={{
                  left: `${to.xPct}%`,
                  top: `${to.yPct}%`,
                  rotate: leg === 0 ? 220 : -220,
                  scale: [0.9, 1.25, 0.85],
                  opacity: [1, 1, 0]
                }}
                transition={{ duration: 0.82, ease: 'easeInOut' }}
                style={{ position: 'fixed' }}
              >
                <UnoCard faceDown cardBack={cardBack} size="sm" />
              </motion.div>
            );
          })}
        </>
      )}

      {/* Center Kinetic Callout Banner */}
      <AnimatePresence>
        <motion.div
          key={event.seq}
          initial={{ scale: 0.55, opacity: 0, y: 18 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 1.12, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          style={{
            position: 'fixed',
            top: '27%',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(8, 12, 16, 0.92)',
            border: `2px solid ${
              event.kind === 'penalty_barrage' || event.kind === 'uno_caught' || event.kind === 'silenced'
                ? '#E11D48'
                : event.kind === 'uno_called' || event.kind === 'duel_clash'
                ? '#F59E0B'
                : suitHex
            }`,
            boxShadow: `0 0 42px ${suitHex}55`,
            borderRadius: 14,
            padding: '12px 24px',
            textAlign: 'center',
            minWidth: 250
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            {event.kind === 'skipped' && <Ban size={24} color="#E11D48" />}
            {event.kind === 'reversed' && <RefreshCw size={24} color={suitHex} />}
            {event.kind === 'silenced' && <VolumeX size={24} color="#E11D48" />}
            {event.kind === 'swap_hands' && <ArrowLeftRight size={24} color="#10B981" />}
            {event.kind === 'duel_clash' && <Swords size={24} color="#F59E0B" />}
            {(event.kind === 'uno_called' || event.kind === 'penalty_barrage' || event.kind === 'uno_caught') && (
              <Zap size={24} color="#F59E0B" />
            )}

            <span
              className="font-display"
              style={{
                fontSize: 'clamp(22px, 3.6vw, 34px)',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color:
                  event.kind === 'penalty_barrage' || event.kind === 'uno_caught'
                    ? '#FB7185'
                    : event.kind === 'uno_called'
                    ? '#FDE68A'
                    : '#F8FAFC'
              }}
            >
              {event.kind === 'penalty_barrage'
                ? `+${event.count} BARRAGE!`
                : event.kind === 'uno_caught'
                ? `CAUGHT! +2`
                : event.kind === 'uno_called'
                ? 'UNO!!'
                : event.kind === 'duel_clash'
                ? 'SWORD DUEL!'
                : event.kind === 'swap_hands'
                ? 'HANDS SWAPPED!'
                : event.kind === 'silenced'
                ? 'SILENCED!'
                : event.kind === 'reversed'
                ? 'REVERSE!'
                : event.kind === 'skipped'
                ? 'SKIPPED!'
                : `STACK +${event.count}!`}
            </span>
          </div>

          {event.duelDetail && actor && target && (
            <div
              className="font-mono"
              style={{
                marginTop: 8,
                display: 'flex',
                justifyContent: 'center',
                gap: 16,
                fontSize: 13,
                color: '#FDE68A'
              }}
            >
              <span>{actor.codename}: [{event.duelDetail.challengerCardValue}]</span>
              <span>VS</span>
              <span>{target.codename}: [{event.duelDetail.targetCardValue}]</span>
            </div>
          )}

          <div className="font-mono" style={{ fontSize: 11, color: '#CBD5E1', marginTop: 4 }}>
            {event.message}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
