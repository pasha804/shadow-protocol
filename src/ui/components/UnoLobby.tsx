import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Copy,
  Crown,
  Mic,
  RefreshCw,
  Shield,
  Sparkles,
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
  type RoomDirectoryEntry
} from '../../types/uno';
import { UnoCard } from './UnoCard';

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

  return (
    <div
      className="lobby-baize-bg"
      style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}
    >
      {/* Top Navbar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px',
          borderBottom: '1px solid var(--border-steel)',
          background: 'rgba(8, 12, 16, 0.92)',
          backdropFilter: 'blur(12px)',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ transform: 'rotate(-8deg)' }}>
            <UnoCard faceDown cardBack={profile.cardBack} size="xs" />
          </div>
          <div style={{ lineHeight: 1.05 }}>
            <div className="font-display" style={{ fontSize: 21, fontWeight: 700, color: '#F59E0B', letterSpacing: '0.1em' }}>
              UNO: SHADOW ROYALE
            </div>
            <div className="font-mono" style={{ fontSize: 10, color: '#10B981', letterSpacing: '0.2em' }}>
              VOICE + CHAOS DECK ARENA
            </div>
          </div>
        </div>

        <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid transparent',
                borderBottom: tab === id ? '2px solid #10B981' : '2px solid transparent',
                background: tab === id ? 'rgba(16, 185, 129, 0.14)' : 'transparent',
                color: tab === id ? '#34D399' : '#94A3B8',
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: '0.08em',
                cursor: 'pointer'
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Agent Profile + Level Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            className="royale-panel"
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px', borderRadius: 10 }}
          >
            <Crown size={17} color="#F59E0B" />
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
                  color: '#F8FAFC',
                  fontWeight: 700,
                  fontSize: 14,
                  width: 110,
                  letterSpacing: '0.06em'
                }}
              />
              <div className="font-mono" style={{ fontSize: 10, color: '#34D399' }}>
                LVL {levelInfo.level} • {levelInfo.rankTitle} • {profile.wins}W
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="royale-panel"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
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
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          padding: '20px 24px',
          maxWidth: 1280,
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
              borderRadius: 8,
              border: `1px solid ${errorMessage ? '#E11D48' : '#10B981'}`,
              background: errorMessage ? 'rgba(225,29,72,0.14)' : 'rgba(16,185,129,0.14)',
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
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 20
            }}
          >
            {/* Left Column: Play Modes + Table Rules */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {activeRoomCode ? (
                <div
                  className="royale-panel"
                  style={{ padding: 18, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="font-mono" style={{ fontSize: 11, color: '#34D399' }}>
                        LIVE SQUAD ROOM (VOICE READY)
                      </div>
                      <div className="font-display" style={{ fontSize: 30, fontWeight: 700, color: '#F59E0B', letterSpacing: '0.14em' }}>
                        {activeRoomCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={copyInvite}
                      className="font-mono"
                      style={{
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: '1px solid #10B981',
                        background: 'rgba(16,185,129,0.14)',
                        color: '#34D399',
                        fontSize: 11,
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

                  <div className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                    PLAYERS CONNECTED: {squadPeers.length}/{rules.targetPlayers} (AI BOTS FILL REMAINING SEATS)
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {squadPeers.map((peer) => (
                      <div
                        key={peer.id}
                        style={{
                          padding: '7px 10px',
                          borderRadius: 8,
                          background: '#080C10',
                          border: '1px solid var(--border-steel)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <span className="font-display" style={{ fontWeight: 700, color: SUIT_PALETTES[peer.color]?.hex ?? '#F8FAFC' }}>
                          {peer.codename} (LVL {peer.level})
                        </span>
                        <span className="font-mono" style={{ fontSize: 10, color: peer.id === hostId ? '#F59E0B' : '#34D399' }}>
                          {peer.id === hostId ? 'HOST' : 'READY'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={() => onStartSquadMatch(rules)}
                      className="btn-gold font-display"
                      style={{ padding: '14px 18px', borderRadius: 10, fontSize: 18, fontWeight: 700, cursor: 'pointer' }}
                    >
                      DEAL CARDS NOW
                    </button>
                  ) : (
                    <div className="font-mono" style={{ padding: 10, borderRadius: 8, background: '#080C10', color: '#F59E0B', fontSize: 12 }}>
                      WAITING FOR HOST TO DEAL CARDS...
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void onLeaveRoom()}
                    className="font-mono"
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--border-steel)',
                      background: 'transparent',
                      color: '#94A3B8',
                      fontSize: 11,
                      cursor: 'pointer'
                    }}
                  >
                    LEAVE SQUAD ROOM
                  </button>
                </div>
              ) : (
                <>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => onStartSolo(rules)}
                    className="btn-gold"
                    style={{
                      padding: '18px 20px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 22, fontWeight: 700 }}>
                        PLAY SOLO ARENA
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                        INSTANT MATCH VS SMART AI BOTS ({rules.targetPlayers} SEATS)
                      </div>
                    </div>
                    <Zap size={26} />
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => void onCreateRoom(rules)}
                    className="btn-emerald"
                    style={{
                      padding: '16px 20px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 19, fontWeight: 700 }}>
                        CREATE ONLINE ROOM
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                        FRIENDS + LIVE VOICE & TEXT CHAT
                      </div>
                    </div>
                    <Users size={24} />
                  </motion.button>

                  <div className="royale-panel" style={{ padding: 12, borderRadius: 12, display: 'flex', gap: 8 }}>
                    <input
                      value={joinCode}
                      maxLength={8}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="ROOM CODE: X7K9M2"
                      className="font-mono"
                      style={{
                        flex: 1,
                        background: '#080C10',
                        border: '1px solid var(--border-steel)',
                        borderRadius: 8,
                        padding: '10px 12px',
                        color: '#F8FAFC',
                        fontSize: 14,
                        letterSpacing: '0.12em',
                        outline: 'none'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => joinCode.trim() && void onJoinRoom(joinCode)}
                      className="font-display"
                      style={{
                        padding: '0 18px',
                        borderRadius: 8,
                        border: '1px solid #3B526E',
                        background: '#172130',
                        color: '#F8FAFC',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      JOIN
                    </button>
                  </div>
                </>
              )}

              {/* Table House Rules */}
              <div className="royale-panel" style={{ padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="font-display" style={{ fontSize: 14, fontWeight: 700, color: '#F59E0B' }}>
                  TABLE & DECK RULES
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {(['chaos', 'classic'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRules((r) => ({ ...r, deckMode: m }))}
                      className="font-mono"
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        border: rules.deckMode === m ? '1.5px solid #F59E0B' : '1px solid var(--border-steel)',
                        background: rules.deckMode === m ? 'rgba(245,158,11,0.14)' : '#080C10',
                        color: rules.deckMode === m ? '#FDE68A' : '#94A3B8',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {m === 'chaos' ? 'ROYALE CHAOS (+6, DUEL)' : 'CLASSIC (108 CARDS)'}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                    SEATS: {rules.targetPlayers}
                    <input
                      type="range"
                      min={2}
                      max={4}
                      value={rules.targetPlayers}
                      onChange={(e) =>
                        setRules((r) => ({ ...r, targetPlayers: Number(e.target.value) as 2 | 3 | 4 }))
                      }
                      style={{ width: '100%', accentColor: '#F59E0B' }}
                    />
                  </label>

                  <label className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                    TURN CLOCK: {rules.turnTimeSec}s
                    <select
                      value={rules.turnTimeSec}
                      onChange={(e) => setRules((r) => ({ ...r, turnTimeSec: Number(e.target.value) as 15 | 25 }))}
                      style={{
                        width: '100%',
                        marginTop: 4,
                        background: '#080C10',
                        color: '#F8FAFC',
                        border: '1px solid var(--border-steel)',
                        borderRadius: 6,
                        padding: '4px 6px'
                      }}
                    >
                      <option value={15}>15s Blitz</option>
                      <option value={25}>25s Standard</option>
                    </select>
                  </label>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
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
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: rules[key] ? '1px solid #10B981' : '1px solid var(--border-steel)',
                        background: rules[key] ? 'rgba(16,185,129,0.14)' : '#080C10',
                        color: rules[key] ? '#34D399' : '#94A3B8',
                        fontSize: 11,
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

            {/* Right Column: Live Deck Showcase + Rank Card + Customization */}
            <div className="royale-panel" style={{ padding: 20, borderRadius: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span className="font-mono" style={{ fontSize: 11, color: '#10B981', letterSpacing: '0.12em' }}>
                    FEATURED ROYALE DECK PREVIEW
                  </span>
                  <span className="font-mono" style={{ fontSize: 11, color: '#F59E0B', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Mic size={13} /> VOICE + CHAT BUILT IN
                  </span>
                </div>

                <div
                  className="felt-table-bg"
                  style={{
                    borderRadius: 12,
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    padding: '22px 12px',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap'
                  }}
                >
                  <UnoCard card={{ id: 'p1', color: 'red', value: 'draw2' }} size="sm" tiltDeg={-8} playable />
                  <UnoCard card={{ id: 'p2', color: 'wild', value: 'wild4' }} size="sm" tiltDeg={-3} playable />
                  <UnoCard card={{ id: 'p3', color: 'wild', value: 'wild6' }} size="md" playable />
                  <UnoCard card={{ id: 'p4', color: 'wild', value: 'duel' }} size="sm" tiltDeg={4} playable />
                  <UnoCard card={{ id: 'p5', color: 'wild', value: 'swap_hands' }} size="sm" tiltDeg={9} playable />
                </div>
              </div>

              {/* XP & Level Progress Bar */}
              <div style={{ padding: 14, borderRadius: 10, background: '#080C10', border: '1px solid var(--border-steel)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="font-display" style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={15} color="#F59E0B" />
                    LVL {levelInfo.level} — {levelInfo.rankTitle}
                  </span>
                  <span className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                    {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
                  </span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: '#172130', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${levelInfo.progressPct}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #10B981, #F59E0B)'
                    }}
                  />
                </div>
              </div>

              {/* Suit Color & Card Back Style */}
              <div>
                <div className="font-mono" style={{ fontSize: 11, color: '#94A3B8', marginBottom: 8 }}>
                  SEAT ACCENT COLOR & CARD BACK
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 12 }}>
                  {Object.values(SUIT_PALETTES).map((p) => {
                    const active = profile.suitColor === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onUpdateProfile({ suitColor: p.id })}
                        className="font-mono"
                        style={{
                          padding: '5px 9px',
                          borderRadius: 6,
                          border: active ? `2px solid ${p.hex}` : '1px solid var(--border-steel)',
                          background: active ? `${p.hex}22` : '#080C10',
                          color: p.hex,
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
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
                          padding: '8px 6px',
                          borderRadius: 8,
                          border: active ? '1.5px solid #F59E0B' : '1px solid var(--border-steel)',
                          background: active ? 'rgba(245,158,11,0.14)' : '#080C10',
                          color: active ? '#FDE68A' : '#94A3B8',
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'rooms' && (
          <div className="royale-panel" style={{ padding: 20, borderRadius: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: '#34D399' }}>
                ACTIVE ONLINE ROOMS
              </div>
              <button
                type="button"
                onClick={onRefreshDirectory}
                className="font-mono"
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border-steel)',
                  background: '#080C10',
                  color: '#F1F5F9',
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
              <div className="font-mono" style={{ color: '#94A3B8', fontSize: 13 }}>
                No public rooms right now — create an Online Room and invite friends!
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {openRooms.map((r) => (
                  <div
                    key={r.code}
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      background: '#080C10',
                      border: '1px solid var(--border-steel)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div>
                      <div className="font-mono" style={{ fontSize: 15, fontWeight: 700, color: '#F59E0B' }}>
                        {r.code}
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                        HOST: {r.host_codename} • {r.player_count}/{r.max_players}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onJoinRoom(r.code)}
                      className="btn-emerald font-display"
                      style={{ padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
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
            className="royale-panel"
            style={{
              padding: 20,
              borderRadius: 14,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16
            }}
          >
            {[
              { card: { id: 'd1', color: 'wild' as const, value: 'wild6' as const }, title: 'WILD +6 OVERLOAD', desc: 'Launches 6 card missiles into the next seat unless stacked with another +6!' },
              { card: { id: 'd2', color: 'wild' as const, value: 'swap_hands' as const }, title: 'SWAP HANDS', desc: 'Trade your entire hand with any chosen opponent seat.' },
              { card: { id: 'd3', color: 'wild' as const, value: 'duel' as const }, title: 'SWORD DUEL ⚔️', desc: 'Compare your highest number card vs an opponent — loser draws +2!' },
              { card: { id: 'd4', color: 'wild' as const, value: 'silence' as const }, title: 'SILENCE LOCK 🔇', desc: 'Mutes the target opponent’s mic & chat taunts for 1 round!' }
            ].map((item) => (
              <div
                key={item.title}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: '#080C10',
                  border: '1px solid var(--border-steel)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14
                }}
              >
                <UnoCard card={item.card} size="sm" playable />
                <div>
                  <div className="font-display" style={{ fontWeight: 700, fontSize: 15, color: '#F59E0B' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: '#CBD5E1', marginTop: 4, lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'ranks' && (
          <div className="royale-panel" style={{ padding: 20, borderRadius: 14 }}>
            <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: '#F59E0B', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={18} /> GLOBAL ROYALE RANKINGS (XP & LEVELS)
            </div>
            {leaderboard.length === 0 ? (
              <div className="font-mono" style={{ color: '#94A3B8', fontSize: 13 }}>
                Finish a match to climb the Supabase Leaderboard!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {leaderboard.map((row, idx) => {
                  const lvl = getLevelProgress(row.tasks_completed ?? 0);
                  return (
                    <div
                      key={row.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: '#080C10',
                        border: '1px solid var(--border-steel)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="font-mono" style={{ color: '#F59E0B', fontWeight: 700 }}>
                          #{idx + 1}
                        </span>
                        <span className="font-display" style={{ fontWeight: 700 }}>
                          {row.codename}
                        </span>
                        <span className="font-mono" style={{ fontSize: 10, color: '#34D399' }}>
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
