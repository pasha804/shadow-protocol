import React, { useEffect, useRef, useState } from 'react';
import anime from 'animejs';
import { Send, ShieldAlert } from 'lucide-react';
import { SUIT_PALETTES, type MatchState, type PlayerState } from '../../types/game';
import { AgentAvatar } from './AgentAvatar';

interface MeetingModalProps {
  matchState: MatchState;
  localPlayer: PlayerState;
  onVote: (targetId: string | 'skip') => void;
  onSendChat: (text: string) => void;
}

const QUICK_PHRASES = [
  'Where was everyone?',
  'I was in Server Vault',
  'I was in Bio-Lab',
  'Skip Vote — No Proof'
];

export const MeetingModal: React.FC<MeetingModalProps> = ({
  matchState,
  localPlayer,
  onVote,
  onSendChat
}) => {
  const [chatText, setChatText] = useState('');
  const cardsRef = useRef<HTMLDivElement>(null);
  const meeting = matchState.meeting;

  useEffect(() => {
    if (!cardsRef.current) return;
    anime({
      targets: cardsRef.current.querySelectorAll('.dossier-card'),
      translateY: [18, 0],
      opacity: [0, 1],
      delay: anime.stagger(55),
      duration: 420,
      easing: 'easeOutExpo'
    });
  }, []);

  if (!meeting) return null;

  const isEjecting = matchState.phase === 'ejecting';
  const myVote = meeting.votes[localPlayer.id];
  const canVote = localPlayer.alive && !myVote && !isEjecting;

  const players = Object.values(matchState.players);
  const ejectedPlayer =
    meeting.ejectedId && meeting.ejectedId !== 'skip' && meeting.ejectedId !== 'tie'
      ? matchState.players[meeting.ejectedId]
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !localPlayer.alive) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 58,
        background: 'rgba(6, 9, 13, 0.88)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div
        className="tactical-panel"
        style={{
          width: '100%',
          maxWidth: 960,
          maxHeight: '90vh',
          borderRadius: 14,
          padding: 20,
          borderColor: meeting.reason === 'body_reported' ? '#E63946' : '#F5A623',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldAlert size={24} color={meeting.reason === 'body_reported' ? '#E63946' : '#F5A623'} />
            <div>
              <div className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                {meeting.reason === 'body_reported'
                  ? `CASUALTY REPORTED BY ${meeting.callerName}`
                  : `EMERGENCY BRIEFING CALLED BY ${meeting.callerName}`}
              </div>
              <div className="font-display" style={{ fontSize: 22, fontWeight: 700 }}>
                {isEjecting ? 'TRIBUNAL VERDICT' : 'IDENTIFY THE MOLE'}
              </div>
            </div>
          </div>

          <div
            className="font-mono"
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              background: '#0B0F14',
              border: '1px solid var(--border-steel)',
              color: meeting.timeRemaining <= 10 ? '#E63946' : '#F5A623',
              fontSize: 16,
              fontWeight: 700
            }}
          >
            {isEjecting ? 'RESUMING...' : `${Math.ceil(meeting.timeRemaining)}s`}
          </div>
        </div>

        {isEjecting ? (
          <div
            style={{
              padding: '48px 20px',
              textAlign: 'center',
              background: '#0B0F14',
              borderRadius: 10,
              border: '1px solid var(--border-steel)'
            }}
          >
            <div className="font-display" style={{ fontSize: 28, fontWeight: 700, color: ejectedPlayer ? '#E63946' : '#2EC4B6' }}>
              {meeting.ejectedId === 'skip'
                ? 'VOTE SKIPPED — NO AGENT EXILED'
                : meeting.ejectedId === 'tie'
                  ? 'TIED VOTE — NO AGENT EXILED'
                  : ejectedPlayer
                    ? `${ejectedPlayer.codename} WAS EXILED (${ejectedPlayer.role === 'mole' ? 'WAS THE MOLE!' : 'NOT THE MOLE'})`
                    : 'BRIEFING CONCLUDED'}
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 16,
              overflowY: 'auto'
            }}
          >
            {/* Dossier Voting Grid */}
            <div ref={cardsRef} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {players.map((p) => {
                const votersForP = Object.entries(meeting.votes)
                  .filter(([, target]) => target === p.id)
                  .map(([vid]) => matchState.players[vid]);

                return (
                  <div
                    key={p.id}
                    className="dossier-card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: '#0B0F14',
                      border: `1px solid ${myVote === p.id ? '#F5A623' : 'var(--border-steel)'}`,
                      opacity: p.alive ? 1 : 0.45
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <AgentAvatar color={p.color} size={38} alive={p.alive} />
                      <div>
                        <div className="font-display" style={{ fontWeight: 700, fontSize: 14, color: p.role === 'mole' && localPlayer.role === 'mole' ? '#E63946' : '#F1F5F9' }}>
                          {p.codename} {p.id === localPlayer.id ? '(YOU)' : ''}
                        </div>
                        <div style={{ display: 'flex', gap: 4, marginTop: 3 }}>
                          {votersForP.map(
                            (v) =>
                              v && (
                                <span
                                  key={v.id}
                                  title={v.codename}
                                  style={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: 3,
                                    background: SUIT_PALETTES[v.color].hex
                                  }}
                                />
                              )
                          )}
                        </div>
                      </div>
                    </div>

                    {p.alive ? (
                      <button
                        disabled={!canVote}
                        onClick={() => onVote(p.id)}
                        className="font-mono"
                        style={{
                          padding: '6px 12px',
                          borderRadius: 6,
                          border: '1px solid #E63946',
                          background: myVote === p.id ? '#E63946' : 'rgba(230,57,70,0.12)',
                          color: '#FFF',
                          fontSize: 11,
                          cursor: canVote ? 'pointer' : 'default',
                          opacity: canVote || myVote === p.id ? 1 : 0.45
                        }}
                      >
                        {myVote === p.id ? 'VOTED' : 'VOTE'}
                      </button>
                    ) : (
                      <span className="font-mono" style={{ fontSize: 10, color: '#E63946' }}>
                        KIA
                      </span>
                    )}
                  </div>
                );
              })}

              <button
                disabled={!canVote}
                onClick={() => onVote('skip')}
                className="font-display"
                style={{
                  padding: '10px',
                  borderRadius: 8,
                  border: '1px solid var(--border-bright)',
                  background: myVote === 'skip' ? '#2EC4B6' : '#171F2A',
                  color: myVote === 'skip' ? '#0B0F14' : '#F1F5F9',
                  fontWeight: 700,
                  cursor: canVote ? 'pointer' : 'default',
                  opacity: canVote || myVote === 'skip' ? 1 : 0.45
                }}
              >
                {myVote === 'skip' ? 'SKIPPED VOTE' : 'SKIP VOTE'}
              </button>
            </div>

            {/* Comms / Evidence Feed */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, background: '#0B0F14', borderRadius: 10, border: '1px solid var(--border-steel)', padding: 12 }}>
              <div className="font-mono" style={{ fontSize: 11, color: '#2EC4B6' }}>
                ENCRYPTED SQUAD COMMS
              </div>

              <div style={{ flex: 1, minHeight: 190, maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {meeting.messages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 6,
                      background: m.isSystem ? 'rgba(245,166,35,0.12)' : '#171F2A',
                      borderLeft: `3px solid ${SUIT_PALETTES[m.senderColor]?.hex ?? '#F5A623'}`
                    }}
                  >
                    <div className="font-mono" style={{ fontSize: 10, color: SUIT_PALETTES[m.senderColor]?.hex ?? '#F5A623', fontWeight: 700 }}>
                      {m.senderName}
                    </div>
                    <div style={{ fontSize: 13, color: '#E2E8F0', marginTop: 2 }}>{m.text}</div>
                  </div>
                ))}
              </div>

              {localPlayer.alive && (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {QUICK_PHRASES.map((q) => (
                      <button
                        key={q}
                        onClick={() => onSendChat(q)}
                        className="font-mono"
                        style={{
                          padding: '4px 8px',
                          borderRadius: 4,
                          border: '1px solid var(--border-steel)',
                          background: '#171F2A',
                          color: '#CBD5E1',
                          fontSize: 10,
                          cursor: 'pointer'
                        }}
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
                    <input
                      value={chatText}
                      maxLength={140}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Transmit intel..."
                      style={{
                        flex: 1,
                        background: '#171F2A',
                        border: '1px solid var(--border-steel)',
                        borderRadius: 6,
                        padding: '8px 10px',
                        color: '#F1F5F9',
                        fontSize: 13,
                        outline: 'none'
                      }}
                    />
                    <button
                      type="submit"
                      className="btn-teal"
                      style={{ width: 40, borderRadius: 6, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                    >
                      <Send size={16} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
