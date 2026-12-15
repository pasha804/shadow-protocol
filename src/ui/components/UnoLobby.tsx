import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Copy,
  Crown,
  Flame,
  Mic,
  RefreshCw,
  Shield,
  Users,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import { getLevelProgress } from '../../engine/progression';
import { DEFAULT_HOUSE_RULES } from '../../engine/unoRules';
import type { PresencePeer } from '../../network/networkAdapter';
import type { LeaderboardEntry } from '../../network/supabaseClient';
import {
  SUIT_PALETTES,
  type CardBackStyle,
  type HouseRules,
  type PlayerProfile,
  type RoomDirectoryEntry,
  type UnoCard as UnoCardModel
} from '../../types/uno';
import { UnoCard } from './UnoCard';
import { TableParticles } from './TableParticles';

interface UnoLobbyProps {
  profile: PlayerProfile;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onStartSolo: (rules: HouseRules) => void;
  onCreateRoom: (rules: HouseRules) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onStartSquadMatch: (rules: HouseRules) => void;
  activeRoomCode: string | null;
  squadPeers: PresencePeer[];
  hostId: string | null;
  openRooms: RoomDirectoryEntry[];
  leaderboard: LeaderboardEntry[];
  onRefreshDirectory: () => void;
  busyMessage: string | null;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
}

const BACK_CHOICES: Array<{ id: CardBackStyle; label: string }> = [
  { id: 'gold', label: 'GOLD ROYALE' },
  { id: 'carbon', label: 'OBSIDIAN' },
  { id: 'crimson', label: 'CRIMSON' },
  { id: 'cobalt', label: 'COBALT' }
];

const SHOWCASE_CARDS: Array<{
  card: UnoCardModel;
  title: string;
  desc: string;
  tilt: number;
  lift: number;
}> = [
  {
    card: { id: 'p1', color: 'red', value: 'draw2' },
    title: 'DRAW +2 STACK',
    desc: 'Stack onto incoming penalties or force the next seat to draw two.',
    tilt: -14,
    lift: 14
  },
  {
    card: { id: 'p2', color: 'wild', value: 'wild4' },
    title: 'HOLO WILD +4',
    desc: 'Shift the table suit and fire 4 penalty missiles at the next player.',
    tilt: -7,
    lift: 4
  },
  {
    card: { id: 'p3', color: 'wild', value: 'wild6' },
    title: 'WILD +6 OVERLOAD',
    desc: 'Launches 6 explosive card missiles unless countered by another +6.',
    tilt: 0,
    lift: -8
  },
  {
    card: { id: 'p4', color: 'wild', value: 'duel' },
    title: 'SWORD DUEL',
    desc: 'Challenge any rival seat — highest number wins, loser draws +2.',
    tilt: 7,
    lift: 4
  },
  {
    card: { id: 'p5', color: 'wild', value: 'swap_hands' },
    title: 'SWAP HANDS',
    desc: 'Trade your entire hand live with whichever opponent is closest to UNO.',
    tilt: 14,
    lift: 14
  }
];

export function UnoLobby({
  profile,
  onUpdateProfile,
  onStartSolo,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartSquadMatch,
  activeRoomCode,
  squadPeers,
  hostId,
  openRooms,
  leaderboard,
  onRefreshDirectory,
  busyMessage,
  errorMessage,
  muted,
  onToggleMute
}: UnoLobbyProps) {
  const [tab, setTab] = useState<'play' | 'rooms' | 'cards' | 'ranks'>('play');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number>(2);
  const [rules, setRules] = useState<HouseRules>({
    ...DEFAULT_HOUSE_RULES,
    cardBack: profile.cardBack
  });

  const levelInfo = getLevelProgress(profile.xp);
  const isHost = !activeRoomCode || hostId === profile.id;
  const inviteLink =
    typeof window !== 'undefined' && activeRoomCode
      ? `${window.location.origin}/?room=${activeRoomCode}`
      : '';

  const copyInvite = () => {
    if (!inviteLink) return;
    void navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const selectCardBack = (cardBack: CardBackStyle) => {
    setRules((r) => ({ ...r, cardBack }));
    onUpdateProfile({ cardBack });
  };

  const ringCircumference = 2 * Math.PI * 16;
  const ringOffset = ringCircumference - (levelInfo.progressPct / 100) * ringCircumference;
  const featuredInfo = SHOWCASE_CARDS[hoveredCardIdx] ?? SHOWCASE_CARDS[2];

  return (
    <div
      className="lounge-backdrop"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        position: 'relative'
      }}
    >
      <TableParticles accentHex="#E5B95C" />
      {/* Top Floating Brass & Velvet Command Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 28px',
          borderBottom: '1px solid rgba(229, 185, 92, 0.16)',
          background: 'linear-gradient(180deg, rgba(6, 9, 13, 0.92) 0%, rgba(6, 9, 13, 0.58) 100%)',
          backdropFilter: 'blur(12px)',
          flexWrap: 'wrap',
          gap: 14,
          zIndex: 20
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ position: 'relative', width: 46, height: 52 }}>
            <div style={{ position: 'absolute', left: 0, top: 2, transform: 'rotate(-14deg)' }}>
              <UnoCard faceDown cardBack={profile.cardBack} size="xs" />
            </div>
            <div style={{ position: 'absolute', left: 12, top: 0, transform: 'rotate(8deg)' }}>
              <UnoCard card={{ id: 'logo_top', color: 'wild', value: 'wild6' }} size="xs" />
            </div>
          </div>
          <div style={{ lineHeight: 1.05 }}>
            <div
              className="font-crest"
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: '#F6CE6E',
                letterSpacing: '0.09em',
                textShadow: '0 2px 12px rgba(217, 155, 38, 0.35)'
              }}
            >
              UNO: SHADOW ROYALE
            </div>
            <div className="font-mono" style={{ fontSize: 10, color: '#34D399', letterSpacing: '0.22em', marginTop: 2 }}>
              VELVET LOUNGE • VOICE & CHAOS ARENA
            </div>
          </div>
        </div>

        {/* Floating Pill Navigation */}
        <nav
          style={{
            display: 'flex',
            gap: 4,
            padding: 4,
            borderRadius: 999,
            background: 'rgba(10, 14, 19, 0.8)',
            border: '1px solid rgba(229, 185, 92, 0.18)'
          }}
        >
          {(
            [
              ['play', 'TABLE LOBBY'],
              ['rooms', 'LIVE ROOMS'],
              ['cards', 'CHAOS CARDS'],
              ['ranks', 'LEADERBOARD']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                if (id === 'rooms' || id === 'ranks') onRefreshDirectory();
              }}
              className="font-display"
              style={{
                position: 'relative',
                padding: '7px 15px',
                borderRadius: 999,
                border: 'none',
                background: 'transparent',
                color: tab === id ? '#090D12' : '#CBD5E1',
                fontWeight: 700,
                fontSize: 12,
                letterSpacing: '0.08em',
                cursor: 'pointer',
                zIndex: 1
              }}
            >
              {tab === id && (
                <motion.span
                  layoutId="lobbyTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 999,
                    background: 'linear-gradient(180deg, #F6CE6E 0%, #D99B26 100%)',
                    zIndex: -1,
                    boxShadow: '0 4px 14px rgba(217, 155, 38, 0.35)'
                  }}
                />
              )}
              {label}
            </button>
          ))}
        </nav>

        {/* Agent Level Crest + Codename */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            className="brass-frame"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '5px 14px 5px 8px',
              borderRadius: 999
            }}
          >
            <div style={{ position: 'relative', width: 38, height: 38, display: 'grid', placeItems: 'center' }}>
              <svg width="38" height="38" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="19" cy="19" r="16" stroke="rgba(255,255,255,0.12)" strokeWidth="3" fill="none" />
                <circle
                  cx="19"
                  cy="19"
                  r="16"
                  stroke="#E5B95C"
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-display" style={{ position: 'absolute', fontSize: 12, fontWeight: 700, color: '#FDE68A' }}>
                {levelInfo.level}
              </span>
            </div>

            <div>
              <input
                value={profile.codename}
                maxLength={14}
                onChange={(e) => onUpdateProfile({ codename: e.target.value.toUpperCase() })}
                aria-label="Agent Codename"
                className="font-display"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#F5F2EB',
                  fontWeight: 700,
                  fontSize: 13,
                  width: 104,
                  letterSpacing: '0.07em'
                }}
              />
              <div className="font-mono" style={{ fontSize: 9.5, color: '#34D399' }}>
                {levelInfo.rankTitle} • {profile.wins} WINS
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="velvet-glass"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: muted ? '#FB7185' : '#34D399'
            }}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          padding: '22px 28px 28px',
          maxWidth: 1340,
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        {(errorMessage || busyMessage) && (
          <div
            className="font-mono"
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              border: `1px solid ${errorMessage ? '#E11D48' : '#10B981'}`,
              background: errorMessage ? 'rgba(190, 18, 60, 0.22)' : 'rgba(5, 150, 105, 0.2)',
              color: errorMessage ? '#FDA4AF' : '#A7F3D0',
              fontSize: 12
            }}
          >
            {errorMessage ?? busyMessage}
          </div>
        )}

        {tab === 'play' && (
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
              gap: 32,
              alignItems: 'center'
            }}
          >
            {/* LEFT HERO STAGE: Editorial Crest, Launch Deck & Compact House Rules */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <div
                  className="font-mono"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 10.5,
                    color: '#E5B95C',
                    letterSpacing: '0.2em',
                    marginBottom: 8
                  }}
                >
                  <Flame size={13} color="#E5B95C" />
                  HIGH-STAKES ROYALE • P2P VOICE + STACKING CHAOS
                </div>

                <h1
                  className="font-crest"
                  style={{
                    margin: 0,
                    fontSize: 'clamp(28px, 3.6vw, 44px)',
                    fontWeight: 800,
                    lineHeight: 1.06,
                    color: '#FAF8F2',
                    letterSpacing: '0.03em'
                  }}
                >
                  COMMAND THE FELT.
                  <br />
                  <span style={{ color: '#F6CE6E' }}>SHATTER THE HAND.</span>
                </h1>

                {/* Subtle Inline Rank Progress Ribbon */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
                  <span className="font-mono" style={{ fontSize: 11, color: '#FDE68A', fontWeight: 700 }}>
                    LVL {levelInfo.level} // {levelInfo.rankTitle}
                  </span>
                  <div style={{ flex: 1, maxWidth: 210, height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${levelInfo.progressPct}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #10B981, #F6CE6E)'
                      }}
                    />
                  </div>
                  <span className="font-mono" style={{ fontSize: 10, color: '#9CA3AF' }}>
                    {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
                  </span>
                </div>
              </div>

              {activeRoomCode ? (
                <div
                  className="brass-frame"
                  style={{ padding: 20, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 14 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="font-mono" style={{ fontSize: 10, color: '#34D399', letterSpacing: '0.16em' }}>
                        LIVE SQUAD ROOM (VOICE READY)
                      </div>
                      <div className="font-display" style={{ fontSize: 32, fontWeight: 700, color: '#F6CE6E', letterSpacing: '0.14em' }}>
                        {activeRoomCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={copyInvite}
                      className="font-mono"
                      style={{
                        padding: '9px 14px',
                        borderRadius: 999,
                        border: '1px solid rgba(52, 211, 153, 0.5)',
                        background: 'rgba(16,185,129,0.16)',
                        color: '#6EE7B7',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <Copy size={14} />
                      {copied ? 'COPIED!' : 'INVITE LINK'}
                    </button>
                  </div>

                  <div className="font-mono" style={{ fontSize: 11, color: '#9CA3AF' }}>
                    PLAYERS CONNECTED: {squadPeers.length}/{rules.targetPlayers} (AI BOTS FILL REMAINING SEATS)
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {squadPeers.map((peer) => (
                      <div
                        key={peer.id}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 10,
                          background: 'rgba(6, 9, 13, 0.72)',
                          border: `1px solid ${peer.id === hostId ? 'rgba(229,185,92,0.45)' : 'rgba(255,255,255,0.1)'}`,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <span className="font-display" style={{ fontWeight: 700, fontSize: 13, color: SUIT_PALETTES[peer.color]?.hex ?? '#F8FAFC' }}>
                          {peer.codename}
                        </span>
                        <span className="font-mono" style={{ fontSize: 9.5, color: peer.id === hostId ? '#F6CE6E' : '#34D399' }}>
                          {peer.id === hostId ? 'HOST' : `LVL ${peer.level}`}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={() => onStartSquadMatch(rules)}
                      className="btn-gold font-display"
                      style={{ padding: '15px 20px', borderRadius: 12, fontSize: 18, fontWeight: 700, cursor: 'pointer', letterSpacing: '0.06em' }}
                    >
                      DEAL CARDS NOW
                    </button>
                  ) : (
                    <div className="font-mono" style={{ padding: 11, borderRadius: 10, background: 'rgba(6,9,13,0.75)', color: '#F6CE6E', fontSize: 12 }}>
                      WAITING FOR HOST TO DEAL CARDS...
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void onLeaveRoom()}
                    className="font-mono"
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.12)',
                      background: 'transparent',
                      color: '#9CA3AF',
                      fontSize: 11,
                      cursor: 'pointer'
                    }}
                  >
                    LEAVE SQUAD ROOM
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.015, y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => onStartSolo(rules)}
                    className="btn-gold"
                    style={{
                      padding: '17px 22px',
                      borderRadius: 14,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '0.04em' }}>
                        PLAY SOLO ARENA
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                        INSTANT TABLE VS SMART BOTS • {rules.targetPlayers} SEATS • {rules.deckMode.toUpperCase()}
                      </div>
                    </div>
                    <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(9,13,18,0.14)', display: 'grid', placeItems: 'center' }}>
                      <Zap size={24} />
                    </div>
                  </motion.button>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 10 }}>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.015, y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => void onCreateRoom(rules)}
                      className="btn-emerald"
                      style={{
                        padding: '14px 18px',
                        borderRadius: 14,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div>
                        <div className="font-display" style={{ fontSize: 17, fontWeight: 700 }}>
                          CREATE ONLINE ROOM
                        </div>
                        <div className="font-mono" style={{ fontSize: 10, opacity: 0.88, marginTop: 2 }}>
                          FRIENDS + LIVE VOICE
                        </div>
                      </div>
                      <Users size={21} />
                    </motion.button>

                    <div
                      className="velvet-glass"
                      style={{
                        padding: 6,
                        borderRadius: 14,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <input
                        value={joinCode}
                        maxLength={8}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="CODE"
                        className="font-mono"
                        style={{
                          width: '100%',
                          minWidth: 0,
                          background: 'transparent',
                          border: 'none',
                          padding: '8px 10px',
                          color: '#FAF8F2',
                          fontSize: 13,
                          letterSpacing: '0.14em',
                          outline: 'none'
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => joinCode.trim() && void onJoinRoom(joinCode)}
                        className="font-display"
                        style={{
                          padding: '10px 14px',
                          borderRadius: 10,
                          border: '1px solid rgba(229, 185, 92, 0.35)',
                          background: 'rgba(229, 185, 92, 0.14)',
                          color: '#FDE68A',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        JOIN
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Tactile Table Configuration Bar */}
              <div
                className="velvet-glass"
                style={{
                  padding: '14px 16px',
                  borderRadius: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['chaos', 'classic'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRules((r) => ({ ...r, deckMode: m }))}
                        className="font-mono"
                        style={{
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: rules.deckMode === m ? '1px solid #E5B95C' : '1px solid rgba(255,255,255,0.1)',
                          background: rules.deckMode === m ? 'rgba(229,185,92,0.16)' : 'rgba(6,9,13,0.6)',
                          color: rules.deckMode === m ? '#FDE68A' : '#9CA3AF',
                          fontSize: 10.5,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {m === 'chaos' ? 'ROYALE CHAOS (+6, DUEL)' : 'CLASSIC (108)'}
                      </button>
                    ))}
                  </div>

                  {/* Seat Count & Turn Clock Pill Selector */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {([2, 3, 4] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRules((r) => ({ ...r, targetPlayers: n }))}
                        className="font-mono"
                        style={{
                          padding: '5px 8px',
                          borderRadius: 7,
                          border: rules.targetPlayers === n ? '1px solid #34D399' : '1px solid rgba(255,255,255,0.1)',
                          background: rules.targetPlayers === n ? 'rgba(16,185,129,0.18)' : 'rgba(6,9,13,0.55)',
                          color: rules.targetPlayers === n ? '#6EE7B7' : '#9CA3AF',
                          fontSize: 10.5,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {n}P
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRules((r) => ({ ...r, turnTimeSec: r.turnTimeSec === 25 ? 15 : 25 }))}
                      className="font-mono"
                      style={{
                        padding: '5px 9px',
                        borderRadius: 7,
                        border: '1px solid rgba(255,255,255,0.12)',
                        background: 'rgba(6,9,13,0.55)',
                        color: '#E5B95C',
                        fontSize: 10.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {rules.turnTimeSec}s
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(
                    [
                      ['stackingEnabled', '+2/+4/+6 Stacking'],
                      ['drawUntilMatch', 'Draw Until Match'],
                      ['sevenZeroSwap', '7-0 Hand Swap']
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRules((r) => ({ ...r, [key]: !r[key] }))}
                      className="font-mono"
                      style={{
                        padding: '4px 9px',
                        borderRadius: 999,
                        border: rules[key] ? '1px solid rgba(52,211,153,0.45)' : '1px solid rgba(255,255,255,0.08)',
                        background: rules[key] ? 'rgba(16,185,129,0.13)' : 'transparent',
                        color: rules[key] ? '#6EE7B7' : '#9CA3AF',
                        fontSize: 10,
                        cursor: 'pointer'
                      }}
                    >
                      {rules[key] ? '✓ ' : ''}
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT STAGE: Open Interactive Collector Fan Floating Over the Spotlighted Lounge Table */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
              {/* Live Hoverable Fanned Hand (no enclosing box!) */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                <div
                  className="font-mono"
                  style={{
                    fontSize: 10,
                    color: '#6EE7B7',
                    letterSpacing: '0.2em',
                    marginBottom: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8
                  }}
                >
                  <Mic size={12} color="#E5B95C" />
                  HOVER A CARD TO INSPECT DECK POWERS
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'flex-end',
                    padding: '28px 10px 10px',
                    position: 'relative'
                  }}
                >
                  {/* Warm spotlight glow beneath floating cards */}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 4,
                      width: 280,
                      height: 44,
                      borderRadius: '50%',
                      background: 'radial-gradient(ellipse, rgba(229,185,92,0.28) 0%, transparent 72%)',
                      filter: 'blur(10px)',
                      pointerEvents: 'none'
                    }}
                  />
                  {SHOWCASE_CARDS.map((item, idx) => {
                    const isFocused = hoveredCardIdx === idx;
                    return (
                      <motion.div
                        key={item.card.id}
                        onMouseEnter={() => setHoveredCardIdx(idx)}
                        animate={{
                          y: isFocused ? item.lift - 18 : item.lift,
                          scale: isFocused ? 1.09 : 1,
                          zIndex: isFocused ? 20 : 5 + idx
                        }}
                        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                        style={{
                          marginLeft: idx === 0 ? 0 : -18,
                          cursor: 'pointer'
                        }}
                      >
                        <UnoCard
                          card={item.card}
                          size="md"
                          tiltDeg={isFocused ? 0 : item.tilt}
                          playable={isFocused}
                        />
                      </motion.div>
                    );
                  })}
                </div>

                {/* Live Inspector Caption Strip */}
                <div
                  className="brass-frame"
                  style={{
                    marginTop: 10,
                    padding: '10px 18px',
                    borderRadius: 12,
                    textAlign: 'center',
                    maxWidth: 420,
                    width: '100%'
                  }}
                >
                  <div className="font-display" style={{ fontSize: 14, fontWeight: 700, color: '#F6CE6E', letterSpacing: '0.06em' }}>
                    {featuredInfo.title}
                  </div>
                  <div style={{ fontSize: 12, color: '#D1D5DB', marginTop: 2 }}>{featuredInfo.desc}</div>
                </div>
              </div>

              {/* Tactile Miniature Card-Back Sleeves & Seat Gem Picker */}
              <div
                className="velvet-glass"
                style={{
                  padding: '14px 18px',
                  borderRadius: 14,
                  width: '100%',
                  maxWidth: 460,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="font-mono" style={{ fontSize: 10, color: '#9CA3AF', letterSpacing: '0.14em' }}>
                    DECK SLEEVE & SEAT CREST
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {Object.values(SUIT_PALETTES).map((p) => {
                      const active = profile.suitColor === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          title={p.label}
                          onClick={() => onUpdateProfile({ suitColor: p.id })}
                          style={{
                            width: 16,
                            height: 16,
                            borderRadius: '50%',
                            background: p.hex,
                            border: active ? '2px solid #FAF8F2' : '1px solid rgba(0,0,0,0.6)',
                            boxShadow: active ? `0 0 10px ${p.hex}` : 'none',
                            cursor: 'pointer'
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {BACK_CHOICES.map((b) => {
                    const active = profile.cardBack === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => selectCardBack(b.id)}
                        className="font-mono"
                        style={{
                          padding: '8px 4px',
                          borderRadius: 10,
                          border: active ? '1.5px solid #E5B95C' : '1px solid rgba(255,255,255,0.08)',
                          background: active ? 'rgba(229,185,92,0.14)' : 'rgba(6,9,13,0.65)',
                          color: active ? '#FDE68A' : '#9CA3AF',
                          fontSize: 9.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 6
                        }}
                      >
                        <UnoCard faceDown cardBack={b.id} size="xs" />
                        <span>{b.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'rooms' && (
          <div className="brass-frame" style={{ padding: 24, borderRadius: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div className="font-crest" style={{ fontSize: 20, fontWeight: 700, color: '#6EE7B7' }}>
                ACTIVE ONLINE TABLES
              </div>
              <button
                type="button"
                onClick={onRefreshDirectory}
                className="font-mono"
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  border: '1px solid rgba(229, 185, 92, 0.3)',
                  background: 'rgba(6, 9, 13, 0.7)',
                  color: '#FAF8F2',
                  fontSize: 11,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <RefreshCw size={13} /> REFRESH
              </button>
            </div>
            {openRooms.length === 0 ? (
              <div className="font-mono" style={{ color: '#9CA3AF', fontSize: 13 }}>
                No public tables open right now — create an Online Room and invite friends!
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
                {openRooms.map((r) => (
                  <div
                    key={r.code}
                    className="velvet-glass"
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: '#F6CE6E', letterSpacing: '0.1em' }}>
                        {r.code}
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, color: '#9CA3AF' }}>
                        HOST: {r.host_codename} • {r.player_count}/{r.max_players}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onJoinRoom(r.code)}
                      className="btn-emerald font-display"
                      style={{ padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      JOIN
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'cards' && (
          <div
            className="brass-frame"
            style={{
              padding: 24,
              borderRadius: 16,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 18
            }}
          >
            {[
              { card: { id: 'd1', color: 'wild' as const, value: 'wild6' as const }, title: 'WILD +6 OVERLOAD', desc: 'Launches 6 card missiles into the next seat unless stacked with another +6!' },
              { card: { id: 'd2', color: 'wild' as const, value: 'swap_hands' as const }, title: 'SWAP HANDS', desc: 'Trade your entire hand with any chosen opponent seat.' },
              { card: { id: 'd3', color: 'wild' as const, value: 'duel' as const }, title: 'SWORD DUEL', desc: 'Compare your highest number card vs an opponent — loser draws +2!' },
              { card: { id: 'd4', color: 'wild' as const, value: 'silence' as const }, title: 'SILENCE LOCK', desc: 'Mutes the target opponent’s mic & chat taunts for 1 round!' }
            ].map((item) => (
              <div
                key={item.title}
                className="velvet-glass"
                style={{
                  padding: 16,
                  borderRadius: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16
                }}
              >
                <UnoCard card={item.card} size="sm" playable />
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: 15, color: '#F6CE6E' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: '#D1D5DB', marginTop: 4, lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'ranks' && (
          <div className="brass-frame" style={{ padding: 24, borderRadius: 16 }}>
            <div className="font-crest" style={{ fontSize: 20, fontWeight: 700, color: '#F6CE6E', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={19} /> GLOBAL ROYALE RANKINGS
            </div>
            {leaderboard.length === 0 ? (
              <div className="font-mono" style={{ color: '#9CA3AF', fontSize: 13 }}>
                Finish a match to climb the Supabase Leaderboard!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {leaderboard.map((row, idx) => {
                  const lvl = getLevelProgress(row.tasks_completed ?? 0);
                  return (
                    <div
                      key={row.id}
                      className="velvet-glass"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 16px',
                        borderRadius: 10
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="font-mono" style={{ color: idx === 0 ? '#F6CE6E' : '#9CA3AF', fontWeight: 700 }}>
                          #{idx + 1}
                        </span>
                        <Crown size={14} color={idx === 0 ? '#F6CE6E' : 'transparent'} />
                        <span className="font-display" style={{ fontWeight: 700 }}>
                          {row.codename}
                        </span>
                        <span className="font-mono" style={{ fontSize: 10, color: '#6EE7B7' }}>
                          LVL {lvl.level} • {lvl.rankTitle}
                        </span>
                      </div>
                      <div className="font-mono" style={{ fontSize: 12, color: '#FDE68A' }}>
                        {row.tasks_completed} XP • {row.wins} WINS
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
