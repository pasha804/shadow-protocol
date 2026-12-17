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
import { canPlayCard, isTargetCard, shouldShowPlayableHints } from '../../engine/unoRules';
import type { WorldChatMessage } from '../../network/worldChat';
import {
  SUIT_PALETTES,
  UNO_SUIT_META,
  type ActiveSuitColor,
  type UnoAction,
  type UnoCard as UnoCardModel,
  type UnoMatchState,
  type UnoPlayerState
} from '../../types/uno';
import { useViewport } from '../hooks/useViewport';
import { ActionBurstOverlay, type SeatScreenPoint } from './ActionBurstOverlay';
import { AgentAvatar } from './ProfileModal';
import { TableCommsBar, type TableChatMessage } from './TableCommsBar';
import { TableParticles, type TableParticlesHandle } from './TableParticles';
import { UnoCard } from './UnoCard';

interface UnoTableProps {
  matchState: UnoMatchState;
  localId: string;
  muted: boolean;
  hintsDisabled?: boolean;
  chatMessages: TableChatMessage[];
  worldMessages: WorldChatMessage[];
  onlineCount: number;
  speakingIds: string[];
  voiceJoined: boolean;
  micMuted: boolean;
  deafened: boolean;
  voiceStatusMsg: string | null;
  onAction: (action: UnoAction) => void;
  onToggleMute: () => void;
  onToggleHints?: () => void;
  onLeaveMatch: () => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMic: () => void;
  onToggleDeafen: () => void;
  onSendChat: (text: string) => void;
  onSendWorldChat: (text: string) => void;
}

const SUIT_LIST: ActiveSuitColor[] = ['red', 'blue', 'green', 'yellow'];

export function UnoTable({
  matchState,
  localId,
  muted,
  hintsDisabled,
  chatMessages,
  worldMessages,
  onlineCount,
  speakingIds,
  voiceJoined,
  micMuted,
  deafened,
  voiceStatusMsg,
  onAction,
  onToggleMute,
  onToggleHints,
  onLeaveMatch,
  onJoinVoice,
  onLeaveVoice,
  onToggleMic,
  onToggleDeafen,
  onSendChat,
  onSendWorldChat
}: UnoTableProps) {
  const { isMobile, width: viewportWidth } = useViewport();
  const particlesRef = useRef<TableParticlesHandle | null>(null);
  const [shaking, setShaking] = useState(false);
  const [pendingCard, setPendingCard] = useState<UnoCardModel | null>(null);
  const [pendingColor, setPendingColor] = useState<ActiveSuitColor | null>(null);
  const [invalidCardId, setInvalidCardId] = useState<string | null>(null);
  const [invalidNotice, setInvalidNotice] = useState<string | null>(null);
  const lastSeqPlayedRef = useRef<number>(1);

  const localPlayer = matchState.players[localId];
  const activeSeatId = matchState.seatOrder[matchState.currentTurnIndex];
  const isMyTurn = matchState.phase === 'active' && activeSeatId === localId;
  const activeSuit = UNO_SUIT_META[matchState.activeColor];

  const { opponents, seatSlots, seatCoords } = useMemo(() => {
    const order = matchState.seatOrder;
    const myIdx = Math.max(0, order.indexOf(localId));
    const rotated: string[] = [];
    for (let i = 1; i < order.length; i++) {
      rotated.push(order[(myIdx + i) % order.length]);
    }
    const slots: Array<{ id: string; slot: 'left' | 'top' | 'right' }> = [];
    const coords: Record<string, SeatScreenPoint> = {
      [localId]: { xPct: 50, yPct: isMobile ? 86 : 84 }
    };

    if (isMobile) {
      const count = rotated.length;
      rotated.forEach((id, idx) => {
        slots.push({ id, slot: idx === 0 ? 'left' : idx === 1 ? 'top' : 'right' });
        const xPct = count === 1 ? 50 : count === 2 ? (idx === 0 ? 28 : 72) : idx === 0 ? 18 : idx === 1 ? 50 : 82;
        coords[id] = { xPct, yPct: 14 };
      });
    } else if (rotated.length === 1) {
      slots.push({ id: rotated[0], slot: 'top' });
      coords[rotated[0]] = { xPct: 50, yPct: 14 };
    } else if (rotated.length === 2) {
      slots.push({ id: rotated[0], slot: 'left' });
      slots.push({ id: rotated[1], slot: 'right' });
      coords[rotated[0]] = { xPct: 12, yPct: 44 };
      coords[rotated[1]] = { xPct: 88, yPct: 44 };
    } else if (rotated.length >= 3) {
      slots.push({ id: rotated[0], slot: 'left' });
      slots.push({ id: rotated[1], slot: 'top' });
      slots.push({ id: rotated[2], slot: 'right' });
      coords[rotated[0]] = { xPct: 12, yPct: 44 };
      coords[rotated[1]] = { xPct: 50, yPct: 14 };
      coords[rotated[2]] = { xPct: 88, yPct: 44 };
    }
    return { opponents: rotated, seatSlots: slots, seatCoords: coords };
  }, [matchState.seatOrder, localId, isMobile]);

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

  useEffect(() => {
    const ev = matchState.lastEvent;
    if (!ev || ev.seq <= lastSeqPlayedRef.current) return;
    lastSeqPlayedRef.current = ev.seq;

    const triggerShake = () => {
      setShaking(false);
      requestAnimationFrame(() => setShaking(true));
      window.setTimeout(() => setShaking(false), 480);
    };

    const suitColorHex = ev.chosenColor ? UNO_SUIT_META[ev.chosenColor].hex : '#E5B95C';

    if (ev.kind === 'card_played') {
      if (ev.card?.color === 'wild') unoSound.playWildChord();
      else unoSound.playCardSnap();
      particlesRef.current?.burst(0.54, 0.46, suitColorHex, (ev.count ?? 0) >= 3 ? 34 : 18);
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
      particlesRef.current?.burst(0.5, 0.46, suitColorHex, 26);
    } else if (ev.kind === 'swap_hands') {
      unoSound.playWildChord();
      triggerShake();
      particlesRef.current?.burst(0.5, 0.46, '#10B981', 30);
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

  useEffect(() => {
    if (!isMyTurn) {
      setPendingCard(null);
      setPendingColor(null);
    }
  }, [isMyTurn]);

  if (!localPlayer) return null;

  const finishOrder = matchState.finishOrder ?? [];
  const localRankIdx = finishOrder.indexOf(localId);
  const localFinished = localRankIdx >= 0;
  const activeOpponents = opponents.filter((id) => !finishOrder.includes(id));

  const showHints = shouldShowPlayableHints(localPlayer.level, hintsDisabled);
  const playableIds = new Set(
    isMyTurn && !localFinished
      ? localPlayer.hand.filter((c) => canPlayCard(matchState, c)).map((c) => c.id)
      : []
  );

  const handleCardClick = (card: UnoCardModel) => {
    if (!isMyTurn || localFinished) return;
    unoSound.unlock();

    if (!playableIds.has(card.id)) {
      unoSound.playSkipBuzz();
      setInvalidCardId(card.id);
      setInvalidNotice(
        matchState.pendingDrawCount > 0
          ? `Stack a Draw card or tap DECK to absorb +${matchState.pendingDrawCount}!`
          : `Match ${activeSuit.name} or top card value — or tap DECK!`
      );
      window.setTimeout(() => setInvalidCardId((prev) => (prev === card.id ? null : prev)), 460);
      window.setTimeout(() => setInvalidNotice(null), 1900);
      return;
    }

    const needsColor = card.color === 'wild';
    const needsTarget =
      isTargetCard(card.value) ||
      (matchState.rules.sevenZeroSwap && card.value === '7');

    if (needsColor || (needsTarget && activeOpponents.length > 1)) {
      setPendingCard(card);
      setPendingColor(needsColor ? null : (card.color as ActiveSuitColor));
      return;
    }

    onAction({
      type: 'play_card',
      playerId: localId,
      cardId: card.id,
      targetPlayerId: needsTarget ? activeOpponents[0] : undefined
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

  const turnPct = Math.max(0, Math.min(1, matchState.turnTimerRemaining / Math.max(1, matchState.rules.turnTimeSec)));
  const activeSeatCoords = seatCoords[activeSeatId] ?? { xPct: 50, yPct: 50 };

  const renderMobileOpponentChip = (seatId: string) => {
    const p: UnoPlayerState | undefined = matchState.players[seatId];
    if (!p) return null;
    const rankIdx = finishOrder.indexOf(p.id);
    const isFinished = rankIdx >= 0;
    const isActive = !isFinished && activeSeatId === p.id && matchState.phase === 'active';
    const isSpeaking = speakingIds.includes(p.id);
    const palette = SUIT_PALETTES[p.avatarColor] ?? SUIT_PALETTES.teal;
    const shortName = p.codename.replace(/^BOT-/, '');

    return (
      <motion.div
        key={p.id}
        animate={{ scale: isActive ? 1.03 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 28 }}
        className="brass-frame"
        style={{
          padding: '5px 6px',
          borderRadius: 11,
          borderColor: isSpeaking
            ? '#10B981'
            : isActive
            ? activeSuit.hex
            : p.cardCount === 1
            ? '#F6CE6E'
            : 'rgba(229, 185, 92, 0.22)',
          boxShadow: isActive ? `0 0 14px ${activeSuit.hex}55` : '0 4px 10px rgba(0,0,0,0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
          minWidth: 0,
          position: 'relative'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <AgentAvatar
            avatarUrl={p.avatarUrl}
            codename={p.codename}
            colorHex={palette.hex}
            size={22}
          />
          <div style={{ minWidth: 0 }}>
            <div
              className="font-display"
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: '#FAF8F2',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {shortName}
            </div>
            <div
              className="font-mono"
              style={{
                fontSize: 8,
                color: isFinished ? '#F6CE6E' : isActive ? '#6EE7B7' : '#9CA3AF',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {isFinished ? `🏆 #${rankIdx + 1}` : isActive && p.isBot ? 'PLAYING...' : p.calledUno && p.cardCount === 1 ? 'UNO!' : `L${p.level}`}
            </div>
          </div>
        </div>

        <div
          className="font-display"
          style={{
            width: 22,
            height: 22,
            borderRadius: '50%',
            flexShrink: 0,
            background: isFinished
              ? 'rgba(229, 185, 92, 0.26)'
              : p.cardCount <= 2
              ? 'rgba(225, 29, 72, 0.38)'
              : 'rgba(6, 9, 13, 0.88)',
            border: `1.5px solid ${isFinished ? '#F6CE6E' : p.cardCount <= 2 ? '#FB7185' : 'rgba(229,185,92,0.45)'}`,
            display: 'grid',
            placeItems: 'center',
            fontSize: 11,
            fontWeight: 700,
            color: p.cardCount <= 2 && !isFinished ? '#FDA4AF' : '#FDE68A'
          }}
        >
          {isFinished ? `#${rankIdx + 1}` : p.cardCount}
        </div>
      </motion.div>
    );
  };

  const renderDesktopOpponentSeat = (seatId: string, slot: 'left' | 'top' | 'right') => {
    const p: UnoPlayerState | undefined = matchState.players[seatId];
    if (!p) return null;
    const rankIdx = finishOrder.indexOf(p.id);
    const isFinished = rankIdx >= 0;
    const isActive = !isFinished && activeSeatId === p.id && matchState.phase === 'active';
    const isSpeaking = speakingIds.includes(p.id);
    const palette = SUIT_PALETTES[p.avatarColor] ?? SUIT_PALETTES.teal;
    const fanBackCount = isFinished ? 0 : Math.min(7, p.cardCount);
    const ringRadius = 18;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringDashOffset = ringCirc * (1 - (isActive ? turnPct : 0));

    const posStyle: Record<string, string | number> =
      slot === 'top'
        ? { top: 62, left: '50%', transform: 'translateX(-50%)' }
        : slot === 'left'
        ? { top: '34%', left: 20 }
        : { top: '34%', right: 20 };

    return (
      <div
        key={p.id}
        style={{
          position: 'fixed',
          zIndex: 20,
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
            className="brass-frame font-mono"
            style={{
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 11,
              color: '#FDE68A',
              borderColor: palette.hex,
              maxWidth: 180,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {latestBubbles[p.id]}
          </motion.div>
        )}

        <motion.div
          animate={{ scale: isActive ? 1.05 : 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="brass-frame"
          style={{
            padding: '7px 14px 7px 9px',
            borderRadius: 999,
            boxShadow: isSpeaking
              ? '0 0 22px rgba(16, 185, 129, 0.7)'
              : isActive
              ? `0 0 22px ${activeSuit.hex}55, 0 10px 24px rgba(0,0,0,0.6)`
              : p.cardCount === 1
              ? '0 0 20px rgba(229, 185, 92, 0.65)'
              : '0 8px 20px rgba(0,0,0,0.55)',
            borderColor: isSpeaking
              ? '#10B981'
              : isActive
              ? activeSuit.hex
              : p.cardCount === 1
              ? '#E5B95C'
              : 'rgba(229, 185, 92, 0.22)',
            minWidth: 164,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div style={{ position: 'relative', width: 42, height: 42, display: 'grid', placeItems: 'center' }}>
              <svg width="42" height="42" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="21" cy="21" r={ringRadius} stroke="rgba(255,255,255,0.1)" strokeWidth="2.8" fill="rgba(6,9,13,0.85)" />
                {isActive && (
                  <circle
                    cx="21"
                    cy="21"
                    r={ringRadius}
                    stroke={matchState.turnTimerRemaining <= 6 ? '#FB7185' : activeSuit.hex}
                    strokeWidth="3"
                    fill="none"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringDashOffset}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                <AgentAvatar
                  avatarUrl={p.avatarUrl}
                  codename={p.codename}
                  colorHex={palette.hex}
                  size={30}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span className="font-display" style={{ fontSize: 13, fontWeight: 700, color: '#FAF8F2', letterSpacing: '0.04em' }}>
                  {p.codename}
                </span>
                {isSpeaking && <Mic size={12} color="#10B981" />}
                {p.silencedRounds > 0 && <VolumeX size={12} color="#E11D48" />}
              </div>
              <div className="font-mono" style={{ fontSize: 9.5, color: isFinished ? '#F6CE6E' : isActive && p.isBot ? '#6EE7B7' : '#9CA3AF' }}>
                {isFinished
                  ? `🏆 FINISHED #${rankIdx + 1}`
                  : isActive && p.isBot
                  ? 'THINKING...'
                  : `LVL ${p.level} ${p.isBot ? '• AI' : '• LIVE'}`}
                {!isFinished && p.calledUno && p.cardCount === 1 && (
                  <span style={{ color: '#F6CE6E', fontWeight: 700 }}> • UNO!</span>
                )}
              </div>
            </div>
          </div>

          <div
            className="font-display"
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              background: isFinished
                ? 'rgba(229, 185, 92, 0.28)'
                : p.cardCount <= 2
                ? 'rgba(190, 18, 60, 0.35)'
                : 'rgba(6, 9, 13, 0.85)',
              border: `1.5px solid ${
                isFinished ? '#F6CE6E' : p.cardCount <= 2 ? '#FB7185' : 'rgba(229,185,92,0.45)'
              }`,
              display: 'grid',
              placeItems: 'center',
              fontSize: isFinished ? 12 : 14,
              fontWeight: 700,
              color: isFinished ? '#FDE68A' : p.cardCount <= 2 ? '#FDA4AF' : '#FDE68A'
            }}
          >
            {isFinished ? `#${rankIdx + 1}` : p.cardCount}
          </div>
        </motion.div>

        <div style={{ display: 'flex', justifyContent: 'center', height: 46 }}>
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

  const centerArenaContent = (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isMobile ? 10 : 14
      }}
    >
      {/* Subtle Gold Etched Baize Crest */}
      <div
        className="font-crest"
        style={{
          position: 'absolute',
          fontSize: isMobile ? 34 : 48,
          fontWeight: 800,
          letterSpacing: '0.24em',
          color: 'rgba(229, 185, 92, 0.06)',
          pointerEvents: 'none',
          whiteSpace: 'nowrap'
        }}
      >
        ROYALE
      </div>

      {/* Active Color Halo Orbit */}
      <div
        className={matchState.direction === 1 ? 'animate-orbit-cw' : 'animate-orbit-ccw'}
        style={{
          position: 'absolute',
          width: isMobile ? 268 : 332,
          height: isMobile ? 186 : 234,
          borderRadius: '50%',
          border: `1.5px dashed ${activeSuit.hex}66`,
          boxShadow: `0 0 28px ${activeSuit.hex}20`,
          pointerEvents: 'none',
          top: '50%',
          left: '50%',
          marginTop: isMobile ? -93 : -117,
          marginLeft: isMobile ? -134 : -166
        }}
      />

      {/* Incoming Stack Penalty Warning Pill */}
      {matchState.pendingDrawCount > 0 && (
        <motion.div
          animate={{ scale: [1, 1.07, 1] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          className="btn-crimson font-display"
          style={{
            padding: isMobile ? '4px 12px' : '6px 16px',
            borderRadius: 999,
            fontSize: isMobile ? 11.5 : 13,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            zIndex: 4
          }}
        >
          <AlertTriangle size={14} />
          INCOMING PENALTY: +{matchState.pendingDrawCount}
        </motion.div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 18 : 32, position: 'relative' }}>
        {/* 3D Layered Physical Draw Deck */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
          <div style={{ position: 'relative' }}>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                transform: 'translate(-4px, 5px)',
                borderRadius: 11,
                background: '#CFC8B8',
                border: '1px solid #090D12',
                opacity: 0.72
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                transform: 'translate(-2px, 2.5px)',
                borderRadius: 11,
                background: '#E5DFD2',
                border: '1px solid #090D12',
                opacity: 0.9
              }}
            />
            <UnoCard
              faceDown
              cardBack={matchState.rules.cardBack}
              size={isMobile ? 'md' : 'lg'}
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
                style={{
                  position: 'absolute',
                  bottom: -10,
                  left: 0,
                  right: 0,
                  display: 'flex',
                  justifyContent: 'center',
                  pointerEvents: 'none'
                }}
              >
                <motion.div
                  animate={{ y: [0, -2, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                  className="font-mono"
                  style={{
                    padding: '2.5px 9px',
                    borderRadius: 999,
                    background: matchState.pendingDrawCount > 0 ? '#E11D48' : '#E5B95C',
                    color: matchState.pendingDrawCount > 0 ? '#FFF' : '#090D12',
                    fontSize: 9.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.65)'
                  }}
                >
                  {matchState.pendingDrawCount > 0
                    ? `TAKE +${matchState.pendingDrawCount}`
                    : showHints && playableIds.size === 0
                    ? 'TAP DRAW'
                    : 'DRAW'}
                </motion.div>
              </div>
            )}
          </div>
          <span className="font-mono" style={{ fontSize: 9.5, color: '#D1D5DB', marginTop: 4, textShadow: '0 1px 4px #000' }}>
            DECK ({matchState.drawPile.length})
          </span>
        </div>

        {/* Direction Compass & Active Suit Orb */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
          <motion.div
            animate={{ scaleX: matchState.direction }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            style={{
              width: isMobile ? 36 : 42,
              height: isMobile ? 36 : 42,
              borderRadius: '50%',
              background: 'rgba(6, 9, 13, 0.88)',
              border: `2px solid ${activeSuit.hex}`,
              boxShadow: `0 0 18px ${activeSuit.hex}66`,
              display: 'grid',
              placeItems: 'center',
              color: activeSuit.rimHex
            }}
          >
            <RefreshCw size={isMobile ? 15 : 18} />
          </motion.div>
          <span
            className="font-mono"
            style={{
              fontSize: 9,
              color: activeSuit.rimHex,
              fontWeight: 700,
              letterSpacing: '0.12em',
              textShadow: '0 1px 4px #000'
            }}
          >
            {activeSuit.name}
          </span>
        </div>

        {/* Discard Pile */}
        <div style={{ position: 'relative', width: isMobile ? 88 : 108, height: isMobile ? 128 : 156 }}>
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
                <UnoCard card={card} size={isMobile ? 'md' : 'lg'} tiltDeg={(idx - 1) * 5 - 2} />
              </div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Keep & Pass prompt after drawing a playable card */}
      {isMyTurn && matchState.lastDrawnPlayableCardId && (
        <motion.button
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          type="button"
          onClick={() => onAction({ type: 'pass_turn', playerId: localId })}
          className="brass-frame font-display"
          style={{
            padding: '6px 14px',
            borderRadius: 999,
            borderColor: '#E5B95C',
            color: '#FDE68A',
            fontSize: 11.5,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          KEEP DRAWN CARD & PASS
        </motion.button>
      )}

      {/* Live Action Feed Ticker */}
      {(invalidNotice || matchState.lastEvent) && (
        <div
          className="font-mono"
          style={{
            padding: '4px 12px',
            borderRadius: 999,
            background: invalidNotice ? 'rgba(190, 18, 60, 0.9)' : 'rgba(6, 9, 13, 0.82)',
            border: `1px solid ${invalidNotice ? '#FB7185' : 'rgba(229, 185, 92, 0.22)'}`,
            color: invalidNotice ? '#FFE4E6' : '#E5E7EB',
            fontSize: isMobile ? 10 : 11,
            whiteSpace: 'nowrap',
            maxWidth: '92vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          {invalidNotice ?? matchState.lastEvent?.message}
        </div>
      )}
    </div>
  );

  const mobileHandNeedsScroll = isMobile && localPlayer.hand.length > 9;
  const mobileDynamicOverlap = (() => {
    const count = localPlayer.hand.length;
    if (count <= 1) return 0;
    const avail = Math.max(280, viewportWidth - 28);
    const fitOverlap = Math.floor((avail - count * 64) / (count - 1));
    // Auto-fit up to 9 cards cleanly on screen; for 10+ cards cap overlap at -28px and allow smooth swipe
    return Math.max(-28, Math.min(-6, fitOverlap));
  })();

  const playerHandContent = localFinished && matchState.phase === 'active' ? (
    <div
      className="brass-frame"
      style={{
        padding: isMobile ? '10px 14px' : '14px 22px',
        borderRadius: 16,
        borderColor: '#E5B95C',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        margin: isMobile ? '0 12px' : '0 0 8px'
      }}
    >
      <div>
        <div className="font-crest" style={{ fontSize: isMobile ? 13.5 : 16, fontWeight: 800, color: '#F6CE6E' }}>
          🏆 YOU FINISHED #{localRankIdx + 1}!
        </div>
        <div className="font-mono" style={{ fontSize: 10, color: '#CBD5E1', marginTop: 2 }}>
          Rivals are battling for the next podium spots...
        </div>
      </div>
      {(matchState.mode === 'solo' || localPlayer.isHost) && (
        <button
          type="button"
          onClick={() => onAction({ type: 'finish_now' })}
          className="btn-gold font-display"
          style={{
            padding: '8px 12px',
            borderRadius: 10,
            fontSize: 11.5,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap'
          }}
        >
          SKIP TO PODIUM
        </button>
      )}
    </div>
  ) : (
    <div
      className="no-scrollbar"
      style={{
        display: 'flex',
        justifyContent: mobileHandNeedsScroll ? 'flex-start' : 'center',
        alignItems: 'flex-end',
        overflowX: 'auto',
        touchAction: 'pan-x',
        padding: isMobile ? '18px 14px 4px' : '28px 20px 6px',
        width: '100%'
      }}
    >
      {localPlayer.hand.map((card, idx) => {
        const count = localPlayer.hand.length;
        const centerOffset = idx - (count - 1) / 2;
        const angle = isMobile
          ? count > 1
            ? centerOffset * Math.min(1.1, 7 / count)
            : 0
          : count > 1
          ? centerOffset * Math.min(3.4, 22 / count)
          : 0;
        const overlap = isMobile
          ? mobileDynamicOverlap
          : count > 9
          ? -34
          : count > 6
          ? -24
          : -14;
        const playable = playableIds.has(card.id);
        return (
          <div
            key={card.id}
            style={{
              marginLeft: idx === 0 ? 0 : overlap,
              transform: `translateY(${Math.abs(centerOffset) * (isMobile ? 0.8 : 2.4)}px)`,
              zIndex: idx + 1,
              flexShrink: 0
            }}
          >
            <UnoCard
              card={card}
              size={isMobile ? 'sm' : 'md'}
              playable={showHints ? playable : false}
              interactive={isMyTurn}
              dimmed={showHints && isMyTurn && !playable}
              invalidShake={invalidCardId === card.id}
              tiltDeg={angle}
              onClick={() => handleCardClick(card)}
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className={shaking ? 'animate-table-shake' : undefined}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#040609',
        display: isMobile ? 'flex' : 'block',
        flexDirection: isMobile ? 'column' : undefined
      }}
    >
      {/* Overhead Sculpted Leather, Walnut & Emerald Felt Table Surface */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'url(/art/table-surface.webp)',
          backgroundSize: isMobile ? 'cover' : 'min(1320px, 98vw) auto',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center 47%',
          opacity: isMobile ? 0.82 : 1,
          pointerEvents: 'none'
        }}
      />

      {/* Dynamic Active-Seat Overhead Spotlight Cone */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle 340px at ${activeSeatCoords.xPct}% ${activeSeatCoords.yPct}%, ${activeSuit.hex}22 0%, transparent 72%)`,
          transition: 'background 0.45s ease',
          pointerEvents: 'none'
        }}
      />

      {/* Edge Dark Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse at 50% 48%, transparent 50%, rgba(4, 6, 9, 0.78) 100%)',
          pointerEvents: 'none'
        }}
      />

      <TableParticles ref={particlesRef} accentHex={activeSuit.hex} />

      <ActionBurstOverlay
        event={matchState.lastEvent}
        players={matchState.players}
        seatCoords={seatCoords}
        cardBack={matchState.rules.cardBack}
      />

      {/* ==================== TOP HUD ==================== */}
      <header
        style={{
          position: isMobile ? 'relative' : 'fixed',
          top: isMobile ? undefined : 12,
          left: isMobile ? undefined : 18,
          right: isMobile ? undefined : 18,
          zIndex: 35,
          padding: isMobile ? '8px 10px 4px' : 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 6,
          flexShrink: 0,
          pointerEvents: isMobile ? 'auto' : 'none'
        }}
      >
        <div
          className="brass-frame"
          style={{
            padding: isMobile ? '5px 9px' : '7px 15px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? 6 : 10,
            pointerEvents: 'auto'
          }}
        >
          <Crown size={isMobile ? 13 : 15} color="#F6CE6E" />
          {!isMobile && (
            <span className="font-crest" style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.09em', color: '#FAF8F2' }}>
              {matchState.rules.deckMode === 'chaos' ? 'ROYALE CHAOS' : 'CLASSIC UNO'}
            </span>
          )}
          {matchState.roomCode && (
            <span className="font-mono" style={{ fontSize: 10, color: '#6EE7B7' }}>
              {matchState.roomCode}
            </span>
          )}
          {localPlayer.level <= 2 && onToggleHints ? (
            <button
              type="button"
              onClick={onToggleHints}
              className="font-mono"
              title="Hints only exist for Levels 1–2; tap to toggle OFF anytime"
              style={{
                fontSize: isMobile ? 8.5 : 9.5,
                padding: '2px 7px',
                borderRadius: 999,
                cursor: 'pointer',
                background: showHints ? 'rgba(16,185,129,0.18)' : 'rgba(229,185,92,0.16)',
                color: showHints ? '#6EE7B7' : '#F6CE6E',
                border: `1px solid ${showHints ? 'rgba(16,185,129,0.45)' : 'rgba(229,185,92,0.4)'}`
              }}
            >
              {showHints ? (isMobile ? 'HINTS ON' : 'HINTS: ON (LVL 1-2)') : 'HINTS OFF'}
            </button>
          ) : (
            <span
              className="font-mono"
              style={{
                fontSize: isMobile ? 8.5 : 9.5,
                padding: '2px 7px',
                borderRadius: 999,
                background: 'rgba(229,185,92,0.16)',
                color: '#F6CE6E',
                border: '1px solid rgba(229,185,92,0.35)'
              }}
            >
              {isMobile ? 'PRO' : 'PRO • NO HINTS'}
            </span>
          )}
        </div>

        {/* Turn Status Pill */}
        <div
          className="brass-frame font-mono"
          style={{
            padding: isMobile ? '5px 10px' : '7px 16px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? 6 : 10,
            borderColor: isMyTurn ? '#F6CE6E' : activeSuit.hex,
            pointerEvents: 'auto'
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: activeSuit.hex,
              boxShadow: `0 0 10px ${activeSuit.hex}`,
              flexShrink: 0
            }}
          />
          <span style={{ fontSize: isMobile ? 10.5 : 12, fontWeight: 700, color: isMyTurn ? '#FDE68A' : '#E5E7EB', whiteSpace: 'nowrap' }}>
            {isMyTurn
              ? 'YOUR TURN'
              : `${(matchState.players[activeSeatId]?.codename ?? 'AGENT').replace(/^BOT-/, '')}`}
          </span>
          <span
            style={{
              fontSize: isMobile ? 10.5 : 12,
              fontWeight: 700,
              color: matchState.turnTimerRemaining <= 6 ? '#FB7185' : '#9CA3AF'
            }}
          >
            {Math.ceil(matchState.turnTimerRemaining)}s
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
          <button
            type="button"
            onClick={onToggleMute}
            className="velvet-glass"
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
            style={{
              width: isMobile ? 32 : 38,
              height: isMobile ? 32 : 38,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: muted ? '#FB7185' : '#6EE7B7'
            }}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            type="button"
            onClick={onLeaveMatch}
            className="velvet-glass"
            title="Leave Match"
            style={{
              width: isMobile ? 32 : 38,
              height: isMobile ? 32 : 38,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: '#9CA3AF'
            }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>

      {/* ==================== MOBILE VS DESKTOP BODY ==================== */}
      {isMobile ? (
        <>
          {/* Compact Top Horizontal Opponent Rail (ZERO overlap with Center Table) */}
          <div
            style={{
              position: 'relative',
              zIndex: 20,
              padding: '4px 10px',
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.max(1, opponents.length)}, minmax(0, 1fr))`,
              gap: 6,
              flexShrink: 0
            }}
          >
            {opponents.map((id) => renderMobileOpponentChip(id))}
          </div>

          {/* Unobstructed Center Baize Stage */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              zIndex: 15,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px 10px'
            }}
          >
            {centerArenaContent}
          </div>

          {/* Slim Thumb Action Strip Right Above Cards */}
          <div
            style={{
              position: 'relative',
              zIndex: 38,
              padding: '4px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexShrink: 0
            }}
          >
            <TableCommsBar
              inlineMode
              messages={chatMessages}
              worldMessages={worldMessages}
              onlineCount={onlineCount}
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
              onSendWorldChat={onSendWorldChat}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {canCatchUno && (
                <motion.button
                  initial={{ scale: 0.8 }}
                  animate={{ scale: [1, 1.08, 1] }}
                  transition={{ duration: 0.65, repeat: Infinity }}
                  type="button"
                  onClick={() => {
                    unoSound.unlock();
                    onAction({ type: 'catch_uno', catcherId: localId });
                  }}
                  className="btn-crimson font-display"
                  style={{
                    height: 34,
                    padding: '0 10px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <ShieldAlert size={13} /> CATCH!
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
                className={canCallUno ? 'btn-gold font-crest' : 'velvet-glass font-crest'}
                style={{
                  height: 36,
                  padding: '0 16px',
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  cursor: canCallUno ? 'pointer' : 'default',
                  opacity: canCallUno ? 1 : 0.45,
                  color: canCallUno ? '#090D12' : '#9CA3AF',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <Sparkles size={13} /> UNO!
              </motion.button>
            </div>
          </div>

          {/* 100% Full-Width Mobile Touch Hand */}
          <div
            style={{
              position: 'relative',
              zIndex: 30,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
              background: 'linear-gradient(180deg, transparent 0%, rgba(4, 6, 9, 0.85) 38%)'
            }}
          >
            {playerHandContent}
            <div className="font-mono" style={{ fontSize: 9.5, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <AgentAvatar
                avatarUrl={localPlayer.avatarUrl}
                codename={localPlayer.codename}
                colorHex={SUIT_PALETTES[localPlayer.avatarColor]?.hex ?? '#E5B95C'}
                size={18}
              />
              <span style={{ color: SUIT_PALETTES[localPlayer.avatarColor]?.hex ?? '#E5B95C', fontWeight: 700 }}>
                {localPlayer.codename}
              </span>
              <span>• {localPlayer.hand.length} CARDS</span>
              {mobileHandNeedsScroll && <span style={{ color: '#FDE68A' }}>• ◀ SWIPE ▶</span>}
              {speakingIds.includes(localId) && <span style={{ color: '#10B981' }}>• MIC</span>}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Desktop Opponent Seats */}
          {seatSlots.map((s) => renderDesktopOpponentSeat(s.id, s.slot))}

          {/* Desktop Center Baize Arena */}
          <div
            style={{
              position: 'fixed',
              top: '46%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 15
            }}
          >
            {centerArenaContent}
          </div>

          {/* Desktop Right Action Buttons: UNO! & CATCH! */}
          <div
            style={{
              position: 'fixed',
              bottom: 18,
              right: 20,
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
                  borderRadius: 999,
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
              className={canCallUno ? 'btn-gold font-crest' : 'velvet-glass font-crest'}
              style={{
                padding: '13px 24px',
                borderRadius: 999,
                fontSize: 17,
                fontWeight: 800,
                letterSpacing: '0.1em',
                cursor: canCallUno ? 'pointer' : 'default',
                opacity: canCallUno ? 1 : 0.45,
                color: canCallUno ? '#090D12' : '#9CA3AF',
                display: 'flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <Sparkles size={17} />
              UNO!
            </motion.button>
          </div>

          {/* Desktop Bottom Fanned Player Hand */}
          <div
            style={{
              position: 'fixed',
              bottom: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 30,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 5,
              maxWidth: 'calc(100vw - 320px)'
            }}
          >
            {latestBubbles[localId] && (
              <div
                className="brass-frame font-mono"
                style={{ padding: '4px 12px', borderRadius: 999, fontSize: 11, color: '#6EE7B7' }}
              >
                {latestBubbles[localId]}
              </div>
            )}

            {playerHandContent}

            <div className="font-mono" style={{ fontSize: 10, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 8 }}>
              <AgentAvatar
                avatarUrl={localPlayer.avatarUrl}
                codename={localPlayer.codename}
                colorHex={SUIT_PALETTES[localPlayer.avatarColor]?.hex ?? '#E5B95C'}
                size={22}
              />
              <span style={{ color: SUIT_PALETTES[localPlayer.avatarColor]?.hex ?? '#E5B95C', fontWeight: 700 }}>
                {localPlayer.codename} (LVL {localPlayer.level})
              </span>
              <span>• {localPlayer.hand.length} CARDS</span>
              {speakingIds.includes(localId) && <span style={{ color: '#10B981' }}>• MIC LIVE</span>}
              {localPlayer.silencedRounds > 0 && <span style={{ color: '#FB7185' }}>• SILENCED</span>}
            </div>
          </div>

          {/* Desktop Bottom-Left Voice + Table/World Chat Dock */}
          <TableCommsBar
            messages={chatMessages}
            worldMessages={worldMessages}
            onlineCount={onlineCount}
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
            onSendWorldChat={onSendWorldChat}
          />
        </>
      )}

      {/* Wild Color / Target Seat Picker Modal */}
      {pendingCard && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(4, 6, 9, 0.88)',
            display: 'grid',
            placeItems: 'center',
            padding: 16
          }}
        >
          <motion.div
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="brass-frame"
            style={{
              width: '100%',
              maxWidth: 400,
              borderRadius: 18,
              padding: 24,
              textAlign: 'center',
              borderColor: '#E5B95C'
            }}
          >
            {pendingColor ? (
              <>
                <div className="font-crest" style={{ fontSize: 20, fontWeight: 800, marginBottom: 14, color: '#F6CE6E' }}>
                  CHOOSE TARGET AGENT
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {activeOpponents.map((id) => {
                    const target = matchState.players[id];
                    if (!target) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onAction({
                            type: 'play_card',
                            playerId: localId,
                            cardId: pendingCard.id,
                            chosenColor: pendingColor,
                            targetPlayerId: target.id
                          });
                          setPendingCard(null);
                          setPendingColor(null);
                        }}
                        className="velvet-glass font-display"
                        style={{
                          padding: '12px 16px',
                          borderRadius: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          color: '#FAF8F2',
                          cursor: 'pointer'
                        }}
                      >
                        <span style={{ fontWeight: 700 }}>{target.codename}</span>
                        <span className="font-mono" style={{ fontSize: 12, color: '#F6CE6E' }}>
                          {target.cardCount} CARDS
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="font-crest" style={{ fontSize: 20, fontWeight: 800, marginBottom: 16, color: '#F6CE6E' }}>
                  SELECT ACTIVE SUIT
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {SUIT_LIST.map((col) => {
                    const meta = UNO_SUIT_META[col];
                    const needsTarget =
                      isTargetCard(pendingCard.value) ||
                      (matchState.rules.sevenZeroSwap && pendingCard.value === '7');
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          if (needsTarget && activeOpponents.length > 1) {
                            setPendingColor(col);
                          } else {
                            onAction({
                              type: 'play_card',
                              playerId: localId,
                              cardId: pendingCard.id,
                              chosenColor: col,
                              targetPlayerId: needsTarget ? activeOpponents[0] : undefined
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
            )}

            <button
              type="button"
              onClick={() => {
                setPendingCard(null);
                setPendingColor(null);
              }}
              className="font-mono"
              style={{
                marginTop: 16,
                background: 'transparent',
                border: 'none',
                color: '#9CA3AF',
                fontSize: 12,
                cursor: 'pointer'
              }}
            >
              CANCEL
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
