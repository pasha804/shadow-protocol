import React, { useEffect, useRef } from 'react';
import anime from 'animejs';
import type { PlayerState } from '../../types/game';
import { AgentAvatar } from './AgentAvatar';

interface RoleRevealModalProps {
  localPlayer: PlayerState;
  allPlayers: PlayerState[];
}

export const RoleRevealModal: React.FC<RoleRevealModalProps> = ({ localPlayer, allPlayers }) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cardRef.current) return;
    const tl = anime.timeline({ easing: 'spring(1, 80, 12, 0)' });
    tl.add({
      targets: cardRef.current.querySelector('.role-banner'),
      scale: [0.75, 1],
      opacity: [0, 1],
      duration: 600
    }).add(
      {
        targets: cardRef.current.querySelectorAll('.role-stagger'),
        translateY: [20, 0],
        opacity: [0, 1],
        delay: anime.stagger(90),
        duration: 500
      },
      '-=300'
    );
  }, []);

  const isMole = localPlayer.role === 'mole';
  const isInformant = localPlayer.role === 'informant';
  const accent = isMole ? '#E63946' : isInformant ? '#F5A623' : '#2EC4B6';
  const title = isMole ? 'THE MOLE' : isInformant ? 'THE INFORMANT' : 'OPERATIVE';
  const subtitle = isMole
    ? 'Infiltrate the squad. Sabotage Site-09 and eliminate Operatives unseen.'
    : isInformant
      ? 'Complete tasks and use your Forensic Scan to uncover who walked near crime scenes.'
      : 'Decrypt all facility protocols or expose The Mole in Emergency Briefings.';

  const visibleSquad = isMole
    ? allPlayers.filter((p) => p.role === 'mole')
    : allPlayers;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(6, 9, 13, 0.94)',
        display: 'grid',
        placeItems: 'center',
        padding: 20
      }}
    >
      <div className="scanlines" style={{ position: 'absolute', inset: 0 }} />
      <div
        ref={cardRef}
        className="tactical-panel"
        style={{
          position: 'relative',
          maxWidth: 680,
          width: '100%',
          padding: '32px 28px',
          borderRadius: 14,
          borderColor: accent,
          textAlign: 'center',
          boxShadow: `0 0 60px ${accent}33`
        }}
      >
        <div
          className="role-stagger font-mono"
          style={{ fontSize: 12, letterSpacing: '0.28em', color: '#94A3B8', marginBottom: 8 }}
        >
          CLASSIFIED // ASSIGNMENT CONFIRMED
        </div>

        <div
          className="role-banner font-display"
          style={{
            fontSize: 'clamp(34px, 6vw, 56px)',
            fontWeight: 700,
            color: accent,
            letterSpacing: '0.12em',
            textShadow: `0 0 28px ${accent}66`
          }}
        >
          {title}
        </div>

        <p
          className="role-stagger"
          style={{ color: '#CBD5E1', fontSize: 14, maxWidth: 480, margin: '10px auto 24px' }}
        >
          {subtitle}
        </p>

        <div
          className="role-stagger"
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 16,
            padding: '16px',
            borderRadius: 10,
            background: '#0B0F14',
            border: '1px solid var(--border-steel)'
          }}
        >
          {visibleSquad.map((p) => (
            <AgentAvatar
              key={p.id}
              color={p.color}
              size={54}
              label={p.id === localPlayer.id ? `${p.codename} (YOU)` : p.codename}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
