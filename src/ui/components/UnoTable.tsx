import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Crown,
  LogOut,
  Mic,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-react';
import { unoSound } from '../../audio/unoSound';
import { canPlayCard, isTargetCard } from '../../engine/unoRules';
import {
  SUIT_PALETTES,
  UNO_SUIT_META,
  type ActiveSuitColor,
  type UnoAction,
  type UnoCard as UnoCardModel,
  type UnoMatchState,
  type UnoPlayerState
} from '../../types/uno';
import { ActionBurstOverlay, type SeatScreenPoint } from './ActionBurstOverlay';
import { TableCommsBar, type TableChatMessage } from './TableCommsBar';
import { TableParticles, type TableParticlesHandle } from './TableParticles';
import { UnoCard } from './UnoCard';

interface UnoTableProps {
  matchState: UnoMatchState;
  localId: string;
  muted: boolean;
  chatMessages: TableChatMessage[];
  speakingIds: string[];
  voiceJoined: boolean;
  micMuted: boolean;
  deafened: boolean;
  voiceStatusMsg: string | null;
  onAction: (action: UnoAction) => void;
  onToggleMute: () => void;
  onLeaveMatch: () => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMic: () => void;
  onToggleDeafen: () => void;
  onSendChat: (text: string) => void;
}

const SUIT_LIST: ActiveSuitColor[] = ['red', 'blue', 'green', 'yellow'];

export function UnoTable({
  matchState,
  localId,
  muted,
  chatMessages,
  speakingIds,
  voiceJoined,
  micMuted,
  deafened,
  voiceStatusMsg,
  onAction,
  onToggleMute,
  onLeaveMatch,
  onJoinVoice,
  onLeaveVoice,
  onToggleMic,
  onToggleDeafen,
  onSendChat
}: UnoTableProps) {
  const particlesRef = useRef<TableParticlesHandle | null>(null);
  const [shaking, setShaking] = useState(false);
  const [pendingCard, setPendingCard] = useState<UnoCardModel | null>(null);
  const [pendingColor, setPendingColor] = useState<ActiveSuitColor | null>(null);
  const lastSeqPlayedRef = useRef<number>(1);

  const localPlayer = matchState.players[localId];
  const activeSeatId = matchState.seatOrder[matchState.currentTurnIndex];
  const isMyTurn = matchState.phase === 'active' && activeSeatId === localId;
  const activeSuit = UNO_SUIT_META[matchState.activeColor];

  // Order opponents around local player: Left -> Top -> Right
  const { opponents, seatSlots, seatCoords } = useMemo(() => {
    const order = matchState.seatOrder;
    const myIdx = Math.max(0, order.indexOf(localId));
    const rotated: string[] = [];
    for (let i = 1; i < order.length; i++) {
      rotated.push(order[(myIdx + i) % order.length]);
    }
    const slots: Array<{ id: string; slot: 'left' | 'top' | 'right' }> = [];
    const coords: Record<string, SeatScreenPoint> = {
      [localId]: { xPct: 50, yPct: 84 }
    };
    if (rotated.length === 1) {
      slots.push({ id: rotated[0], slot: 'top' });
      coords[rotated[0]] = { xPct: 50, yPct: 16 };
    } else if (rotated.length === 2) {
      slots.push({ id: rotated[0], slot: 'left' });
      slots.push({ id: rotated[1], slot: 'right' });
      coords[rotated[0]] = { xPct: 16, yPct: 38 };
      coords[rotated[1]] = { xPct: 84, yPct: 38 };
    } else if (rotated.length >= 3) {
      slots.push({ id: rotated[0], slot: 'left' });
      slots.push({ id: rotated[1], slot: 'top' });
      slots.push({ id: rotated[2], slot: 'right' });
      coords[rotated[0]] = { xPct: 14, yPct: 45 };
      coords[rotated[1]] = { xPct: 50, yPct: 15 };
      coords[rotated[2]] = { xPct: 86, yPct: 45 };
    }
    return { opponents: rotated, seatSlots: slots, seatCoords: coords };
  }, [matchState.seatOrder, localId]);

  // Recent speech bubbles per player (last 4.5s)
  const latestBubbles = useMemo(() => {
    const map: Record<string, string> = {};
    const now = Date.now();
    for (const m of chatMessages) {
      if (now - m.timestamp < 5000) {
        map[m.senderId] = m.text;
      }
    }
    return map;
  }, [chatMessages]);

  // Trigger audio + particle FX + screen shake cleanly when eventSeq advances
  useEffect(() => {
    const ev = matchState.lastEvent;
    if (!ev || ev.seq <= lastSeqPlayedRef.current) return;
    lastSeqPlayedRef.current = ev.seq;

    const triggerShake = () => {
      setShaking(false);
      requestAnimationFrame(() => setShaking(true));
      window.setTimeout(() => setShaking(false), 480);
    };

    const suitColorHex = ev.chosenColor ? UNO_SUIT_META[ev.chosenColor].hex : '#F59E0B';

    if (ev.kind === 'card_played') {
      if (ev.card?.color === 'wild') unoSound.playWildChord();
      else unoSound.playCardSnap();
      particlesRef.current?.burst(0.54, 0.48, suitColorHex, (ev.count ?? 0) >= 3 ? 34 : 18);
      if ((ev.count ?? 0) >= 4) triggerShake();
    } else if (ev.kind === 'cards_drawn') {
      unoSound.playDrawTick(0);
    } else if (ev.kind === 'penalty_barrage' || ev.kind === 'uno_caught') {
      const n = Math.min(8, Math.max(2, ev.count ?? 2));
      for (let i = 0; i < n; i++) {
        window.setTimeout(() => unoSound.playDrawTick(i), i * 85);
      }
      if (ev.kind === 'uno_caught') unoSound.playCatchAlarm();
      triggerShake();
      const pt = ev.targetId && seatCoords[ev.targetId] ? seatCoords[ev.targetId] : { xPct: 50, yPct: 50 };
      window.setTimeout(() => {
        particlesRef.current?.burst(pt.xPct / 100, pt.yPct / 100, '#E11D48', 36);
      }, 280);
    } else if (ev.kind === 'skipped') {
      unoSound.playSkipBuzz();
      const pt = ev.targetId && seatCoords[ev.targetId] ? seatCoords[ev.targetId] : { xPct: 50, yPct: 50 };
      particlesRef.current?.burst(pt.xPct / 100, pt.yPct / 100, '#E11D48', 24);
    } else if (ev.kind === 'reversed') {
      unoSound.playReverseSweep();
      particlesRef.current?.burst(0.5, 0.48, suitColorHex, 26);
    } else if (ev.kind === 'swap_hands') {
      unoSound.playWildChord();
      triggerShake();
      particlesRef.current?.burst(0.5, 0.48, '#10B981', 30);
    } else if (ev.kind === 'duel_clash') {
      unoSound.playDuelClang();
      triggerShake();
      particlesRef.current?.burst(0.5, 0.35, '#F59E0B', 38);
    } else if (ev.kind === 'silenced') {
      unoSound.playSilenceLock();
      const pt = ev.targetId && seatCoords[ev.targetId] ? seatCoords[ev.targetId] : { xPct: 50, yPct: 50 };
      particlesRef.current?.burst(pt.xPct / 100, pt.yPct / 100, '#E11D48', 22);
    } else if (ev.kind === 'uno_called') {
      unoSound.playUnoShout();
      const pt = seatCoords[ev.actorId] ?? { xPct: 50, yPct: 80 };
      particlesRef.current?.burst(pt.xPct / 100, pt.yPct / 100, '#F59E0B', 34);
    } else if (ev.kind === 'round_won') {
      unoSound.playVictoryFanfare();
      particlesRef.current?.burst(0.5, 0.45, '#F59E0B', 55);
    }
  }, [matchState.lastEvent, seatCoords]);

  // Clear pending modals whenever turn ends
  useEffect(() => {
    if (!isMyTurn) {
      setPendingCard(null);
      setPendingColor(null);
    }
  }, [isMyTurn]);

  if (!localPlayer) return null;

  const playableIds = new Set(
    isMyTurn ? localPlayer.hand.filter((c) => canPlayCard(matchState, c)).map((c) => c.id) : []
  );

  const handleCardClick = (card: UnoCardModel) => {
    if (!isMyTurn || !playableIds.has(card.id)) return;
    unoSound.unlock();

    const needsColor = card.color === 'wild';
    const needsTarget =
      isTargetCard(card.value) ||
      (matchState.rules.sevenZeroSwap && card.value === '7');

    if (needsColor || (needsTarget && opponents.length > 1)) {
      setPendingCard(card);
      setPendingColor(needsColor ? null : (card.color as ActiveSuitColor));
      return;
    }

    onAction({
      type: 'play_card',
      playerId: localId,
      cardId: card.id,
      targetPlayerId: needsTarget ? opponents[0] : undefined
    });
  };

  const recentDiscard = matchState.discardPile.slice(-3);
  const canCallUno =
    matchState.phase === 'active' &&
    !localPlayer.calledUno &&
    ((isMyTurn && localPlayer.hand.length === 2) ||
      matchState.unoVulnerablePlayerId === localId);
  const canCatchUno =
    matchState.phase === 'active' &&
    Boolean(matchState.unoVulnerablePlayerId && matchState.unoVulnerablePlayerId !== localId);

  const renderOpponentSeat = (seatId: string, slot: 'left' | 'top' | 'right') => {
    const p: UnoPlayerState | undefined = matchState.players[seatId];
    if (!p) return null;
    const isActive = activeSeatId === p.id && matchState.phase === 'active';
    const isSpeaking = speakingIds.includes(p.id);
    const palette = SUIT_PALETTES[p.avatarColor] ?? SUIT_PALETTES.teal;
    const fanBackCount = Math.min(7, p.cardCount);
    const posStyle: Record<string, string | number> =
      slot === 'top'
        ? { top: 64, left: '50%', transform: 'translateX(-50%)' }
        : slot === 'left'
        ? { top: '34%', left: 16 }
        : { top: '34%', right: 16 };

    return (
      <div
        key={p.id}
        style={{
          position: 'fixed',
          zIndex: 18,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          ...posStyle
        }}
      >
        {latestBubbles[p.id] && (
          <motion.div
            initial={{ scale: 0.7, opacity: 0, y: 6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="royale-panel font-mono"
            style={{
              padding: '5px 10px',
              borderRadius: 999,
              fontSize: 11,
              color: '#FDE68A',
              borderColor: palette.hex,
              maxWidth: 170,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {latestBubbles[p.id]}
          </motion.div>
        )}

        <motion.div
          animate={{
            scale: isActive ? 1.06 : 1,
            boxShadow: isSpeaking
              ? '0 0 26px rgba(16, 185, 129, 0.75)'
              : isActive
              ? `0 0 24px ${activeSuit.hex}66`
              : p.cardCount === 1
              ? '0 0 24px rgba(245, 158, 11, 0.7)'
              : '0 8px 20px rgba(0,0,0,0.45)'
          }}
          className="royale-panel"
          style={{
            padding: '8px 14px',
            borderRadius: 12,
            borderColor: isSpeaking
              ? '#10B981'
              : isActive
              ? activeSuit.hex
              : p.cardCount === 1
              ? '#F59E0B'
              : 'var(--border-steel)',
            minWidth: 138,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: palette.hex
                }}
              />
              <span className="font-display" style={{ fontSize: 13, fontWeight: 700, color: '#F8FAFC' }}>
                {p.codename}
              </span>
              {isSpeaking && <Mic size={12} color="#10B981" />}
              {p.silencedRounds > 0 && <VolumeX size={12} color="#E11D48" />}
            </div>
            <div className="font-mono" style={{ fontSize: 9, color: '#94A3B8', marginTop: 2 }}>
              LVL {p.level} {p.isBot ? '• AI' : '• LIVE'}
              {p.calledUno && p.cardCount === 1 && (
                <span style={{ color: '#F59E0B', fontWeight: 700 }}> • UNO!</span>
              )}
            </div>
          </div>

          <div
            className="font-display"
            style={{
              minWidth: 30,
              height: 30,
              borderRadius: 8,
              background: p.cardCount <= 2 ? 'rgba(225, 29, 72, 0.25)' : '#080C10',
              border: `1px solid ${p.cardCount <= 2 ? '#E11D48' : 'var(--border-steel)'}`,
              display: 'grid',
              placeItems: 'center',
              fontSize: 15,
              fontWeight: 700,
              color: p.cardCount <= 2 ? '#FDA4AF' : '#F8FAFC'
            }}
          >
            {p.cardCount}
          </div>
        </motion.div>

        {/* Mini fanned opponent card backs */}
        <div style={{ display: 'flex', justifyContent: 'center', height: 42 }}>
          {Array.from({ length: fanBackCount }).map((_, idx) => {
            const offset = (idx - (fanBackCount - 1) / 2) * 14;
            const rot = (idx - (fanBackCount - 1) / 2) * 7;
            return (
              <div
                key={idx}
                style={{
                  marginLeft: idx === 0 ? 0 : -24,
                  transform: `translateY(${Math.abs(offset) * 0.08}px)`
                }}
              >
                <UnoCard faceDown cardBack={matchState.rules.cardBack} size="xs" tiltDeg={rot} />
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`felt-table-bg ${shaking ? 'animate-table-shake' : ''}`}
      style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}
    >
      <TableParticles ref={particlesRef} accentHex={activeSuit.hex} />

      {/* Action Missiles, Swap Arcs, Sword Duel & UNO Banners */}
      <ActionBurstOverlay
        event={matchState.lastEvent}
        players={matchState.players}
        seatCoords={seatCoords}
        cardBack={matchState.rules.cardBack}
      />

      {/* Top HUD Bar */}
      <header
        style={{
          position: 'fixed',
          top: 12,
          left: 16,
          right: 16,
          zIndex: 35,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pointerEvents: 'none'
        }}
      >
        <div
          className="royale-panel"
          style={{
            padding: '7px 14px',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            pointerEvents: 'auto'
          }}
        >
          <Crown size={16} color="#F59E0B" />
          <span className="font-display" style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.08em' }}>
            {matchState.rules.deckMode === 'chaos' ? 'ROYALE CHAOS' : 'CLASSIC UNO'}
          </span>
          {matchState.roomCode && (
            <span className="font-mono" style={{ fontSize: 11, color: '#34D399' }}>
              • ROOM {matchState.roomCode}
            </span>
          )}
        </div>

        {/* Turn Status + Countdown */}
        <div
          className="royale-panel font-mono"
          style={{
            padding: '7px 14px',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            borderColor: isMyTurn ? '#F59E0B' : activeSuit.hex,
            pointerEvents: 'auto'
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: activeSuit.hex,
              boxShadow: `0 0 10px ${activeSuit.hex}`
            }}
          />
          <span style={{ fontSize: 12, fontWeight: 700, color: isMyTurn ? '#FDE68A' : '#E2E8F0' }}>
            {isMyTurn ? 'YOUR TURN' : `${matchState.players[activeSeatId]?.codename ?? 'AGENT'} TURN`}
          </span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: matchState.turnTimerRemaining <= 6 ? '#FB7185' : '#94A3B8'
            }}
          >
            {Math.ceil(matchState.turnTimerRemaining)}s
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
          <button
            type="button"
            onClick={onToggleMute}
            className="royale-panel"
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: muted ? '#FB7185' : '#34D399'
            }}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <button
            type="button"
            onClick={onLeaveMatch}
            className="royale-panel"
            title="Leave Match"
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: '#94A3B8'
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Opponent Seats */}
      {seatSlots.map((s) => renderOpponentSeat(s.id, s.slot))}

      {/* Center Baize Arena: Rotating Direction Ring + Deck + Discard Pile */}
      <div
        style={{
          position: 'fixed',
          top: '47%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 15,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14
        }}
      >
        {/* Rotating Orbital Ring */}
        <motion.div
          animate={{ rotate: matchState.direction === 1 ? [0, 360] : [360, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
          style={{
            position: 'absolute',
            width: 315,
            height: 315,
            borderRadius: '50%',
            border: `2px dashed ${activeSuit.hex}55`,
            boxShadow: `0 0 60px ${activeSuit.hex}1F, inset 0 0 40px ${activeSuit.hex}18`,
            pointerEvents: 'none',
            top: '50%',
            left: '50%',
            marginTop: -157.5,
            marginLeft: -157.5
          }}
        />

        {/* Active Stack Penalty Danger Counter */}
        {matchState.pendingDrawCount > 0 && (
          <motion.div
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ duration: 0.7, repeat: Infinity }}
            className="btn-crimson font-display"
            style={{
              padding: '6px 16px',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              zIndex: 4
            }}
          >
            <AlertTriangle size={15} />
            INCOMING PENALTY: +{matchState.pendingDrawCount}
          </motion.div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 28, position: 'relative' }}>
          {/* Draw Deck */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ position: 'relative' }}>
              <UnoCard
                faceDown
                cardBack={matchState.rules.cardBack}
                size="lg"
                onClick={
                  isMyTurn && !matchState.lastDrawnPlayableCardId
                    ? () => {
                        unoSound.unlock();
                        onAction({ type: 'draw_card', playerId: localId });
                      }
                    : undefined
                }
              />
              {isMyTurn && !matchState.lastDrawnPlayableCardId && (
                <div
                  className="font-mono"
                  style={{
                    position: 'absolute',
                    bottom: -10,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: matchState.pendingDrawCount > 0 ? '#E11D48' : '#10B981',
                    color: matchState.pendingDrawCount > 0 ? '#FFF' : '#051B14',
                    fontSize: 10,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
                  }}
                >
                  {matchState.pendingDrawCount > 0
                    ? `ABSORB +${matchState.pendingDrawCount}`
                    : playableIds.size === 0
                    ? 'DRAW CARD'
                    : 'DRAW'}
                </div>
              )}
            </div>
            <span className="font-mono" style={{ fontSize: 10, color: '#94A3B8', marginTop: 4 }}>
              DECK ({matchState.drawPile.length})
            </span>
          </div>

          {/* Direction Badge */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <motion.div
              animate={{ scaleX: matchState.direction }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                background: '#080C10CC',
                border: `1.5px solid ${activeSuit.hex}`,
                display: 'grid',
                placeItems: 'center',
                color: activeSuit.rimHex
              }}
            >
              <RefreshCw size={17} />
            </motion.div>
            <span className="font-mono" style={{ fontSize: 9, color: activeSuit.rimHex, fontWeight: 700 }}>
              {activeSuit.name}
            </span>
          </div>

          {/* Discard Pile */}
          <div style={{ position: 'relative', width: 102, height: 150 }}>
            <AnimatePresence>
              {recentDiscard.map((card, idx) => (
                <div
                  key={card.id}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: idx + 1
                  }}
                >
                  <UnoCard
                    card={card}
                    size="lg"
                    tiltDeg={(idx - 1) * 5 - 3}
                  />
                </div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Keep & Pass prompt after drawing 1 playable card */}
        {isMyTurn && matchState.lastDrawnPlayableCardId && (
          <motion.button
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            type="button"
            onClick={() => onAction({ type: 'pass_turn', playerId: localId })}
            className="royale-panel font-display"
            style={{
              padding: '7px 16px',
              borderRadius: 999,
              borderColor: '#F59E0B',
              color: '#FDE68A',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            KEEP DRAWN CARD & PASS TURN
          </motion.button>
        )}
      </div>

      {/* Center Last Event Ticker */}
      {matchState.lastEvent && (
        <div
          className="font-mono"
          style={{
            position: 'fixed',
            top: '67%',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 14,
            padding: '4px 12px',
            borderRadius: 999,
            background: 'rgba(8, 12, 16, 0.78)',
            border: '1px solid var(--border-steel)',
            color: '#CBD5E1',
            fontSize: 11,
            whiteSpace: 'nowrap',
            maxWidth: '90vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {matchState.lastEvent.message}
        </div>
      )}

      {/* Right Action Buttons: UNO! & CATCH! */}
      <div
        style={{
          position: 'fixed',
          bottom: 18,
          right: 18,
          zIndex: 42,
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        {canCatchUno && (
          <motion.button
            initial={{ scale: 0.7 }}
            animate={{ scale: [1, 1.09, 1] }}
            transition={{ duration: 0.65, repeat: Infinity }}
            type="button"
            onClick={() => {
              unoSound.unlock();
              onAction({ type: 'catch_uno', catcherId: localId });
            }}
            className="btn-crimson font-display"
            style={{
              padding: '12px 18px',
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 7
            }}
          >
            <ShieldAlert size={18} />
            CATCH UNO! (+2)
          </motion.button>
        )}

        <motion.button
          type="button"
          disabled={!canCallUno}
          whileTap={canCallUno ? { scale: 0.92 } : undefined}
          animate={canCallUno ? { scale: [1, 1.08, 1] } : undefined}
          transition={{ duration: 0.7, repeat: canCallUno ? Infinity : 0 }}
          onClick={() => {
            if (!canCallUno) return;
            unoSound.unlock();
            onAction({ type: 'call_uno', playerId: localId });
          }}
          className={canCallUno ? 'btn-gold font-display' : 'royale-panel font-display'}
          style={{
            padding: '13px 22px',
            borderRadius: 14,
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: '0.08em',
            cursor: canCallUno ? 'pointer' : 'default',
            opacity: canCallUno ? 1 : 0.42,
            color: canCallUno ? '#090D12' : '#94A3B8',
            display: 'flex',
            alignItems: 'center',
            gap: 7
          }}
        >
          <Sparkles size={18} />
          UNO!
        </motion.button>
      </div>

      {/* Bottom Fanned Player Hand */}
      <div
        style={{
          position: 'fixed',
          bottom: 14,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 30,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          maxWidth: 'calc(100vw - 260px)'
        }}
      >
        {latestBubbles[localId] && (
          <div
            className="royale-panel font-mono"
            style={{ padding: '4px 10px', borderRadius: 999, fontSize: 11, color: '#34D399' }}
          >
            {latestBubbles[localId]}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            overflowX: 'auto',
            padding: '22px 18px 6px',
            maxWidth: '100%'
          }}
        >
          {localPlayer.hand.map((card, idx) => {
            const total = localPlayer.hand.length;
            const centerOffset = idx - (total - 1) / 2;
            const tilt = total > 1 ? centerOffset * Math.min(3.5, 22 / total) : 0;
            const overlap = total > 9 ? -34 : total > 6 ? -24 : -14;
            const playable = playableIds.has(card.id);
            return (
              <div
                key={card.id}
                style={{
                  marginLeft: idx === 0 ? 0 : overlap,
                  transform: `translateY(${Math.abs(centerOffset) * 2.2}px)`,
                  zIndex: idx + 1
                }}
              >
                <UnoCard
                  card={card}
                  size="md"
                  playable={playable}
                  dimmed={isMyTurn && !playable}
                  tiltDeg={tilt}
                  onClick={() => handleCardClick(card)}
                />
              </div>
            );
          })}
        </div>

        <div className="font-mono" style={{ fontSize: 10, color: '#94A3B8', display: 'flex', gap: 10 }}>
          <span style={{ color: SUIT_PALETTES[localPlayer.avatarColor]?.hex ?? '#F59E0B', fontWeight: 700 }}>
            {localPlayer.codename} (LVL {localPlayer.level})
          </span>
          <span>• {localPlayer.hand.length} CARDS</span>
          {speakingIds.includes(localId) && <span style={{ color: '#10B981' }}>• MIC LIVE</span>}
          {localPlayer.silencedRounds > 0 && <span style={{ color: '#E11D48' }}>• SILENCED</span>}
        </div>
      </div>

      {/* Wild Color & Target Picker Modal */}
      {pendingCard && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(6, 9, 13, 0.8)',
            display: 'grid',
            placeItems: 'center',
            padding: 16
          }}
        >
          <motion.div
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="royale-panel"
            style={{
              width: '100%',
              maxWidth: 400,
              borderRadius: 16,
              padding: 22,
              textAlign: 'center',
              borderColor: '#F59E0B'
            }}
          >
            {!pendingColor ? (
              <>
                <div className="font-display" style={{ fontSize: 20, fontWeight: 700, marginBottom: 14 }}>
                  SELECT ACTIVE SUIT COLOR
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {SUIT_LIST.map((suit) => {
                    const meta = UNO_SUIT_META[suit];
                    const needsTarget =
                      isTargetCard(pendingCard.value) ||
                      (matchState.rules.sevenZeroSwap && pendingCard.value === '7');
                    return (
                      <button
                        key={suit}
                        type="button"
                        onClick={() => {
                          if (needsTarget && opponents.length > 1) {
                            setPendingColor(suit);
                          } else {
                            onAction({
                              type: 'play_card',
                              playerId: localId,
                              cardId: pendingCard.id,
                              chosenColor: suit,
                              targetPlayerId: needsTarget ? opponents[0] : undefined
                            });
                            setPendingCard(null);
                            setPendingColor(null);
                          }
                        }}
                        className="font-display"
                        style={{
                          height: 68,
                          borderRadius: 12,
                          border: `2px solid ${meta.rimHex}`,
                          background: meta.hex,
                          color: '#FFFFFF',
                          fontSize: 16,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {meta.name}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="font-display" style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>
                  CHOOSE TARGET AGENT
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {opponents.map((oppId) => {
                    const opp = matchState.players[oppId];
                    if (!opp) return null;
                    return (
                      <button
                        key={opp.id}
                        type="button"
                        onClick={() => {
                          onAction({
                            type: 'play_card',
                            playerId: localId,
                            cardId: pendingCard.id,
                            chosenColor: pendingColor,
                            targetPlayerId: opp.id
                          });
                          setPendingCard(null);
                          setPendingColor(null);
                        }}
                        className="royale-panel font-display"
                        style={{
                          padding: '12px 14px',
                          borderRadius: 10,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          color: '#F8FAFC',
                          cursor: 'pointer'
                        }}
                      >
                        <span style={{ fontWeight: 700 }}>{opp.codename}</span>
                        <span className="font-mono" style={{ fontSize: 12, color: '#F59E0B' }}>
                          {opp.cardCount} CARDS
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setPendingCard(null);
                setPendingColor(null);
              }}
              className="font-mono"
              style={{
                marginTop: 14,
                background: 'transparent',
                border: 'none',
                color: '#94A3B8',
                fontSize: 12,
                cursor: 'pointer'
              }}
            >
              CANCEL
            </button>
          </motion.div>
        </div>
      )}

      {/* Table Text Chat + WebRTC Live Voice Dock */}
      <TableCommsBar
        messages={chatMessages}
        isMultiplayer={matchState.mode === 'squad'}
        isSilenced={localPlayer.silencedRounds > 0}
        voiceJoined={voiceJoined}
        micMuted={micMuted}
        deafened={deafened}
        voiceStatusMsg={voiceStatusMsg}
        onJoinVoice={onJoinVoice}
        onLeaveVoice={onLeaveVoice}
        onToggleMic={onToggleMic}
        onToggleDeafen={onToggleDeafen}
        onSendChat={onSendChat}
      />
    </div>
  );
}
