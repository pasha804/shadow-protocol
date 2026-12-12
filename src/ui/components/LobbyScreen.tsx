import React, { useEffect, useRef, useState } from 'react';
import anime from 'animejs';
import { motion } from 'motion/react';
import {
  Copy,
  Crosshair,
  Cpu,
  Radio,
  RefreshCw,
  Shield,
  Users,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import {
  SUIT_PALETTES,
  type GadgetId,
  type MatchSettings,
  type PlayerProfile,
  type RoomDirectoryEntry,
  type SuitColor
} from '../../types/game';
import type { PresencePeer } from '../../network/networkAdapter';
import type { LeaderboardEntry } from '../../network/supabaseClient';
import { AgentAvatar } from './AgentAvatar';
import { BrandCrest } from './BrandCrest';

interface LobbyScreenProps {
  profile: PlayerProfile;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onStartSolo: (settings: MatchSettings) => void;
  onCreateRoom: (settings: MatchSettings) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onStartSquadMatch: () => void;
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

const GADGETS: Array<{ id: GadgetId; name: string; desc: string }> = [
  { id: 'emp_jammer', name: 'EMP JAMMER', desc: 'Disrupts nearby surveillance sensors' },
  { id: 'smoke_grenade', name: 'SMOKE CANISTER', desc: 'Tactical extraction cover' },
  { id: 'recon_drone', name: 'RECON DRONE', desc: 'Extended corridor scanner pulse' },
  { id: 'decoy_chip', name: 'DECOY CHIP', desc: 'Masks terminal decryption trail' }
];

type NavTab = 'lobby' | 'operations' | 'agents' | 'intel';

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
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
}) => {
  const [tab, setTab] = useState<NavTab>('lobby');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [settings, setSettings] = useState<MatchSettings>({
    moleCount: 1,
    killCooldownSec: 20,
    discussionSec: 45,
    botFill: true,
    targetPlayers: 6
  });

  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const tl = anime.timeline({ easing: 'spring(1, 80, 12, 0)' });
    tl.add({
      targets: rootRef.current.querySelectorAll('.stagger-card'),
      translateY: [24, 0],
      opacity: [0, 1],
      delay: anime.stagger(75),
      duration: 650
    });
  }, []);

  const isHost = !activeRoomCode || hostId === profile.id;
  const inviteUrl =
    typeof window !== 'undefined' && activeRoomCode
      ? `${window.location.origin}/?room=${activeRoomCode}`
      : '';

  const handleCopyInvite = () => {
    if (!inviteUrl) return;
    void navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const briefingAgents: Array<{ id: string; codename: string; color: SuitColor; status: string }> =
    activeRoomCode && squadPeers.length > 0
      ? squadPeers.map((p) => ({
          id: p.id,
          codename: p.codename,
          color: p.color,
          status: p.id === hostId ? 'LEADER' : 'READY'
        }))
      : [
          { id: profile.id, codename: profile.codename, color: profile.suitColor, status: 'YOU // READY' },
          { id: 'preview_2', codename: 'AGENT NOVA', color: 'teal', status: 'BOT // AI' },
          { id: 'preview_3', codename: 'AGENT REAPER', color: 'crimson', status: 'BOT // AI' },
          { id: 'preview_4', codename: 'AGENT GHOST', color: 'silver', status: 'BOT // AI' }
        ];

  return (
    <div
      ref={rootRef}
      className="tactical-grid-bg"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto'
      }}
    >
      {/* Top Navigation Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px',
          borderBottom: '1px solid var(--border-steel)',
          background: 'rgba(11, 15, 20, 0.92)',
          backdropFilter: 'blur(10px)',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <BrandCrest size={42} />

        <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              ['lobby', 'LOBBY'],
              ['operations', 'LIVE ROOMS'],
              ['agents', 'HOW TO PLAY'],
              ['intel', 'LEADERBOARD']
            ] as Array<[NavTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                if (id === 'operations' || id === 'intel') onRefreshDirectory();
              }}
              className="font-display"
              style={{
                padding: '8px 14px',
                borderRadius: 6,
                border: '1px solid transparent',
                borderBottom: tab === id ? '2px solid #2EC4B6' : '2px solid transparent',
                background: tab === id ? 'rgba(46, 196, 182, 0.12)' : 'transparent',
                color: tab === id ? '#2EC4B6' : '#94A3B8',
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: '0.1em',
                cursor: 'pointer'
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            className="tactical-panel"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 12px',
              borderRadius: 8
            }}
          >
            <Shield size={16} color="#F5A623" />
            <div>
              <input
                value={profile.codename}
                maxLength={16}
                onChange={(e) => onUpdateProfile({ codename: e.target.value.toUpperCase() })}
                aria-label="Agent Codename"
                className="font-display"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#F1F5F9',
                  fontWeight: 700,
                  fontSize: 14,
                  width: 112,
                  letterSpacing: '0.08em'
                }}
              />
              <div className="font-mono" style={{ fontSize: 10, color: '#94A3B8' }}>
                WINS: {profile.wins} // OPS: {profile.matchesPlayed}
              </div>
            </div>
          </div>

          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="tactical-panel"
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              color: muted ? '#E63946' : '#2EC4B6'
            }}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          padding: '20px 24px',
          maxWidth: 1320,
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 18
        }}
      >
        {(errorMessage || busyMessage) && (
          <div
            className="font-mono"
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              border: `1px solid ${errorMessage ? '#E63946' : '#2EC4B6'}`,
              background: errorMessage ? 'rgba(230,57,70,0.14)' : 'rgba(46,196,182,0.12)',
              color: errorMessage ? '#FDA4AF' : '#A7F3EC',
              fontSize: 12
            }}
          >
            {errorMessage ?? busyMessage}
          </div>
        )}

        {tab === 'lobby' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 20,
              alignItems: 'stretch'
            }}
          >
            {/* Left Tactical Action Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {!activeRoomCode ? (
                <>
                  <motion.button
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => onStartSolo(settings)}
                    className="stagger-card btn-gold"
                    style={{
                      padding: '20px 22px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '0.06em' }}>
                        PLAY SOLO OPS
                      </div>
                      <div className="font-mono" style={{ fontSize: 12, opacity: 0.82, marginTop: 3 }}>
                        INSTANT DEPLOY // SMART AI BOTS ({settings.targetPlayers} AGENTS)
                      </div>
                    </div>
                    <Crosshair size={28} />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => void onCreateRoom(settings)}
                    className="stagger-card btn-teal"
                    style={{
                      padding: '16px 22px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div className="font-display" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '0.06em' }}>
                        CREATE SQUAD ROOM
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, opacity: 0.82, marginTop: 2 }}>
                        ONLINE FRIENDS // SUPABASE REALTIME
                      </div>
                    </div>
                    <Users size={24} />
                  </motion.button>

                  <div
                    className="stagger-card tactical-panel"
                    style={{ padding: 14, borderRadius: 10, display: 'flex', gap: 8 }}
                  >
                    <input
                      value={joinCode}
                      maxLength={8}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="JOIN CODE: X7K9M2"
                      className="font-mono"
                      style={{
                        flex: 1,
                        background: '#0B0F14',
                        border: '1px solid var(--border-steel)',
                        borderRadius: 6,
                        padding: '10px 12px',
                        color: '#F1F5F9',
                        fontSize: 14,
                        letterSpacing: '0.14em',
                        outline: 'none'
                      }}
                    />
                    <button
                      onClick={() => joinCode.trim() && void onJoinRoom(joinCode)}
                      className="font-display"
                      style={{
                        padding: '0 18px',
                        borderRadius: 6,
                        border: '1px solid #3F546E',
                        background: '#1E2936',
                        color: '#F1F5F9',
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        cursor: 'pointer'
                      }}
                    >
                      JOIN
                    </button>
                  </div>
                </>
              ) : (
                <div
                  className="stagger-card tactical-panel"
                  style={{ padding: 18, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="font-mono" style={{ fontSize: 11, color: '#2EC4B6' }}>
                        ACTIVE SQUAD ROOM
                      </div>
                      <div className="font-display" style={{ fontSize: 28, fontWeight: 700, color: '#F5A623', letterSpacing: '0.16em' }}>
                        {activeRoomCode}
                      </div>
                    </div>
                    <button
                      onClick={handleCopyInvite}
                      className="font-mono"
                      style={{
                        padding: '8px 12px',
                        borderRadius: 6,
                        border: '1px solid #2EC4B6',
                        background: 'rgba(46,196,182,0.12)',
                        color: '#2EC4B6',
                        fontSize: 11,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <Copy size={14} />
                      {copied ? 'COPIED LINK!' : 'INVITE LINK'}
                    </button>
                  </div>

                  <div className="font-mono" style={{ fontSize: 12, color: '#94A3B8' }}>
                    OPERATIVES IN LOBBY: {squadPeers.length}/{settings.targetPlayers} (AI BOTS AUTO-FILL EMPTY SLOTS)
                  </div>

                  {isHost ? (
                    <button
                      onClick={onStartSquadMatch}
                      className="btn-gold font-display"
                      style={{
                        padding: '14px 18px',
                        borderRadius: 8,
                        fontSize: 18,
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        cursor: 'pointer'
                      }}
                    >
                      LAUNCH MISSION NOW
                    </button>
                  ) : (
                    <div className="font-mono" style={{ padding: 10, borderRadius: 6, background: '#0B0F14', color: '#F5A623', fontSize: 12 }}>
                      WAITING FOR SQUAD LEADER TO LAUNCH...
                    </div>
                  )}

                  <button
                    onClick={() => void onLeaveRoom()}
                    className="font-mono"
                    style={{
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1px solid #3F546E',
                      background: 'transparent',
                      color: '#94A3B8',
                      fontSize: 12,
                      cursor: 'pointer'
                    }}
                  >
                    LEAVE SQUAD ROOM
                  </button>
                </div>
              )}

              {/* Match Parameters */}
              <div className="stagger-card tactical-panel" style={{ padding: 14, borderRadius: 10 }}>
                <div className="font-display" style={{ fontSize: 13, fontWeight: 700, color: '#94A3B8', letterSpacing: '0.1em', marginBottom: 10 }}>
                  MISSION PARAMETERS
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                    AGENTS: {settings.targetPlayers}
                    <input
                      type="range"
                      min={4}
                      max={8}
                      value={settings.targetPlayers}
                      onChange={(e) => setSettings((s) => ({ ...s, targetPlayers: Number(e.target.value) }))}
                      style={{ width: '100%', accentColor: '#F5A623' }}
                    />
                  </label>
                  <label className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                    MOLES: {settings.moleCount}
                    <select
                      value={settings.moleCount}
                      onChange={(e) => setSettings((s) => ({ ...s, moleCount: Number(e.target.value) as 1 | 2 }))}
                      style={{
                        width: '100%',
                        marginTop: 4,
                        background: '#0B0F14',
                        color: '#F1F5F9',
                        border: '1px solid var(--border-steel)',
                        borderRadius: 4,
                        padding: '4px 6px'
                      }}
                    >
                      <option value={1}>1 MOLE</option>
                      <option value={2}>2 MOLES (6+)</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>

            {/* Center/Right Holographic Briefing Showcase */}
            <div
              className="stagger-card tactical-panel"
              style={{
                padding: 20,
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
                gridColumn: 'span 1'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-mono" style={{ fontSize: 11, color: '#2EC4B6', letterSpacing: '0.14em' }}>
                  SITE-09 OBSIDIAN // HOLOGRAPHIC BRIEFING
                </span>
                <span className="font-mono" style={{ fontSize: 11, color: '#64748B' }}>
                  AP-SOUTH-1 REALTIME
                </span>
              </div>

              {/* Stylized Squad Lineup over Hologram Table */}
              <div
                style={{
                  position: 'relative',
                  borderRadius: 10,
                  border: '1px solid rgba(46, 196, 182, 0.35)',
                  background:
                    'radial-gradient(circle at 50% 65%, rgba(46, 196, 182, 0.18) 0%, rgba(11, 15, 20, 0.9) 70%)',
                  padding: '24px 14px 18px',
                  display: 'flex',
                  justifyContent: 'space-around',
                  alignItems: 'flex-end',
                  flexWrap: 'wrap',
                  gap: 12
                }}
              >
                {briefingAgents.slice(0, 6).map((agent) => (
                  <div key={agent.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 9,
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: 'rgba(11,15,20,0.85)',
                        border: `1px solid ${SUIT_PALETTES[agent.color].hex}66`,
                        color: SUIT_PALETTES[agent.color].hex
                      }}
                    >
                      {agent.status}
                    </span>
                    <AgentAvatar color={agent.color} size={64} label={agent.codename} />
                  </div>
                ))}
              </div>

              {/* Squad Customization Strip */}
              <div>
                <div className="font-display" style={{ fontSize: 12, fontWeight: 700, color: '#94A3B8', letterSpacing: '0.12em', marginBottom: 8 }}>
                  SQUAD SUIT COLOR & TACTICAL GADGET
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {Object.values(SUIT_PALETTES).map((pal) => {
                    const selected = profile.suitColor === pal.id;
                    return (
                      <button
                        key={pal.id}
                        onClick={() => onUpdateProfile({ suitColor: pal.id })}
                        style={{
                          padding: '6px 10px',
                          borderRadius: 6,
                          border: selected ? `2px solid ${pal.hex}` : '1px solid var(--border-steel)',
                          background: selected ? `${pal.hex}22` : '#0B0F14',
                          color: pal.hex,
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6
                        }}
                        className="font-mono"
                      >
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: pal.hex }} />
                        {pal.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                  {GADGETS.map((g) => {
                    const active = profile.gadget === g.id;
                    return (
                      <button
                        key={g.id}
                        onClick={() => onUpdateProfile({ gadget: g.id })}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 6,
                          border: active ? '1px solid #F5A623' : '1px solid var(--border-steel)',
                          background: active ? 'rgba(245,166,35,0.12)' : '#0B0F14',
                          textAlign: 'left',
                          cursor: 'pointer'
                        }}
                      >
                        <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: active ? '#F5A623' : '#E2E8F0', display: 'flex', alignItems: 'center', gap: 5 }}>
                          {g.id === 'emp_jammer' && <Zap size={12} />}
                          {g.id === 'smoke_grenade' && <Radio size={12} />}
                          {g.id === 'recon_drone' && <Cpu size={12} />}
                          {g.id === 'decoy_chip' && <Shield size={12} />}
                          {g.name}
                        </div>
                        <div style={{ fontSize: 10, color: '#64748B', marginTop: 2 }}>{g.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'operations' && (
          <div className="tactical-panel" style={{ padding: 20, borderRadius: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: '#2EC4B6' }}>
                ACTIVE PUBLIC SQUAD ROOMS
              </div>
              <button
                onClick={onRefreshDirectory}
                className="font-mono"
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border-steel)',
                  background: '#0B0F14',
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
              <div className="font-mono" style={{ color: '#94A3B8', fontSize: 13, padding: 16 }}>
                No open lobbies right now — create a Squad Room from the Lobby tab and share the link with friends!
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {openRooms.map((room) => (
                  <div
                    key={room.code}
                    style={{
                      padding: 14,
                      borderRadius: 8,
                      border: '1px solid var(--border-steel)',
                      background: '#0B0F14',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div>
                      <div className="font-mono" style={{ fontSize: 15, fontWeight: 700, color: '#F5A623' }}>
                        {room.code}
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, color: '#94A3B8' }}>
                        HOST: {room.host_codename} • {room.player_count}/{room.max_players}
                      </div>
                    </div>
                    <button
                      onClick={() => void onJoinRoom(room.code)}
                      className="btn-teal font-display"
                      style={{ padding: '6px 12px', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      JOIN
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'agents' && (
          <div className="tactical-panel" style={{ padding: 20, borderRadius: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
            <div>
              <h3 className="font-display" style={{ color: '#2EC4B6', marginTop: 0 }}>OPERATIVES</h3>
              <p style={{ color: '#CBD5E1', fontSize: 13, lineHeight: 1.6 }}>
                Complete your 5 assigned hacking & calibration protocols across Site-09 Obsidian. Watch corridors using your directional flashlight cone and Security Hub CCTV feeds. Report neutralized agents (Q) and vote out The Mole during Emergency Briefings.
              </p>
            </div>
            <div>
              <h3 className="font-display" style={{ color: '#E63946', marginTop: 0 }}>THE MOLE</h3>
              <p style={{ color: '#CBD5E1', fontSize: 13, lineHeight: 1.6 }}>
                Blend in near task terminals. Use Air Duct Vents (E) to slip across rooms unseen, trigger Blackout / Comms Jam / Reactor Override sabotages, and perform silent takedowns (SPACE) when no witnesses have line of sight.
              </p>
            </div>
            <div>
              <h3 className="font-display" style={{ color: '#F5A623', marginTop: 0 }}>CONTROLS</h3>
              <p className="font-mono" style={{ color: '#CBD5E1', fontSize: 12, lineHeight: 1.8 }}>
                MOVE: WASD / Arrow Keys (or Touch Joystick)<br />
                AIM FLASHLIGHT: Mouse Pointer<br />
                INTERACT / TASK / VENT: E<br />
                REPORT BODY: Q<br />
                MOLE TAKEDOWN: SPACE
              </p>
            </div>
          </div>
        )}

        {tab === 'intel' && (
          <div className="tactical-panel" style={{ padding: 20, borderRadius: 12 }}>
            <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: '#F5A623', marginBottom: 12 }}>
              TOP OPERATIVES // GLOBAL INTEL
            </div>
            {leaderboard.length === 0 ? (
              <div className="font-mono" style={{ color: '#94A3B8', fontSize: 13 }}>
                Complete your first mission to appear on the Supabase leaderboard!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      borderRadius: 8,
                      background: '#0B0F14',
                      border: '1px solid var(--border-steel)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="font-mono" style={{ color: '#F5A623', fontWeight: 700 }}>#{idx + 1}</span>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: SUIT_PALETTES[entry.suit_color]?.hex ?? '#F5A623'
                        }}
                      />
                      <span className="font-display" style={{ fontWeight: 700 }}>{entry.codename}</span>
                    </div>
                    <div className="font-mono" style={{ fontSize: 12, color: '#2EC4B6' }}>
                      {entry.wins} WINS • {entry.tasks_completed} TASKS
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
