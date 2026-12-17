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
  from: SeatScreenPoint;
  to: SeatScreenPoint;
  rotation: number;
  faceUpCard?: TableEvent['card'];
}

export function ActionBurstOverlay({
  event,
  players,
  seatCoords,
  cardBack
}: ActionBurstOverlayProps) {
  const [visibleSeq, setVisibleSeq] = useState<number | null>(null);
  const [flightSeq, setFlightSeq] = useState<number | null>(null);
  const [missiles, setMissiles] = useState<FlyingMissile[]>([]);

  useEffect(() => {
    if (!event || event.seq <= 1) return;

    // 1) Physical card flight on EVERY play, draw, penalty barrage, or UNO catch
    const flights: FlyingMissile[] = [];
    const actorPt = seatCoords[event.actorId] ?? { xPct: 50, yPct: 84 };
    const deckPt: SeatScreenPoint = { xPct: 43, yPct: 46 };
    const discardPt: SeatScreenPoint = { xPct: 57, yPct: 46 };

    if (
      (event.kind === 'penalty_barrage' || event.kind === 'uno_caught') &&
      event.targetId &&
      seatCoords[event.targetId]
    ) {
      const target = seatCoords[event.targetId];
      const count = Math.min(8, Math.max(2, event.count ?? 2));
      for (let idx = 0; idx < count; idx++) {
        flights.push({
          id: `${event.seq}_m_${idx}`,
          delay: idx * 0.08,
          from: deckPt,
          to: target,
          rotation: (idx % 2 === 0 ? 1 : -1) * (18 + idx * 7)
        });
      }
    } else if (event.kind === 'cards_drawn') {
      flights.push({
        id: `${event.seq}_draw`,
        delay: 0,
        from: deckPt,
        to: actorPt,
        rotation: 15
      });
    } else if (event.card) {
      flights.push({
        id: `${event.seq}_play`,
        delay: 0,
        from: actorPt,
        to: discardPt,
        rotation: -14,
        faceUpCard: event.card
      });
    }

    if (flights.length > 0) {
      setFlightSeq(event.seq);
      setMissiles(flights);
    }

    // 2) Dramatic center banner for impactful specials & combos
    const isCinema =
      event.kind === 'penalty_barrage' ||
      event.kind === 'uno_caught' ||
      event.kind === 'swap_hands' ||
      event.kind === 'duel_clash' ||
      event.kind === 'silenced' ||
      event.kind === 'skipped' ||
      event.kind === 'reversed' ||
      event.kind === 'uno_called' ||
      event.kind === 'player_finished' ||
      (event.kind === 'card_played' && (event.count ?? 0) >= 3);

    if (isCinema) {
      setVisibleSeq(event.seq);
    }

    const dur = event.kind === 'duel_clash' ? 2350 : event.kind === 'player_finished' ? 2000 : isCinema ? 1450 : 620;
    const timer = window.setTimeout(() => {
      setVisibleSeq((curr) => (curr === event.seq ? null : curr));
      setFlightSeq((curr) => (curr === event.seq ? null : curr));
      setMissiles([]);
    }, dur);

    return () => window.clearTimeout(timer);
  }, [event, seatCoords]);

  if (!event) return null;

  const actor = players[event.actorId];
  const target = event.targetId ? players[event.targetId] : undefined;
  const suitHex = event.chosenColor ? UNO_SUIT_META[event.chosenColor].hex : '#E5B95C';

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 52, overflow: 'hidden' }}>
      {/* Physical card trajectory arcs between seats, deck & discard pile */}
      {flightSeq === event.seq &&
        missiles.map((m) => (
          <motion.div
            key={m.id}
            initial={{
              left: `${m.from.xPct}%`,
              top: `${m.from.yPct}%`,
              x: '-50%',
              y: '-50%',
              scale: m.faceUpCard ? 0.92 : 0.72,
              rotate: m.rotation,
              opacity: 0.95
            }}
            animate={{
              left: `${m.to.xPct}%`,
              top: `${m.to.yPct}%`,
              scale: m.faceUpCard ? [0.95, 1.12, 1] : [0.75, 1.15, 0.65],
              rotate: m.faceUpCard ? [m.rotation, 6, -4] : m.rotation + 190,
              opacity: [0.95, 1, 1, 0]
            }}
            transition={{
              duration: m.faceUpCard ? 0.36 : 0.54,
              delay: m.delay,
              ease: [0.22, 1, 0.36, 1]
            }}
            style={{ position: 'fixed' }}
          >
            {m.faceUpCard ? (
              <UnoCard card={m.faceUpCard} size="sm" playable />
            ) : (
              <UnoCard faceDown cardBack={cardBack} size="sm" />
            )}
          </motion.div>
        ))}

      {/* Swap Hands crossing energy cards */}
      {visibleSeq === event.seq &&
        event.kind === 'swap_hands' &&
        event.targetId &&
        seatCoords[event.actorId] &&
        seatCoords[event.targetId] && (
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

      {/* Center Kinetic Callout Banner — Flex-Centered Wrapper Prevents Motion Transform Overwrite */}
      <AnimatePresence>
        {visibleSeq === event.seq && (
          <div
            key={event.seq}
            style={{
              position: 'fixed',
              top: '18%',
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              padding: '0 14px',
              pointerEvents: 'none',
              zIndex: 55
            }}
          >
            <motion.div
              initial={{ scale: 0.55, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 1.08, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="brass-frame"
              style={{
                borderColor:
                  event.kind === 'penalty_barrage' || event.kind === 'uno_caught' || event.kind === 'silenced'
                    ? '#E11D48'
                    : event.kind === 'uno_called' || event.kind === 'duel_clash'
                    ? '#E5B95C'
                    : suitHex,
                boxShadow: `0 0 42px ${suitHex}44, 0 18px 44px rgba(0,0,0,0.78)`,
                borderRadius: 16,
                padding: '11px 18px',
                textAlign: 'center',
                width: 'fit-content',
                maxWidth: 'min(420px, calc(100vw - 28px))'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                {event.kind === 'skipped' && <Ban size={21} color="#E11D48" />}
                {event.kind === 'reversed' && <RefreshCw size={21} color={suitHex} />}
                {event.kind === 'silenced' && <VolumeX size={21} color="#E11D48" />}
                {event.kind === 'swap_hands' && <ArrowLeftRight size={21} color="#34D399" />}
                {event.kind === 'duel_clash' && <Swords size={21} color="#F6CE6E" />}
                {(event.kind === 'uno_called' || event.kind === 'penalty_barrage' || event.kind === 'uno_caught') && (
                  <Zap size={21} color="#F6CE6E" />
                )}

                <span
                  className="font-crest"
                  style={{
                    fontSize: 'clamp(17px, 4.4vw, 30px)',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    color:
                      event.kind === 'penalty_barrage' || event.kind === 'uno_caught'
                        ? '#FDA4AF'
                        : event.kind === 'uno_called'
                        ? '#FDE68A'
                        : '#FAF8F2'
                  }}
                >
                  {event.kind === 'penalty_barrage'
                    ? `+${event.count} BARRAGE!`
                    : event.kind === 'uno_caught'
                    ? 'CAUGHT! +2'
                    : event.kind === 'uno_called'
                    ? 'UNO!!'
                    : event.kind === 'player_finished'
                    ? `🏆 #${event.count ?? 1} PLACE LOCKED!`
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
                  style={{
                    marginTop: 10,
                    marginBottom: 6,
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 12
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <UnoCard
                      card={{
                        id: 'duel_challenger',
                        color: event.duelDetail.loserId === actor.id ? 'red' : 'green',
                        value: String(event.duelDetail.challengerCardValue) as '0'
                      }}
                      size="sm"
                      playable={event.duelDetail.loserId !== actor.id}
                      tiltDeg={-6}
                    />
                    <span className="font-mono" style={{ fontSize: 10, color: event.duelDetail.loserId === actor.id ? '#FDA4AF' : '#6EE7B7', fontWeight: 700 }}>
                      {actor.codename.replace(/^BOT-/, '')} {event.duelDetail.loserId === actor.id ? '(+2)' : 'WINS'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                    <Swords size={22} color="#F6CE6E" />
                    <span className="font-crest" style={{ fontSize: 11, color: '#FDE68A', fontWeight: 800 }}>
                      VS
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <UnoCard
                      card={{
                        id: 'duel_target',
                        color: event.duelDetail.loserId === target.id ? 'red' : 'blue',
                        value: String(event.duelDetail.targetCardValue) as '0'
                      }}
                      size="sm"
                      playable={event.duelDetail.loserId !== target.id}
                      tiltDeg={6}
                    />
                    <span className="font-mono" style={{ fontSize: 10, color: event.duelDetail.loserId === target.id ? '#FDA4AF' : '#6EE7B7', fontWeight: 700 }}>
                      {target.codename.replace(/^BOT-/, '')} {event.duelDetail.loserId === target.id ? '(+2)' : 'WINS'}
                    </span>
                  </div>
                </div>
              )}

              <div className="font-mono" style={{ fontSize: 10.5, color: '#D1D5DB', marginTop: 4, lineHeight: 1.35 }}>
                {event.message}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
