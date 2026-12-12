import React, { useEffect, useRef } from 'react';
import anime from 'animejs';
import type { MatchState, PlayerState } from '../../types/game';
import { AgentAvatar } from './AgentAvatar';

interface MatchResultModalProps {
  matchState: MatchState;
  localPlayer: PlayerState;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  matchState,
  localPlayer,
  onPlayAgain,
  onReturnLobby
}) => {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!boxRef.current) return;
    anime({
      targets: boxRef.current,
      scale: [0.9, 1],
      opacity: [0, 1],
      duration: 500,
      easing: 'spring(1, 80, 12, 0)'
    });
  }, []);

  const won =
    (matchState.winner === 'mole' && localPlayer.role === 'mole') ||
    (matchState.winner === 'operatives' && localPlayer.role !== 'mole');
  const accent = matchState.winner === 'mole' ? '#E63946' : '#2EC4B6';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        background: 'rgba(6, 9, 13, 0.92)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div
        ref={boxRef}
        className="tactical-panel"
        style={{
          width: '100%',
          maxWidth: 660,
          borderRadius: 14,
          padding: 28,
          borderColor: accent,
          textAlign: 'center',
          boxShadow: `0 0 55px ${accent}33`
        }}
      >
        <div className="font-mono" style={{ fontSize: 12, letterSpacing: '0.2em', color: won ? '#10B981' : '#E63946' }}>
          {won ? 'MISSION ACCOMPLISHED' : 'OPERATION COMPROMISED'}
        </div>
        <div className="font-display" style={{ fontSize: 40, fontWeight: 700, color: accent, marginTop: 4 }}>
          {matchState.winner === 'mole' ? 'MOLE VICTORY' : 'OPERATIVES VICTORY'}
        </div>
        <p style={{ color: '#CBD5E1', fontSize: 14, marginBottom: 20 }}>{matchState.winReason}</p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: 10,
            padding: 14,
            borderRadius: 10,
            background: '#0B0F14',
            border: '1px solid var(--border-steel)',
            marginBottom: 22
          }}
        >
          {Object.values(matchState.players).map((p) => (
            <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <AgentAvatar color={p.color} size={46} alive={p.alive} />
              <div className="font-display" style={{ fontSize: 12, fontWeight: 700 }}>
                {p.codename}
              </div>
              <div
                className="font-mono"
                style={{
                  fontSize: 10,
                  color: p.role === 'mole' ? '#E63946' : p.role === 'informant' ? '#F5A623' : '#2EC4B6'
                }}
              >
                {p.role.toUpperCase()}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button
            onClick={onPlayAgain}
            className="btn-gold font-display"
            style={{ padding: '12px 24px', borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}
          >
            DEPLOY AGAIN
          </button>
          <button
            onClick={onReturnLobby}
            className="font-display"
            style={{
              padding: '12px 24px',
              borderRadius: 8,
              border: '1px solid var(--border-bright)',
              background: '#171F2A',
              color: '#F1F5F9',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            RETURN TO LOBBY
          </button>
        </div>
      </div>
    </div>
  );
};
