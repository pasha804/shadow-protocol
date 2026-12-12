import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Eye,
  Hand,
  LogOut,
  MessageSquare,
  Radar,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wind,
  Zap
} from 'lucide-react';
import { FACILITY_MAP, getRoomDisplayName } from '../../engine/mapData';
import type { NearbyPrompt } from '../../game/FacilityScene';
import { SUIT_PALETTES, type MatchState, type PlayerState, type Vec2 } from '../../types/game';

interface GameHUDProps {
  matchState: MatchState;
  localPlayer: PlayerState;
  currentRoomId: string;
  prompts: NearbyPrompt[];
  killTargetId: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onExitMatch: () => void;
  onInteract: (prompt: NearbyPrompt) => void;
  onKill: (targetId: string) => void;
  onReport: (bodyId: string) => void;
  onOpenSabotage: () => void;
  onForensicScan: () => void;
  onQuickPing: (text: string) => void;
  onJoystickMove: (vec: Vec2) => void;
}

const QUICK_PINGS = [
  'All Clear Here',
  'Need Backup!',
  'Saw Suspicious Activity',
  'Heading to Power Core'
];

export const GameHUD: React.FC<GameHUDProps> = ({
  matchState,
  localPlayer,
  currentRoomId,
  prompts,
  killTargetId,
  muted,
  onToggleMute,
  onExitMatch,
  onInteract,
  onKill,
  onReport,
  onOpenSabotage,
  onForensicScan,
  onQuickPing,
  onJoystickMove
}) => {
  const [pingOpen, setPingOpen] = useState(false);
  const [pingToast, setPingToast] = useState<string | null>(null);
  const [joyOffset, setJoyOffset] = useState<Vec2>({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement>(null);

  const primaryPrompt = prompts[0] ?? null;
  const bodyPrompt = prompts.find((p) => p.kind === 'body') ?? null;
  const ventPrompt = prompts.find((p) => p.kind === 'vent') ?? null;
  const commsJammed = matchState.sabotage?.type === 'comms_jam';

  const taskPct =
    matchState.totalTasksRequired > 0
      ? Math.min(100, Math.round((matchState.totalTasksCompleted / matchState.totalTasksRequired) * 100))
      : 0;

  const handleJoyPointer = (clientX: number, clientY: number) => {
    if (!joyBaseRef.current) return;
    const rect = joyBaseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = 36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const ox = dist > 1 ? Math.cos(angle) * clamped : 0;
    const oy = dist > 1 ? Math.sin(angle) * clamped : 0;
    setJoyOffset({ x: ox, y: oy });
    onJoystickMove({ x: ox / maxR, y: oy / maxR });
  };

  const resetJoy = () => {
    setJoyOffset({ x: 0, y: 0 });
    onJoystickMove({ x: 0, y: 0 });
  };

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
      {/* TOP-LEFT: MISSIONS PANEL */}
      <div
        className="tactical-panel"
        style={{
          position: 'absolute',
          top: 14,
          left: 14,
          width: 248,
          padding: '12px 14px',
          borderRadius: 10,
          pointerEvents: 'auto'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span className="font-display" style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.1em' }}>
            MISSIONS
          </span>
          <span
            className="font-mono"
            style={{
              fontSize: 10,
              padding: '2px 6px',
              borderRadius: 4,
              background: localPlayer.role === 'mole' ? 'rgba(230,57,70,0.2)' : 'rgba(46,196,182,0.16)',
              color: localPlayer.role === 'mole' ? '#FDA4AF' : '#2EC4B6'
            }}
          >
            {localPlayer.role.toUpperCase()}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 5 }} className="font-mono">
          <span style={{ color: '#2EC4B6' }}>
            {commsJammed ? 'COMMS OFFLINE' : `${matchState.totalTasksCompleted}/${matchState.totalTasksRequired} DECRYPTED`}
          </span>
          <span style={{ color: '#94A3B8' }}>{commsJammed ? '??%' : `${taskPct}%`}</span>
        </div>

        <div style={{ height: 7, borderRadius: 4, background: '#0B0F14', overflow: 'hidden', marginBottom: 10 }}>
          <div
            style={{
              width: commsJammed ? '100%' : `${taskPct}%`,
              height: '100%',
              background: commsJammed ? '#E63946' : 'linear-gradient(90deg, #2EC4B6, #10B981)',
              transition: 'width 0.3s ease'
            }}
          />
        </div>

        <div className="font-mono" style={{ fontSize: 10, color: '#F5A623', marginBottom: 6 }}>
          LOC: {getRoomDisplayName(currentRoomId, FACILITY_MAP).toUpperCase()}
        </div>

        {!commsJammed && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {localPlayer.assignedTaskIds.map((tid) => {
              const st = FACILITY_MAP.tasks.find((t) => t.id === tid);
              const done = localPlayer.completedTaskIds.includes(tid);
              if (!st) return null;
              return (
                <div
                  key={tid}
                  className="font-mono"
                  style={{
                    fontSize: 10,
                    color: done ? '#10B981' : '#CBD5E1',
                    textDecoration: done ? 'line-through' : 'none',
                    opacity: done ? 0.65 : 1
                  }}
                >
                  {done ? '✓' : '•'} {st.title} ({getRoomDisplayName(st.roomId, FACILITY_MAP)})
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TOP-CENTER: SABOTAGE / SPECTATOR ALERT */}
      {(matchState.sabotage || !localPlayer.alive) && (
        <div
          className="tactical-panel font-display"
          style={{
            position: 'absolute',
            top: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 18px',
            borderRadius: 10,
            borderColor: '#E63946',
            background: 'rgba(130, 18, 28, 0.88)',
            color: '#FFF',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            letterSpacing: '0.08em',
            fontSize: 14,
            fontWeight: 700
          }}
        >
          <AlertTriangle size={18} color="#FFE082" />
          {!localPlayer.alive
            ? 'NEUTRALIZED // SPECTATOR DRONE MODE'
            : matchState.sabotage?.type === 'reactor'
              ? `REACTOR MELTDOWN: ${Math.ceil(matchState.sabotage.timeRemaining)}s`
              : matchState.sabotage?.type === 'blackout'
                ? 'POWER BLACKOUT — REPAIR AT POWER CORE'
                : 'COMMS JAMMED — RESTORE AT SECURITY CONTROL'}
        </div>
      )}

      {/* TOP-RIGHT: TACTICAL MINIMAP & CONTROLS */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          right: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 8,
          pointerEvents: 'auto'
        }}
      >
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={onToggleMute}
            className="tactical-panel"
            style={{ width: 34, height: 34, borderRadius: 8, display: 'grid', placeItems: 'center', cursor: 'pointer', color: muted ? '#E63946' : '#2EC4B6' }}
            title="Toggle Audio"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            onClick={onExitMatch}
            className="tactical-panel"
            style={{ width: 34, height: 34, borderRadius: 8, display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#94A3B8' }}
            title="Leave Match"
          >
            <LogOut size={16} />
          </button>
        </div>

        <div
          className="tactical-panel"
          style={{
            width: 176,
            height: 120,
            borderRadius: 10,
            padding: 6,
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {commsJammed ? (
            <div className="font-mono" style={{ height: '100%', display: 'grid', placeItems: 'center', color: '#E63946', fontSize: 10 }}>
              SIGNAL JAMMED
            </div>
          ) : (
            <svg viewBox={`0 0 ${FACILITY_MAP.width} ${FACILITY_MAP.height}`} style={{ width: '100%', height: '100%' }}>
              {FACILITY_MAP.rooms.map((r) => (
                <rect
                  key={r.id}
                  x={r.bounds.x}
                  y={r.bounds.y}
                  width={r.bounds.w}
                  height={r.bounds.h}
                  fill="#171F2A"
                  stroke={r.accentColor}
                  strokeOpacity={0.55}
                  strokeWidth={22}
                />
              ))}
              {localPlayer.role !== 'mole' &&
                localPlayer.assignedTaskIds.map((tid) => {
                  if (localPlayer.completedTaskIds.includes(tid)) return null;
                  const st = FACILITY_MAP.tasks.find((t) => t.id === tid);
                  if (!st) return null;
                  return <circle key={tid} cx={st.pos.x} cy={st.pos.y} r={42} fill="#F5A623" />;
                })}
              {matchState.sabotage?.repairNodes
                .filter((n) => !n.fixed)
                .map((n) => (
                  <circle key={n.id} cx={n.pos.x} cy={n.pos.y} r={55} fill="#E63946" />
                ))}
              <circle
                cx={localPlayer.pos.x}
                cy={localPlayer.pos.y}
                r={52}
                fill={SUIT_PALETTES[localPlayer.color].hex}
                stroke="#FFFFFF"
                strokeWidth={22}
              />
            </svg>
          )}
        </div>
      </div>

      {/* BOTTOM-LEFT: QUICK CHAT + VIRTUAL JOYSTICK */}
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          left: 18,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 14,
          pointerEvents: 'auto'
        }}
      >
        {/* Touch Virtual Joystick */}
        <div
          ref={joyBaseRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handleJoyPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0) handleJoyPointer(e.clientX, e.clientY);
          }}
          onPointerUp={resetJoy}
          onPointerCancel={resetJoy}
          style={{
            width: 92,
            height: 92,
            borderRadius: '50%',
            border: '2px solid rgba(63, 84, 110, 0.7)',
            background: 'rgba(11, 15, 20, 0.65)',
            position: 'relative',
            display: 'grid',
            placeItems: 'center',
            touchAction: 'none'
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              background: 'rgba(245, 166, 35, 0.85)',
              transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
              boxShadow: '0 0 14px rgba(245,166,35,0.45)'
            }}
          />
        </div>

        {/* Quick Ping Emote Trigger */}
        <div style={{ position: 'relative' }}>
          {pingToast && (
            <div
              className="tactical-panel font-mono"
              style={{
                position: 'absolute',
                bottom: 58,
                left: 0,
                whiteSpace: 'nowrap',
                padding: '6px 10px',
                borderRadius: 6,
                fontSize: 11,
                color: '#2EC4B6'
              }}
            >
              PING: {pingToast}
            </div>
          )}

          {pingOpen && (
            <div
              className="tactical-panel"
              style={{
                position: 'absolute',
                bottom: 58,
                left: 0,
                padding: 8,
                borderRadius: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                minWidth: 185
              }}
            >
              {QUICK_PINGS.map((msg) => (
                <button
                  key={msg}
                  onClick={() => {
                    onQuickPing(msg);
                    setPingToast(msg);
                    setPingOpen(false);
                    setTimeout(() => setPingToast(null), 2600);
                  }}
                  className="font-mono"
                  style={{
                    padding: '6px 8px',
                    borderRadius: 5,
                    border: '1px solid var(--border-steel)',
                    background: '#0B0F14',
                    color: '#E2E8F0',
                    fontSize: 11,
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  {msg}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => setPingOpen((o) => !o)}
            className="tactical-panel"
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              color: '#9FB3C8',
              cursor: 'pointer'
            }}
            title="Quick Tactical Ping"
          >
            <MessageSquare size={20} />
          </button>
        </div>
      </div>

      {/* BOTTOM-RIGHT: CIRCULAR TACTICAL ACTION BUTTONS */}
      {localPlayer.alive && (
        <div
          style={{
            position: 'absolute',
            bottom: 18,
            right: 18,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 68px)',
            gap: 10,
            pointerEvents: 'auto'
          }}
        >
          {/* INTERACT [E] */}
          <button
            disabled={!primaryPrompt}
            onClick={() => primaryPrompt && onInteract(primaryPrompt)}
            className="tactical-panel"
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              borderColor: primaryPrompt ? '#2EC4B6' : 'var(--border-steel)',
              opacity: primaryPrompt ? 1 : 0.4,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              cursor: primaryPrompt ? 'pointer' : 'default',
              color: primaryPrompt ? '#2EC4B6' : '#64748B'
            }}
          >
            <Hand size={20} />
            <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
              INTERACT
            </span>
          </button>

          {/* REPORT [Q] */}
          <button
            disabled={!bodyPrompt}
            onClick={() => bodyPrompt && onReport(bodyPrompt.id)}
            className="tactical-panel"
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              borderColor: bodyPrompt ? '#F5A623' : 'var(--border-steel)',
              opacity: bodyPrompt ? 1 : 0.4,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              cursor: bodyPrompt ? 'pointer' : 'default',
              color: bodyPrompt ? '#F5A623' : '#64748B'
            }}
          >
            <ShieldAlert size={20} />
            <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
              REPORT
            </span>
          </button>

          {/* ROLE SPECIAL: VENT (Mole) or FORENSIC SCAN (Informant) or USE */}
          {localPlayer.role === 'mole' ? (
            <button
              disabled={!ventPrompt}
              onClick={() => ventPrompt && onInteract(ventPrompt)}
              className="tactical-panel"
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                borderColor: ventPrompt ? '#9FB3C8' : 'var(--border-steel)',
                opacity: ventPrompt ? 1 : 0.4,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                cursor: ventPrompt ? 'pointer' : 'default',
                color: '#E2E8F0'
              }}
            >
              <Wind size={20} />
              <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
                VENT
              </span>
            </button>
          ) : localPlayer.role === 'informant' ? (
            <button
              disabled={localPlayer.forensicScanLeft <= 0}
              onClick={onForensicScan}
              className="tactical-panel"
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                borderColor: localPlayer.forensicScanLeft > 0 ? '#F5A623' : 'var(--border-steel)',
                opacity: localPlayer.forensicScanLeft > 0 ? 1 : 0.4,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                cursor: localPlayer.forensicScanLeft > 0 ? 'pointer' : 'default',
                color: '#F5A623'
              }}
            >
              <Radar size={20} />
              <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
                SCAN ({localPlayer.forensicScanLeft})
              </span>
            </button>
          ) : (
            <button
              disabled={!primaryPrompt}
              onClick={() => primaryPrompt && onInteract(primaryPrompt)}
              className="tactical-panel"
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                opacity: primaryPrompt ? 0.9 : 0.35,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                cursor: primaryPrompt ? 'pointer' : 'default',
                color: '#9FB3C8'
              }}
            >
              <Eye size={20} />
              <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
                USE
              </span>
            </button>
          )}

          {/* MOLE ACTION: TAKEDOWN (if target) or SABOTAGE */}
          {localPlayer.role === 'mole' ? (
            killTargetId && localPlayer.killCooldownRemaining <= 0 ? (
              <button
                onClick={() => onKill(killTargetId)}
                className="btn-crimson"
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  cursor: 'pointer'
                }}
              >
                <Crosshair size={22} />
                <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
                  TAKEDOWN
                </span>
              </button>
            ) : (
              <button
                disabled={Boolean(matchState.sabotage) || matchState.sabotageCooldownRemaining > 0}
                onClick={onOpenSabotage}
                className="tactical-panel"
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  borderColor: '#E63946',
                  opacity: matchState.sabotage || matchState.sabotageCooldownRemaining > 0 ? 0.45 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  cursor: 'pointer',
                  color: '#E63946'
                }}
              >
                <Zap size={20} />
                <span className="font-mono" style={{ fontSize: 9, fontWeight: 700 }}>
                  {localPlayer.killCooldownRemaining > 0
                    ? `CD ${Math.ceil(localPlayer.killCooldownRemaining)}s`
                    : 'SABOTAGE'}
                </span>
              </button>
            )
          ) : (
            <div />
          )}
        </div>
      )}

      {/* CONTEXT PROMPT PILL */}
      {primaryPrompt && localPlayer.alive && (
        <div
          className="tactical-panel font-mono"
          style={{
            position: 'absolute',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: 8,
            borderColor: '#2EC4B6',
            color: '#2EC4B6',
            fontSize: 12,
            fontWeight: 700
          }}
        >
          PRESS [E] — {primaryPrompt.label}
        </div>
      )}
    </div>
  );
};
