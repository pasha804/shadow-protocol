import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Coins,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Globe,
  Headphones,
  Layers,
  Mic,
  MicOff,
  PackageOpen,
  Pencil,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import { RPS_CARD_MAP } from '../../data/rpsCards';
import { getLevelProgress } from '../../engine/progression';
import { SHINOBI_PACK_COST } from '../../engine/rpsEngine';
import { DEFAULT_HOUSE_RULES } from '../../engine/unoRules';
import type { PresencePeer } from '../../network/networkAdapter';
import type { LeaderboardEntry } from '../../network/supabaseClient';
import type { WorldChatMessage } from '../../network/worldChat';
import {
  SUIT_PALETTES,
  type CardBackStyle,
  type HouseRules,
  type PlayerProfile,
  type RoomDirectoryEntry,
  type UnoCard as UnoCardModel
} from '../../types/uno';
import { useViewport } from '../hooks/useViewport';
import { AgentAvatar, ProfileModal } from './ProfileModal';
import type { TableChatMessage } from './TableCommsBar';
import { TableParticles } from './TableParticles';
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
  worldMessages: WorldChatMessage[];
  onlineCount: number;
  onSendWorldChat: (text: string) => void;
  squadChatMessages: TableChatMessage[];
  onSendSquadChat: (text: string) => void;
  voiceJoined: boolean;
  micMuted: boolean;
  deafened: boolean;
  voiceStatusMsg: string | null;
  speakingIds: string[];
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMic: () => void;
  onToggleDeafen: () => void;
  onRefreshDirectory: () => void;
  busyMessage: string | null;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRpsGame: (initialSubTab?: 'arena' | 'vault' | 'packs') => void;
}

const BACK_CHOICES: Array<{ id: CardBackStyle; label: string; hex: string }> = [
  { id: 'gold', label: 'GOLD', hex: '#E5B95C' },
  { id: 'carbon', label: 'OBSIDIAN', hex: '#475569' },
  { id: 'crimson', label: 'CRIMSON', hex: '#E11D48' },
  { id: 'cobalt', label: 'COBALT', hex: '#2563EB' }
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
    desc: 'Stack onto penalties or force the next seat to draw two.',
    tilt: -14,
    lift: 14
  },
  {
    card: { id: 'p2', color: 'wild', value: 'wild4' },
    title: 'HOLO WILD +4',
    desc: 'Shift the table suit and fire 4 penalty missiles.',
    tilt: -7,
    lift: 4
  },
  {
    card: { id: 'p3', color: 'wild', value: 'wild6' },
    title: 'WILD +6 OVERLOAD',
    desc: 'Launches 6 explosive cards unless countered by another +6.',
    tilt: 0,
    lift: -8
  },
  {
    card: { id: 'p4', color: 'wild', value: 'duel' },
    title: 'SWORD DUEL',
    desc: 'Challenge any rival — highest number wins, loser draws +2.',
    tilt: 7,
    lift: 4
  },
  {
    card: { id: 'p5', color: 'wild', value: 'swap_hands' },
    title: 'SWAP HANDS',
    desc: 'Trade your entire hand live with whichever rival is close to UNO.',
    tilt: 14,
    lift: 14
  }
];

const FEATURED_SHINOBI_IDS = ['rps_05', 'rps_04', 'rps_06'];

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
  worldMessages,
  onlineCount,
  onSendWorldChat,
  squadChatMessages,
  onSendSquadChat,
  voiceJoined,
  micMuted,
  deafened,
  voiceStatusMsg,
  speakingIds,
  onJoinVoice,
  onLeaveVoice,
  onToggleMic,
  onToggleDeafen,
  onRefreshDirectory,
  busyMessage,
  errorMessage,
  muted,
  onToggleMute,
  onOpenRpsGame
}: UnoLobbyProps) {
  const { isMobile } = useViewport();
  const [dockTab, setDockTab] = useState<'arena' | 'rooms' | 'cards' | 'chat' | 'ranks'>('arena');
  const [featuredGame, setFeaturedGame] = useState<'uno' | 'rps'>('uno');
  const [showRulesDrawer, setShowRulesDrawer] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number>(2);
  const [profileOpen, setProfileOpen] = useState(false);
  const [worldDraft, setWorldDraft] = useState('');
  const [squadDraft, setSquadDraft] = useState('');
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

  const submitWorldMsg = () => {
    const clean = worldDraft.trim();
    if (!clean) return;
    onSendWorldChat(clean);
    setWorldDraft('');
  };

  const submitSquadMsg = () => {
    const clean = squadDraft.trim();
    if (!clean) return;
    onSendSquadChat(clean);
    setSquadDraft('');
  };

  const ringCircumference = 2 * Math.PI * 15;
  const ringOffset = ringCircumference - (levelInfo.progressPct / 100) * ringCircumference;
  const featuredInfo = SHOWCASE_CARDS[hoveredCardIdx] ?? SHOWCASE_CARDS[2];
  const suitHex = SUIT_PALETTES[profile.suitColor]?.hex ?? '#E5B95C';

  return (
    <div
      className={featuredGame === 'rps' && dockTab === 'arena' ? 'shinobi-backdrop' : 'lounge-backdrop'}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <TableParticles accentHex={featuredGame === 'rps' ? '#F43F5E' : '#E5B95C'} />

      {/* ==================== SLIM GAME-SHELL TOP STATUS BAR ==================== */}
      <header
        style={{
          position: 'relative',
          zIndex: 25,
          height: isMobile ? 56 : 62,
          padding: isMobile ? '0 12px' : '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          background: 'linear-gradient(180deg, rgba(5, 8, 12, 0.96) 0%, rgba(5, 8, 12, 0.72) 100%)',
          borderBottom: '1px solid rgba(229, 185, 92, 0.16)',
          flexShrink: 0
        }}
      >
        {/* Left: Compact Player Crest & Level Ring */}
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="brass-frame"
          aria-label="Open Agent Profile"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? 7 : 10,
            padding: isMobile ? '4px 10px 4px 5px' : '5px 14px 5px 6px',
            borderRadius: 999,
            cursor: 'pointer',
            textAlign: 'left',
            minWidth: 0
          }}
        >
          <div style={{ position: 'relative', width: 34, height: 34, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <svg width="34" height="34" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="17" cy="17" r="15" stroke="rgba(255,255,255,0.12)" strokeWidth="2.5" fill="none" />
              <circle
                cx="17"
                cy="17"
                r="15"
                stroke="#E5B95C"
                strokeWidth="2.5"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
              />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
              <AgentAvatar avatarUrl={profile.avatarUrl} codename={profile.codename} colorHex={suitHex} size={25} />
            </div>
            <span
              className="font-mono"
              style={{
                position: 'absolute',
                bottom: -2,
                right: -2,
                background: '#E5B95C',
                color: '#090D12',
                fontSize: 8,
                fontWeight: 800,
                borderRadius: 999,
                padding: '1px 4px',
                lineHeight: 1.1
              }}
            >
              {levelInfo.level}
            </span>
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                className="font-display"
                style={{
                  color: '#FAF8F2',
                  fontWeight: 700,
                  fontSize: isMobile ? 12 : 13,
                  letterSpacing: '0.06em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: isMobile ? 86 : 150
                }}
              >
                {profile.codename}
              </span>
              <Pencil size={10} color="#E5B95C" />
            </div>
            <div className="font-mono" style={{ fontSize: 8.5, color: '#34D399' }}>
              {profile.wins}W • {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
            </div>
          </div>
        </button>

        {/* Center Brand Title (Desktop Only) */}
        {!isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Crown size={18} color="#F6CE6E" />
            <span
              className="font-crest"
              style={{
                fontSize: 17,
                fontWeight: 800,
                color: '#F6CE6E',
                letterSpacing: '0.14em',
                textShadow: '0 2px 12px rgba(229, 185, 92, 0.3)'
              }}
            >
              SHADOW ROYALE ARCADE
            </span>
          </div>
        )}

        {/* Right: Coins Counter + Live Pulse + Audio Mute */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 8, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => onOpenRpsGame('packs')}
            className="brass-frame font-mono"
            title="Royale Coins — Tap to open Shinobi Booster Packs!"
            style={{
              height: 34,
              padding: isMobile ? '0 9px' : '0 12px',
              borderRadius: 999,
              borderColor: 'rgba(246, 206, 110, 0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              color: '#FDE68A',
              fontSize: isMobile ? 11 : 12,
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            <Coins size={14} color="#F59E0B" />
            {profile.coins}
          </button>

          <button
            type="button"
            onClick={() => setDockTab('chat')}
            className="velvet-glass font-mono"
            title="Live Online Players & World Chat"
            style={{
              height: 34,
              padding: '0 9px',
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              color: '#6EE7B7',
              fontSize: 10.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#10B981',
                boxShadow: '0 0 8px #10B981'
              }}
            />
            {onlineCount}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="velvet-glass"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: muted ? '#FB7185' : '#34D399'
            }}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </header>

      {/* ==================== MAIN SCROLLABLE GAME STAGE ==================== */}
      <main
        className="no-scrollbar"
        style={{
          flex: 1,
          position: 'relative',
          zIndex: 10,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: isMobile ? '12px 14px 86px' : '18px 28px 94px',
          maxWidth: 1180,
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? 12 : 16
        }}
      >
        {(errorMessage || busyMessage) && (
          <div
            className="font-mono"
            style={{
              padding: '9px 14px',
              borderRadius: 10,
              border: `1px solid ${errorMessage ? '#E11D48' : '#10B981'}`,
              background: errorMessage ? 'rgba(190, 18, 60, 0.25)' : 'rgba(5, 150, 105, 0.22)',
              color: errorMessage ? '#FDA4AF' : '#A7F3D0',
              fontSize: 11.5
            }}
          >
            {errorMessage ?? busyMessage}
          </div>
        )}

        {/* ==================== TAB 1: ARENA GAME LAUNCHER ==================== */}
        {dockTab === 'arena' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 12 : 16, flex: 1 }}>
            {/* Dual-Game Arcade Cartridge Selector */}
            {!activeRoomCode && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                  maxWidth: 520,
                  width: '100%',
                  margin: '0 auto',
                  padding: 4,
                  borderRadius: 14,
                  background: 'rgba(6, 9, 13, 0.85)',
                  border: '1px solid rgba(229, 185, 92, 0.22)'
                }}
              >
                <button
                  type="button"
                  onClick={() => setFeaturedGame('uno')}
                  className="font-display"
                  style={{
                    position: 'relative',
                    padding: isMobile ? '9px 8px' : '10px 14px',
                    borderRadius: 10,
                    border: 'none',
                    background: 'transparent',
                    color: featuredGame === 'uno' ? '#090D12' : '#CBD5E1',
                    fontWeight: 800,
                    fontSize: isMobile ? 12 : 13,
                    letterSpacing: '0.07em',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    zIndex: 1
                  }}
                >
                  {featuredGame === 'uno' && (
                    <motion.span
                      layoutId="gameModePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 10,
                        background: 'linear-gradient(180deg, #FFE082 0%, #D99B26 100%)',
                        zIndex: -1
                      }}
                    />
                  )}
                  <Flame size={14} />
                  UNO ROYALE
                </button>

                <button
                  type="button"
                  onClick={() => setFeaturedGame('rps')}
                  className="font-display"
                  style={{
                    position: 'relative',
                    padding: isMobile ? '9px 8px' : '10px 14px',
                    borderRadius: 10,
                    border: 'none',
                    background: 'transparent',
                    color: featuredGame === 'rps' ? '#FFFFFF' : '#CBD5E1',
                    fontWeight: 800,
                    fontSize: isMobile ? 12 : 13,
                    letterSpacing: '0.07em',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    zIndex: 1
                  }}
                >
                  {featuredGame === 'rps' && (
                    <motion.span
                      layoutId="gameModePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, #E11D48 0%, #D97706 100%)',
                        zIndex: -1
                      }}
                    />
                  )}
                  <Swords size={14} />
                  SHINOBI RPS (59)
                </button>
              </div>
            )}

            {/* ACTIVE SQUAD ROOM PANEL (When Hosted or Joined) */}
            {activeRoomCode ? (
              <div
                className="brass-frame"
                style={{
                  maxWidth: 680,
                  width: '100%',
                  margin: '0 auto',
                  padding: isMobile ? 16 : 22,
                  borderRadius: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div className="font-mono" style={{ fontSize: 10, color: '#34D399', letterSpacing: '0.16em' }}>
                      LIVE SQUAD ROOM • VOICE READY
                    </div>
                    <div className="font-display" style={{ fontSize: isMobile ? 26 : 32, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.14em' }}>
                      {activeRoomCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={copyInvite}
                    className="font-mono"
                    style={{
                      padding: '8px 14px',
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
                    {copied ? 'COPIED!' : 'COPY INVITE'}
                  </button>
                </div>

                <div className="font-mono" style={{ fontSize: 10.5, color: '#9CA3AF' }}>
                  SEATS FILLED: {squadPeers.length}/{rules.targetPlayers} (SMART AI FILLS OPEN SEATS)
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                  {squadPeers.map((peer) => {
                    const peerSpeaking = speakingIds.includes(peer.id);
                    const peerHex = SUIT_PALETTES[peer.color]?.hex ?? '#F8FAFC';
                    return (
                      <div
                        key={peer.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: 'rgba(6, 9, 13, 0.82)',
                          border: `1px solid ${
                            peerSpeaking ? '#10B981' : peer.id === hostId ? 'rgba(229,185,92,0.45)' : 'rgba(255,255,255,0.1)'
                          }`,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <AgentAvatar avatarUrl={peer.avatarUrl} codename={peer.codename} colorHex={peerHex} size={26} />
                          <span
                            className="font-display"
                            style={{ fontWeight: 700, fontSize: 13, color: peerHex, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                          >
                            {peer.codename}
                          </span>
                          {peerSpeaking && <Mic size={12} color="#10B981" />}
                        </div>
                        <span className="font-mono" style={{ fontSize: 9.5, color: peer.id === hostId ? '#F6CE6E' : '#34D399' }}>
                          {peer.id === hostId ? 'HOST' : `LVL ${peer.level}`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Squad Voice & Chat Panel */}
                <div
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'rgba(6, 9, 13, 0.8)',
                    border: '1px solid rgba(52, 211, 153, 0.25)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="font-mono" style={{ fontSize: 10, color: '#6EE7B7', fontWeight: 700 }}>
                      GROUP VOICE & SQUAD CHAT
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {!voiceJoined ? (
                        <button
                          type="button"
                          onClick={onJoinVoice}
                          className="btn-emerald font-mono"
                          style={{ padding: '5px 11px', borderRadius: 999, fontSize: 10, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
                        >
                          <PhoneCall size={12} /> JOIN VOICE
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={onToggleMic}
                            className="font-mono"
                            style={{
                              padding: '5px 9px',
                              borderRadius: 999,
                              border: '1px solid rgba(255,255,255,0.14)',
                              background: micMuted ? 'rgba(190,18,60,0.35)' : 'rgba(16,185,129,0.22)',
                              color: micMuted ? '#FDA4AF' : '#6EE7B7',
                              fontSize: 10,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            {micMuted ? <MicOff size={12} /> : <Mic size={12} />}
                            {micMuted ? 'MUTED' : 'LIVE'}
                          </button>
                          <button
                            type="button"
                            onClick={onToggleDeafen}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              border: '1px solid rgba(255,255,255,0.14)',
                              background: deafened ? 'rgba(190,18,60,0.35)' : 'rgba(16,22,30,0.9)',
                              color: deafened ? '#FDA4AF' : '#D1D5DB',
                              display: 'grid',
                              placeItems: 'center',
                              cursor: 'pointer'
                            }}
                          >
                            <Headphones size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={onLeaveVoice}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              border: '1px solid rgba(251,113,133,0.4)',
                              background: 'rgba(190,18,60,0.25)',
                              color: '#FDA4AF',
                              display: 'grid',
                              placeItems: 'center',
                              cursor: 'pointer'
                            }}
                          >
                            <PhoneOff size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {voiceStatusMsg && (
                    <div className="font-mono" style={{ fontSize: 10, color: '#FDE68A' }}>{voiceStatusMsg}</div>
                  )}

                  <div style={{ maxHeight: 92, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {squadChatMessages.length === 0 ? (
                      <div className="font-mono" style={{ fontSize: 10.5, color: '#64748B' }}>
                        Squad chat ready — talk before dealing cards!
                      </div>
                    ) : (
                      squadChatMessages.slice(-8).map((m) => (
                        <div key={m.id} style={{ fontSize: 11.5, lineHeight: 1.3 }}>
                          <strong style={{ color: SUIT_PALETTES[m.senderColor]?.hex ?? '#F6CE6E' }}>{m.senderName}: </strong>
                          <span style={{ color: '#E5E7EB' }}>{m.text}</span>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      value={squadDraft}
                      maxLength={120}
                      onChange={(e) => setSquadDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitSquadMsg();
                      }}
                      placeholder="Message your squad..."
                      style={{
                        flex: 1,
                        background: 'rgba(14, 19, 27, 0.92)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: 8,
                        padding: '7px 10px',
                        color: '#FAF8F2',
                        fontSize: 12,
                        outline: 'none'
                      }}
                    />
                    <button
                      type="button"
                      onClick={submitSquadMsg}
                      style={{
                        width: 34,
                        borderRadius: 8,
                        border: '1px solid rgba(52,211,153,0.45)',
                        background: 'rgba(16,185,129,0.2)',
                        color: '#6EE7B7',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Send size={13} />
                    </button>
                  </div>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={() => onStartSquadMatch(rules)}
                    className="btn-gold font-display"
                    style={{ padding: '14px 18px', borderRadius: 12, fontSize: 17, fontWeight: 800, letterSpacing: '0.07em', cursor: 'pointer' }}
                  >
                    DEAL CARDS & START MATCH
                  </button>
                ) : (
                  <div className="font-mono" style={{ textAlign: 'center', fontSize: 11, color: '#6EE7B7', padding: 10 }}>
                    CONNECTED — WAITING FOR HOST TO DEAL...
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void onLeaveRoom()}
                  className="font-mono"
                  style={{ background: 'transparent', border: 'none', color: '#9CA3AF', fontSize: 11, cursor: 'pointer' }}
                >
                  LEAVE SQUAD ROOM
                </button>
              </div>
            ) : (
              /* ==================== LIVE VISUAL GAME SHOWCASE STAGE ==================== */
              <AnimatePresence mode="wait">
                {featuredGame === 'uno' ? (
                  <motion.div
                    key="stage_uno"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: isMobile ? 14 : 20
                    }}
                  >
                    {/* Visual Centerpiece: Interactive Fanned Chaos Cards */}
                    <div
                      style={{
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingTop: isMobile ? 8 : 16,
                        position: 'relative'
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          width: isMobile ? 260 : 420,
                          height: isMobile ? 150 : 210,
                          borderRadius: '50%',
                          background: 'radial-gradient(circle, rgba(229,185,92,0.22) 0%, rgba(16,185,129,0.08) 50%, transparent 74%)',
                          pointerEvents: 'none'
                        }}
                      />

                      <div className="font-crest" style={{ fontSize: isMobile ? 22 : 30, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.1em', textAlign: 'center', textShadow: '0 4px 20px rgba(0,0,0,0.85)' }}>
                        UNO: SHADOW ROYALE
                      </div>
                      <div className="font-mono" style={{ fontSize: 10, color: '#6EE7B7', letterSpacing: '0.16em', marginTop: 2, marginBottom: isMobile ? 14 : 20 }}>
                        {rules.targetPlayers}P PODIUM • {rules.deckMode === 'chaos' ? 'CHAOS +6 / DUEL / SWAP' : 'CLASSIC 108'} • LIVE VOICE
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          height: isMobile ? 126 : 168
                        }}
                      >
                        {SHOWCASE_CARDS.map((item, idx) => {
                          const active = hoveredCardIdx === idx;
                          return (
                            <motion.div
                              key={item.card.id}
                              onMouseEnter={() => setHoveredCardIdx(idx)}
                              onClick={() => setHoveredCardIdx(idx)}
                              animate={{
                                y: active ? item.lift - 14 : item.lift,
                                rotate: active ? item.tilt * 0.45 : item.tilt,
                                scale: active ? 1.12 : 0.96
                              }}
                              transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                              style={{
                                marginLeft: idx === 0 ? 0 : isMobile ? -26 : -28,
                                zIndex: active ? 20 : idx + 1,
                                cursor: 'pointer'
                              }}
                            >
                              <UnoCard card={item.card} size={isMobile ? 'sm' : 'lg'} playable={active} />
                            </motion.div>
                          );
                        })}
                      </div>

                      {/* Sleek Floating Card Tooltip Pill */}
                      <div
                        className="velvet-glass"
                        style={{
                          marginTop: isMobile ? 10 : 16,
                          padding: '7px 14px',
                          borderRadius: 999,
                          borderColor: 'rgba(229, 185, 92, 0.34)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          maxWidth: '94%'
                        }}
                      >
                        <Sparkles size={13} color="#F6CE6E" style={{ flexShrink: 0 }} />
                        <span className="font-mono" style={{ fontSize: 10.5, color: '#FDE68A', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {featuredInfo.title}:
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            color: '#CBD5E1',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {featuredInfo.desc}
                        </span>
                      </div>
                    </div>

                    {/* Tactile Launch Deck (Thumb-First) */}
                    <div
                      style={{
                        width: '100%',
                        maxWidth: 560,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onStartSolo(rules)}
                        className="btn-gold"
                        style={{
                          padding: isMobile ? '15px 18px' : '17px 24px',
                          borderRadius: 16,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                      >
                        <div>
                          <div className="font-display" style={{ fontSize: isMobile ? 21 : 24, fontWeight: 800, letterSpacing: '0.07em' }}>
                            PLAY SOLO ARENA
                          </div>
                          <div className="font-mono" style={{ fontSize: 10, opacity: 0.85, marginTop: 2 }}>
                            {rules.targetPlayers} PLAYERS • {rules.deckMode.toUpperCase()} DECK • +100 🪙 WIN BONUS
                          </div>
                        </div>
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 12,
                            background: 'rgba(9, 13, 18, 0.2)',
                            display: 'grid',
                            placeItems: 'center'
                          }}
                        >
                          <Zap size={22} />
                        </div>
                      </button>

                      {/* Online Squad Create + Join Code Row */}
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
                        <button
                          type="button"
                          onClick={() => void onCreateRoom(rules)}
                          className="btn-emerald"
                          style={{
                            padding: '13px 16px',
                            borderRadius: 14,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <div>
                            <div className="font-display" style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.06em' }}>
                              CREATE SQUAD ROOM
                            </div>
                            <div className="font-mono" style={{ fontSize: 9.5, opacity: 0.85 }}>
                              FRIENDS + LIVE VOICE
                            </div>
                          </div>
                          <Users size={19} />
                        </button>

                        <div
                          className="velvet-glass"
                          style={{
                            borderRadius: 14,
                            padding: 7,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6
                          }}
                        >
                          <input
                            value={joinCode}
                            onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                            placeholder="ROOM CODE"
                            className="font-mono"
                            style={{
                              flex: 1,
                              minWidth: 0,
                              background: 'transparent',
                              border: 'none',
                              color: '#FAF8F2',
                              fontSize: 13,
                              fontWeight: 700,
                              letterSpacing: '0.14em',
                              paddingLeft: 8,
                              outline: 'none'
                            }}
                          />
                          <button
                            type="button"
                            disabled={joinCode.length < 4}
                            onClick={() => void onJoinRoom(joinCode)}
                            className="font-display"
                            style={{
                              padding: '9px 14px',
                              borderRadius: 10,
                              border: '1px solid rgba(229,185,92,0.55)',
                              background: joinCode.length >= 4 ? '#E5B95C' : 'rgba(229,185,92,0.14)',
                              color: joinCode.length >= 4 ? '#090D12' : '#E5B95C',
                              fontWeight: 800,
                              fontSize: 12,
                              cursor: joinCode.length >= 4 ? 'pointer' : 'default'
                            }}
                          >
                            JOIN
                          </button>
                        </div>
                      </div>

                      {/* Compact Quick-Rule Strip + Expandable Settings */}
                      <div className="velvet-glass" style={{ borderRadius: 14, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 9 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            {(['chaos', 'classic'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setRules((r) => ({ ...r, deckMode: m }))}
                                className="font-mono"
                                style={{
                                  padding: '5px 9px',
                                  borderRadius: 8,
                                  border: rules.deckMode === m ? '1px solid #E5B95C' : '1px solid rgba(255,255,255,0.1)',
                                  background: rules.deckMode === m ? 'rgba(229,185,92,0.2)' : 'rgba(6,9,13,0.65)',
                                  color: rules.deckMode === m ? '#FDE68A' : '#9CA3AF',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                {m === 'chaos' ? 'CHAOS' : 'CLASSIC'}
                              </button>
                            ))}
                            {([2, 3, 4] as const).map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setRules((r) => ({ ...r, targetPlayers: n }))}
                                className="font-mono"
                                style={{
                                  padding: '5px 9px',
                                  borderRadius: 8,
                                  border: rules.targetPlayers === n ? '1px solid #34D399' : '1px solid rgba(255,255,255,0.1)',
                                  background: rules.targetPlayers === n ? 'rgba(16,185,129,0.2)' : 'rgba(6,9,13,0.65)',
                                  color: rules.targetPlayers === n ? '#6EE7B7' : '#9CA3AF',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                {n}P
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => setShowRulesDrawer((v) => !v)}
                            className="font-mono"
                            style={{
                              padding: '5px 9px',
                              borderRadius: 8,
                              border: '1px solid rgba(255,255,255,0.12)',
                              background: showRulesDrawer ? 'rgba(229,185,92,0.18)' : 'transparent',
                              color: showRulesDrawer ? '#FDE68A' : '#CBD5E1',
                              fontSize: 10,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            <Settings2 size={12} /> RULES & BACKS
                          </button>
                        </div>

                        {showRulesDrawer && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {(
                                [
                                  ['stackingEnabled', '+2/+4/+6 Stack'],
                                  ['drawUntilMatch', 'Draw Until Match'],
                                  ['sevenZeroSwap', '7-0 Swap']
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
                                    border: rules[key] ? '1px solid rgba(16,185,129,0.6)' : '1px solid rgba(255,255,255,0.1)',
                                    background: rules[key] ? 'rgba(16,185,129,0.15)' : 'rgba(6,9,13,0.65)',
                                    color: rules[key] ? '#6EE7B7' : '#9CA3AF',
                                    fontSize: 10,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {rules[key] ? '✓ ' : ''}{label}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => setRules((r) => ({ ...r, turnTimeSec: r.turnTimeSec === 25 ? 15 : 25 }))}
                                className="font-mono"
                                style={{
                                  padding: '4px 9px',
                                  borderRadius: 999,
                                  border: '1px solid rgba(229,185,92,0.45)',
                                  background: 'rgba(229,185,92,0.14)',
                                  color: '#FDE68A',
                                  fontSize: 10,
                                  cursor: 'pointer'
                                }}
                              >
                                TIMER: {rules.turnTimeSec}s
                              </button>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span className="font-mono" style={{ fontSize: 9.5, color: '#9CA3AF' }}>CARD BACK:</span>
                              {BACK_CHOICES.map((b) => (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => selectCardBack(b.id)}
                                  className="font-mono"
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 999,
                                    border: profile.cardBack === b.id ? `1.5px solid ${b.hex}` : '1px solid rgba(255,255,255,0.1)',
                                    background: profile.cardBack === b.id ? `${b.hex}28` : 'rgba(6,9,13,0.6)',
                                    color: profile.cardBack === b.id ? '#FAF8F2' : '#9CA3AF',
                                    fontSize: 9.5,
                                    fontWeight: 700,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {b.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  /* ==================== SHINOBI CLASH FEATURED STAGE ==================== */
                  <motion.div
                    key="stage_rps"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22 }}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: isMobile ? 14 : 20
                    }}
                  >
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: isMobile ? 8 : 14 }}>
                      <div className="font-crest" style={{ fontSize: isMobile ? 22 : 30, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.1em', textAlign: 'center' }}>
                        SHINOBI CLASH: RPS TCG
                      </div>
                      <div className="font-mono" style={{ fontSize: 10, color: '#FDA4AF', letterSpacing: '0.14em', marginTop: 2, marginBottom: isMobile ? 14 : 18 }}>
                        59 COLLECTIBLE CARDS • ✊ ROCK • ✋ PAPER • ✌️ SCISSORS (1.45× CRIT)
                      </div>

                      {/* 3 Real Mythic/Legendary WebP Cards Fanned */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: isMobile ? 156 : 210 }}>
                        {FEATURED_SHINOBI_IDS.map((id, idx) => {
                          const c = RPS_CARD_MAP[id];
                          if (!c) return null;
                          const rot = idx === 0 ? -12 : idx === 2 ? 12 : 0;
                          const y = idx === 1 ? -10 : 8;
                          return (
                            <motion.div
                              key={c.id}
                              whileHover={{ y: y - 14, scale: 1.07, zIndex: 25 }}
                              onClick={() => onOpenRpsGame('arena')}
                              style={{
                                width: isMobile ? 104 : 138,
                                height: isMobile ? 148 : 198,
                                borderRadius: 12,
                                overflow: 'hidden',
                                border: idx === 1 ? '2px solid #F6CE6E' : '1.5px solid rgba(244, 63, 94, 0.7)',
                                boxShadow: idx === 1 ? '0 0 28px rgba(246, 206, 110, 0.5)' : '0 12px 24px rgba(0,0,0,0.75)',
                                marginLeft: idx === 0 ? 0 : isMobile ? -22 : -24,
                                transform: `rotate(${rot}deg) translateY(${y}px)`,
                                zIndex: idx === 1 ? 15 : 5,
                                cursor: 'pointer',
                                background: '#0A0E14'
                              }}
                            >
                              <img
                                src={c.image}
                                alt={c.name}
                                loading="eager"
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ width: '100%', maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => onOpenRpsGame('arena')}
                        className="btn-gold"
                        style={{
                          padding: isMobile ? '15px 18px' : '17px 24px',
                          borderRadius: 16,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                      >
                        <div>
                          <div className="font-display" style={{ fontSize: isMobile ? 21 : 24, fontWeight: 800, letterSpacing: '0.07em' }}>
                            ENTER SHINOBI ARENA
                          </div>
                          <div className="font-mono" style={{ fontSize: 10, opacity: 0.85, marginTop: 2 }}>
                            SOLO BO5 & 1v1 ONLINE • +85 🪙 & +115 XP PER WIN
                          </div>
                        </div>
                        <Swords size={24} />
                      </button>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <button
                          type="button"
                          onClick={() => onOpenRpsGame('packs')}
                          className="btn-crimson"
                          style={{
                            padding: '13px 14px',
                            borderRadius: 14,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            textAlign: 'left'
                          }}
                        >
                          <div>
                            <div className="font-display" style={{ fontSize: isMobile ? 13.5 : 15, fontWeight: 800 }}>
                              OPEN PACKS
                            </div>
                            <div className="font-mono" style={{ fontSize: 9.5, opacity: 0.9 }}>
                              {SHINOBI_PACK_COST} 🪙 • FOIL RARE+
                            </div>
                          </div>
                          <PackageOpen size={19} />
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenRpsGame('vault')}
                          className="velvet-glass"
                          style={{
                            padding: '13px 14px',
                            borderRadius: 14,
                            borderColor: 'rgba(229, 185, 92, 0.35)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            cursor: 'pointer',
                            textAlign: 'left',
                            color: '#FDE68A'
                          }}
                        >
                          <div>
                            <div className="font-display" style={{ fontSize: isMobile ? 13.5 : 15, fontWeight: 800 }}>
                              59-CARD VAULT
                            </div>
                            <div className="font-mono" style={{ fontSize: 9.5, color: '#9CA3AF' }}>
                              BUILD 5-CARD DECK
                            </div>
                          </div>
                          <Layers size={19} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        )}

        {/* ==================== TAB 2: LIVE SQUAD ROOMS ==================== */}
        {dockTab === 'rooms' && (
          <div className="brass-frame" style={{ padding: isMobile ? 16 : 22, borderRadius: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 8 }}>
              <div>
                <div className="font-crest" style={{ fontSize: isMobile ? 17 : 20, fontWeight: 800, color: '#F6CE6E' }}>
                  LIVE ONLINE ROOMS
                </div>
                <div className="font-mono" style={{ fontSize: 10, color: '#9CA3AF' }}>
                  TAP ANY ROOM TO JOIN WITH VOICE CHAT
                </div>
              </div>
              <button
                type="button"
                onClick={onRefreshDirectory}
                className="velvet-glass font-mono"
                style={{ padding: '7px 12px', borderRadius: 999, color: '#6EE7B7', fontSize: 10.5, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
              >
                <RefreshCw size={12} /> REFRESH
              </button>
            </div>

            {openRooms.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 12px' }}>
                <div className="font-mono" style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 14 }}>
                  No public rooms active right now — spin up your own table!
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDockTab('arena');
                    void onCreateRoom(rules);
                  }}
                  className="btn-emerald font-display"
                  style={{ padding: '11px 22px', borderRadius: 12, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}
                >
                  CREATE NEW SQUAD ROOM
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
                {openRooms.map((room) => (
                  <div
                    key={room.code}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: 'rgba(6, 9, 13, 0.82)',
                      border: '1px solid rgba(229, 185, 92, 0.24)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 20, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.1em' }}>
                        {room.code}
                      </div>
                      <div className="font-mono" style={{ fontSize: 10, color: '#9CA3AF' }}>
                        HOST: {room.host_codename} • {room.player_count}/{room.max_players}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDockTab('arena');
                        void onJoinRoom(room.code);
                      }}
                      className="btn-gold font-display"
                      style={{ padding: '8px 16px', borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
                    >
                      JOIN
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: PACKS & DECK VAULT ==================== */}
        {dockTab === 'cards' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Featured Booster Pack Banner */}
            <div
              className="brass-frame animate-pack-glow"
              style={{
                padding: isMobile ? 16 : 22,
                borderRadius: 18,
                borderColor: '#F6CE6E',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 14
              }}
            >
              <div>
                <div className="font-mono" style={{ fontSize: 10, color: '#FDE68A', letterSpacing: '0.16em' }}>
                  SHINOBI BOOSTER PACKS • GUARANTEED RARE+ FOIL SLOT
                </div>
                <div className="font-crest" style={{ fontSize: isMobile ? 20 : 24, fontWeight: 800, color: '#FAF8F2', marginTop: 4 }}>
                  TEAR OPEN A 3-CARD SHINOBI PACK
                </div>
                <div className="font-mono" style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>
                  BALANCE: {profile.coins} 🪙 • PACKS OPENED: {profile.packsOpened} • COLLECTED: {profile.collectedRpsIds.length}/59
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenRpsGame('packs')}
                className="btn-gold font-display"
                style={{
                  padding: '12px 20px',
                  borderRadius: 12,
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <PackageOpen size={18} />
                OPEN PACK ({SHINOBI_PACK_COST} 🪙)
              </button>
            </div>

            {/* UNO Chaos Cards Codex */}
            <div className="brass-frame" style={{ padding: isMobile ? 14 : 20, borderRadius: 18 }}>
              <div className="font-crest" style={{ fontSize: 17, fontWeight: 800, color: '#F6CE6E', marginBottom: 12 }}>
                UNO ROYALE CHAOS ARSENAL
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(250px, 1fr))', gap: 10 }}>
                {SHOWCASE_CARDS.map((item) => (
                  <div
                    key={item.card.id}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'rgba(6, 9, 13, 0.8)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12
                    }}
                  >
                    <UnoCard card={item.card} size="xs" />
                    <div>
                      <div className="font-display" style={{ fontSize: 13.5, fontWeight: 700, color: '#FDE68A' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 2, lineHeight: 1.35 }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: GLOBAL WORLD CHAT ==================== */}
        {dockTab === 'chat' && (
          <div
            className="brass-frame"
            style={{
              flex: 1,
              padding: isMobile ? 14 : 20,
              borderRadius: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              minHeight: isMobile ? 360 : 440
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={18} color="#34D399" />
                <span className="font-crest" style={{ fontSize: 17, fontWeight: 800, color: '#F6CE6E' }}>
                  GLOBAL WORLD LOUNGE
                </span>
              </div>
              <span className="font-mono" style={{ fontSize: 10.5, color: '#6EE7B7' }}>
                ● {onlineCount} ONLINE
              </span>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                padding: 10,
                borderRadius: 12,
                background: 'rgba(6, 9, 13, 0.78)',
                border: '1px solid rgba(255,255,255,0.06)'
              }}
            >
              {worldMessages.length === 0 ? (
                <div className="font-mono" style={{ fontSize: 11.5, color: '#64748B', padding: 14 }}>
                  World Chat is live — invite players, share room codes, or brag about a Mythic pull!
                </div>
              ) : (
                worldMessages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      padding: '8px 11px',
                      borderRadius: 10,
                      background: 'rgba(14, 19, 27, 0.92)',
                      borderLeft: `3px solid ${SUIT_PALETTES[m.senderColor]?.hex ?? '#E5B95C'}`
                    }}
                  >
                    <div className="font-mono" style={{ fontSize: 10, display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <strong style={{ color: SUIT_PALETTES[m.senderColor]?.hex ?? '#F6CE6E' }}>{m.senderName}</strong>
                      <span style={{ color: '#6EE7B7' }}>LVL {m.senderLevel}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: '#F5F2EB' }}>{m.text}</div>
                  </div>
                ))
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={worldDraft}
                maxLength={140}
                onChange={(e) => setWorldDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitWorldMsg();
                }}
                placeholder="Type to everyone online..."
                style={{
                  flex: 1,
                  background: 'rgba(6, 9, 13, 0.9)',
                  border: '1px solid rgba(229, 185, 92, 0.3)',
                  borderRadius: 999,
                  padding: '10px 14px',
                  color: '#FAF8F2',
                  fontSize: 12.5,
                  outline: 'none'
                }}
              />
              <button
                type="button"
                onClick={submitWorldMsg}
                className="btn-emerald"
                style={{ width: 42, height: 42, borderRadius: '50%', display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: GLOBAL LEADERBOARD ==================== */}
        {dockTab === 'ranks' && (
          <div className="brass-frame" style={{ padding: isMobile ? 14 : 22, borderRadius: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Trophy size={18} color="#F6CE6E" />
                <span className="font-crest" style={{ fontSize: 18, fontWeight: 800, color: '#F6CE6E' }}>
                  GLOBAL LEADERBOARD
                </span>
              </div>
              <button
                type="button"
                onClick={onRefreshDirectory}
                className="velvet-glass font-mono"
                style={{ padding: '6px 11px', borderRadius: 999, color: '#6EE7B7', fontSize: 10, cursor: 'pointer' }}
              >
                REFRESH
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {leaderboard.length === 0 ? (
                <div className="font-mono" style={{ fontSize: 12, color: '#9CA3AF', padding: 20, textAlign: 'center' }}>
                  Finish a match to claim #1 on the leaderboard!
                </div>
              ) : (
                leaderboard.map((entry, idx) => {
                  const lvl = getLevelProgress(entry.tasks_completed ?? 0);
                  return (
                    <div
                      key={entry.id}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'rgba(6, 9, 13, 0.82)',
                        border: `1px solid ${idx === 0 ? '#F6CE6E' : 'rgba(255,255,255,0.08)'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span className="font-display" style={{ fontSize: 15, fontWeight: 800, color: idx === 0 ? '#F6CE6E' : idx === 1 ? '#E2E8F0' : idx === 2 ? '#F59E0B' : '#64748B', width: 28 }}>
                          #{idx + 1}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="font-display" style={{ fontSize: 14, fontWeight: 700, color: SUIT_PALETTES[entry.suit_color]?.hex ?? '#FAF8F2', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {entry.codename}
                          </div>
                          <div className="font-mono" style={{ fontSize: 9.5, color: '#9CA3AF' }}>
                            LVL {lvl.level} • {entry.wins}W / {entry.matches_played}M
                          </div>
                        </div>
                      </div>
                      <span className="font-mono" style={{ fontSize: 11.5, color: '#34D399', fontWeight: 700, flexShrink: 0 }}>
                        {(entry.tasks_completed ?? 0).toLocaleString()} XP
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>

      {/* ==================== NATIVE BOTTOM GAME NAVIGATION DOCK ==================== */}
      <nav
        aria-label="Game Navigation"
        style={{
          position: 'fixed',
          bottom: isMobile ? 0 : 14,
          left: isMobile ? 0 : '50%',
          right: isMobile ? 0 : undefined,
          transform: isMobile ? undefined : 'translateX(-50%)',
          zIndex: 35,
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: isMobile ? 2 : 6,
          padding: isMobile ? '6px 8px max(8px, env(safe-area-inset-bottom))' : '6px 10px',
          borderRadius: isMobile ? '18px 18px 0 0' : 999,
          width: isMobile ? '100%' : 'min(560px, 92vw)',
          background: 'linear-gradient(180deg, rgba(14, 19, 26, 0.96) 0%, rgba(6, 9, 13, 0.99) 100%)',
          borderTop: '1px solid rgba(229, 185, 92, 0.28)',
          border: isMobile ? undefined : '1px solid rgba(229, 185, 92, 0.3)',
          boxShadow: '0 -10px 30px rgba(0, 0, 0, 0.7)'
        }}
      >
        {(
          [
            ['arena', 'ARENA', Gamepad2],
            ['rooms', 'ROOMS', Users],
            ['cards', 'PACKS', PackageOpen],
            ['chat', 'CHAT', Globe],
            ['ranks', 'RANKS', Trophy]
          ] as const
        ).map(([id, label, Icon]) => {
          const active = dockTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setDockTab(id);
                if (id === 'rooms' || id === 'ranks') onRefreshDirectory();
              }}
              style={{
                position: 'relative',
                padding: isMobile ? '6px 2px' : '7px 10px',
                borderRadius: isMobile ? 12 : 999,
                border: 'none',
                background: 'transparent',
                color: active ? '#090D12' : '#9CA3AF',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                zIndex: 1
              }}
            >
              {active && (
                <motion.span
                  layoutId="bottomDockActive"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: isMobile ? 12 : 999,
                    background: 'linear-gradient(180deg, #FFE082 0%, #D99B26 100%)',
                    zIndex: -1,
                    boxShadow: '0 4px 14px rgba(217, 155, 38, 0.38)'
                  }}
                />
              )}
              <Icon size={isMobile ? 17 : 16} strokeWidth={active ? 2.4 : 2} />
              <span className="font-mono" style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.06em' }}>
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Dedicated Agent Profile Modal */}
      {profileOpen && (
        <ProfileModal
          profile={profile}
          onSave={(patch) => onUpdateProfile(patch)}
          onClose={() => setProfileOpen(false)}
        />
      )}
    </div>
  );
}
