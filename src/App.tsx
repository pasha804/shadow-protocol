import { useCallback, useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { soundEngine } from './audio/soundEngine';
import { createBotMemory, stepBotAgents } from './engine/botBrain';
import { FACILITY_MAP, findRoomAt, getRoomDisplayName } from './engine/mapData';
import {
  callEmergencyMeeting,
  castVote,
  completeTask,
  createMatchState,
  performKill,
  repairSabotageNode,
  reportBody,
  startMatch,
  stepMatchTimers,
  triggerSabotage,
  type LobbyPlayerInput
} from './engine/stateMachine';
import { FacilityScene, type NearbyPrompt } from './game/FacilityScene';
import type { MovePacket, PlayerActionPacket, PresencePeer } from './network/networkAdapter';
import { SupabaseRealtimeAdapter } from './network/supabaseAdapter';
import {
  createSquadRoom,
  fetchLeaderboard,
  getDefaultProfile,
  joinSquadRoom,
  listOpenRooms,
  recordMatchResult,
  syncProfileToSupabase,
  updateRoomMeta,
  type LeaderboardEntry
} from './network/supabaseClient';
import {
  SUIT_PALETTES,
  type MatchSettings,
  type MatchState,
  type PlayerProfile,
  type RoomDirectoryEntry,
  type SabotageType,
  type SuitColor,
  type TaskStation,
  type Vec2
} from './types/game';
import { CctvModal } from './ui/components/CctvModal';
import { GameHUD } from './ui/components/GameHUD';
import { LobbyScreen } from './ui/components/LobbyScreen';
import { MatchResultModal } from './ui/components/MatchResultModal';
import { MeetingModal } from './ui/components/MeetingModal';
import { RoleRevealModal } from './ui/components/RoleRevealModal';
import { SabotageModal } from './ui/components/SabotageModal';
import { TaskModal } from './ui/components/TaskModal';

const BOT_POOL: Array<{ codename: string; color: SuitColor }> = [
  { codename: 'NOVA', color: 'teal' },
  { codename: 'REAPER', color: 'crimson' },
  { codename: 'GHOST', color: 'silver' },
  { codename: 'COBALT', color: 'cobalt' },
  { codename: 'VIPER', color: 'emerald' },
  { codename: 'EMBER', color: 'amber' },
  { codename: 'SHADE', color: 'violet' }
];

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => getDefaultProfile());
  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [squadPeers, setSquadPeers] = useState<PresencePeer[]>([]);
  const [hostId, setHostId] = useState<string | null>(null);
  const [openRooms, setOpenRooms] = useState<RoomDirectoryEntry[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  // HUD & Modal states
  const [currentRoomId, setCurrentRoomId] = useState('briefing_hub');
  const [prompts, setPrompts] = useState<NearbyPrompt[]>([]);
  const [killTargetId, setKillTargetId] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<TaskStation | null>(null);
  const [cctvOpen, setCctvOpen] = useState(false);
  const [sabotageOpen, setSabotageOpen] = useState(false);
  const [forensicToast, setForensicToast] = useState<string | null>(null);

  const matchRef = useRef<MatchState | null>(null);
  const botMemoryRef = useRef(createBotMemory());
  const adapterRef = useRef<SupabaseRealtimeAdapter | null>(null);
  const phaserContainerRef = useRef<HTMLDivElement>(null);
  const phaserGameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<FacilityScene | null>(null);
  const recordedMatchIdRef = useRef<string | null>(null);
  const lastSettingsRef = useRef<MatchSettings>({
    moleCount: 1,
    killCooldownSec: 20,
    discussionSec: 45,
    botFill: true,
    targetPlayers: 6
  });

  const isHostAuthority = !activeRoomCode || hostId === profile.id;

  const commitMatchState = useCallback((next: MatchState | null, broadcast = false) => {
    matchRef.current = next;
    setMatchState(next);
    if (broadcast && next && adapterRef.current) {
      adapterRef.current.broadcastState(next);
    }
  }, []);

  const refreshDirectory = useCallback(async () => {
    const [rooms, lb] = await Promise.all([listOpenRooms(), fetchLeaderboard()]);
    setOpenRooms(rooms);
    setLeaderboard(lb);
  }, []);

  useEffect(() => {
    void syncProfileToSupabase(profile);
    void refreshDirectory();
  }, []);

  const handleUpdateProfile = (patch: Partial<PlayerProfile>) => {
    setProfile((prev) => {
      const updated = { ...prev, ...patch };
      void syncProfileToSupabase(updated);
      return updated;
    });
  };

  const applyActionOnHost = useCallback(
    (action: PlayerActionPacket) => {
      const current = matchRef.current;
      if (!current) return;
      let next = current;

      switch (action.type) {
        case 'complete_task':
          next = completeTask(current, action.playerId, action.taskId);
          break;
        case 'kill': {
          const res = performKill(
            current,
            action.killerId,
            action.victimId,
            FACILITY_MAP,
            lastSettingsRef.current.killCooldownSec
          );
          if (res.ok) {
            next = res.state;
            sceneRef.current?.triggerScreenShake(0.012, 180);
            sceneRef.current?.burstParticles(next.players[action.victimId].pos, 0xe63946);
            soundEngine.playTakedown();
          }
          break;
        }
        case 'sabotage': {
          const res = triggerSabotage(current, action.moleId, action.sabotageType, FACILITY_MAP);
          if (res.ok) {
            next = res.state;
            soundEngine.playAlarm();
            sceneRef.current?.triggerScreenShake(0.008, 220);
          }
          break;
        }
        case 'repair_sabotage':
          next = repairSabotageNode(current, action.playerId, action.nodeId);
          soundEngine.playTaskSuccess();
          break;
        case 'report_body': {
          const res = reportBody(
            current,
            action.reporterId,
            action.bodyId,
            lastSettingsRef.current.discussionSec
          );
          if (res.ok) {
            next = res.state;
            soundEngine.playAlarm();
          }
          break;
        }
        case 'emergency_meeting': {
          const res = callEmergencyMeeting(
            current,
            action.callerId,
            FACILITY_MAP,
            lastSettingsRef.current.discussionSec
          );
          if (res.ok) {
            next = res.state;
            soundEngine.playAlarm();
          }
          break;
        }
        case 'vote':
          next = castVote(current, action.voterId, action.targetId);
          soundEngine.playVoteLock();
          break;
        case 'chat': {
          if (current.meeting && current.players[action.senderId]?.alive) {
            const sender = current.players[action.senderId];
            next = {
              ...current,
              meeting: {
                ...current.meeting,
                messages: [
                  ...current.meeting.messages,
                  {
                    id: `msg_${Date.now()}_${Math.random()}`,
                    senderId: sender.id,
                    senderName: sender.codename,
                    senderColor: sender.color,
                    text: action.text.slice(0, 140),
                    timestamp: Date.now()
                  }
                ]
              }
            };
          }
          break;
        }
        case 'vent_move': {
          const p = current.players[action.playerId];
          if (p && p.role === 'mole') {
            next = {
              ...current,
              players: {
                ...current.players,
                [p.id]: { ...p, inVent: action.inVent, pos: action.pos }
              }
            };
          }
          break;
        }
      }

      if (next !== current) {
        commitMatchState(next, current.mode === 'squad');
      }
    },
    [commitMatchState]
  );

  const connectRealtimeRoom = useCallback(
    async (roomCode: string) => {
      const adapter = new SupabaseRealtimeAdapter();
      adapterRef.current = adapter;

      const localPeer: PresencePeer = {
        id: profile.id,
        codename: profile.codename,
        color: profile.suitColor,
        gadget: profile.gadget,
        joinedAt: Date.now()
      };

      await adapter.connect(roomCode, localPeer, {
        onPeersChanged: (peers, newHostId) => {
          setSquadPeers(peers);
          setHostId(newHostId);
          if (newHostId === profile.id) {
            void updateRoomMeta(roomCode, {
              player_count: peers.length,
              host_id: profile.id,
              host_codename: profile.codename
            });
          }
        },
        onStateSync: (incoming) => {
          const prevPhase = matchRef.current?.phase;
          matchRef.current = incoming;
          setMatchState(incoming);
          if (prevPhase !== 'role_reveal' && incoming.phase === 'role_reveal') {
            const lp = incoming.players[profile.id];
            if (lp) soundEngine.playRoleReveal(lp.role === 'mole');
          }
        },
        onMoveReceived: (move: MovePacket) => {
          const cur = matchRef.current;
          if (!cur || !cur.players[move.playerId]) return;
          cur.players[move.playerId] = {
            ...cur.players[move.playerId],
            pos: move.pos,
            vel: move.vel,
            aimAngle: move.aimAngle,
            inVent: move.inVent
          };
        },
        onActionRequest: (action) => {
          applyActionOnHost(action);
        }
      });

      setActiveRoomCode(roomCode);
    },
    [applyActionOnHost, profile.codename, profile.gadget, profile.id, profile.suitColor]
  );

  const handleJoinRoom = useCallback(
    async (code: string) => {
      setErrorMessage(null);
      setBusyMessage(`Connecting to Squad Room ${code.toUpperCase()}...`);
      const res = await joinSquadRoom(code);
      if (!res.ok || !res.room) {
        setBusyMessage(null);
        setErrorMessage(res.error ?? 'Room not found');
        return;
      }
      lastSettingsRef.current = res.room.settings;
      try {
        await connectRealtimeRoom(res.room.code);
        setBusyMessage(null);
      } catch (err) {
        setBusyMessage(null);
        setErrorMessage(err instanceof Error ? err.message : 'Realtime connection failed');
      }
    },
    [connectRealtimeRoom]
  );

  // Auto-join if ?room=CODE in URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      void handleJoinRoom(roomParam);
    }
  }, [handleJoinRoom]);

  const handleCreateRoom = async (settings: MatchSettings) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    setErrorMessage(null);
    setBusyMessage('Provisioning encrypted Squad Room...');
    lastSettingsRef.current = settings;
    const res = await createSquadRoom(profile, settings);
    if (!res.ok || !res.room) {
      setBusyMessage(null);
      setErrorMessage(res.error ?? 'Failed to create room');
      return;
    }
    try {
      await connectRealtimeRoom(res.room.code);
      setBusyMessage(null);
    } catch (err) {
      setBusyMessage(null);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to connect Realtime');
    }
  };

  const handleLeaveRoom = async () => {
    if (adapterRef.current) {
      await adapterRef.current.disconnect();
      adapterRef.current = null;
    }
    setActiveRoomCode(null);
    setSquadPeers([]);
    setHostId(null);
    setBusyMessage(null);
  };

  const buildSquadRoster = (humans: LobbyPlayerInput[], settings: MatchSettings): LobbyPlayerInput[] => {
    const usedColors = new Set(humans.map((h) => h.color));
    const roster = [...humans];
    let botIdx = 0;
    while (roster.length < settings.targetPlayers && botIdx < BOT_POOL.length) {
      const candidate = BOT_POOL[botIdx++];
      const color = !usedColors.has(candidate.color)
        ? candidate.color
        : (Object.keys(SUIT_PALETTES).find((c) => !usedColors.has(c as SuitColor)) as SuitColor) ?? 'silver';
      usedColors.add(color);
      roster.push({
        id: `bot_${botIdx}`,
        codename: `BOT-${candidate.codename}`,
        color,
        gadget: 'emp_jammer',
        isBot: true,
        isHost: false
      });
    }
    return roster;
  };

  const handleStartSolo = (settings: MatchSettings) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    lastSettingsRef.current = settings;
    botMemoryRef.current = createBotMemory();
    recordedMatchIdRef.current = null;

    const humans: LobbyPlayerInput[] = [
      {
        id: profile.id,
        codename: profile.codename,
        color: profile.suitColor,
        gadget: profile.gadget,
        isBot: false,
        isHost: true
      }
    ];
    const roster = buildSquadRoster(humans, settings);
    const created = createMatchState(`solo_${Date.now()}`, null, 'solo', roster, settings);
    const started = startMatch(created, FACILITY_MAP, Math.random, settings.moleCount, settings.killCooldownSec);
    soundEngine.playRoleReveal(started.players[profile.id].role === 'mole');
    commitMatchState(started, false);
  };

  const handleStartSquadMatch = () => {
    if (!activeRoomCode) return;
    soundEngine.unlock();
    soundEngine.playUiClick();
    botMemoryRef.current = createBotMemory();
    recordedMatchIdRef.current = null;
    const settings = lastSettingsRef.current;

    const humans: LobbyPlayerInput[] =
      squadPeers.length > 0
        ? squadPeers.map((p) => ({
            id: p.id,
            codename: p.codename,
            color: p.color,
            gadget: p.gadget,
            isBot: false,
            isHost: p.id === hostId
          }))
        : [
            {
              id: profile.id,
              codename: profile.codename,
              color: profile.suitColor,
              gadget: profile.gadget,
              isBot: false,
              isHost: true
            }
          ];

    const roster = settings.botFill ? buildSquadRoster(humans, settings) : humans;
    const created = createMatchState(
      `squad_${activeRoomCode}_${Date.now()}`,
      activeRoomCode,
      'squad',
      roster,
      settings
    );
    const started = startMatch(created, FACILITY_MAP, Math.random, settings.moleCount, settings.killCooldownSec);
    soundEngine.playRoleReveal(started.players[profile.id]?.role === 'mole');
    void updateRoomMeta(activeRoomCode, { status: 'playing' });
    commitMatchState(started, true);
  };

  // Authoritative simulation tick (Solo or Squad Host)
  useEffect(() => {
    if (!matchState || !isHostAuthority) return;

    let syncAccumulator = 0;
    let lastTickMs = performance.now();
    const interval = setInterval(() => {
      const current = matchRef.current;
      const nowMs = performance.now();
      const dt = Math.min(0.2, Math.max(0.01, (nowMs - lastTickMs) / 1000));
      lastTickMs = nowMs;

      if (!current || current.phase === 'ended' || current.phase === 'lobby') return;

      let next = stepMatchTimers(current, dt, FACILITY_MAP, lastSettingsRef.current.killCooldownSec);
      next = stepBotAgents(next, dt, FACILITY_MAP, botMemoryRef.current);

      const phaseChanged = next.phase !== current.phase;
      const bodyChanged = next.bodies.length !== current.bodies.length;
      const sabChanged = Boolean(next.sabotage) !== Boolean(current.sabotage);
      const taskChanged = next.totalTasksCompleted !== current.totalTasksCompleted;

      syncAccumulator += dt;
      const shouldBroadcast =
        current.mode === 'squad' && (phaseChanged || bodyChanged || sabChanged || taskChanged || syncAccumulator >= 0.25);

      if (shouldBroadcast) syncAccumulator = 0;
      commitMatchState(next, shouldBroadcast);
    }, 50);

    return () => clearInterval(interval);
  }, [Boolean(matchState), isHostAuthority, commitMatchState]);

  // Persist stats to Supabase when match ends
  useEffect(() => {
    if (!matchState || matchState.phase !== 'ended' || !matchState.winner) return;
    if (recordedMatchIdRef.current === matchState.matchId) return;
    recordedMatchIdRef.current = matchState.matchId;

    const lp = matchState.players[profile.id];
    if (lp) {
      const won =
        (matchState.winner === 'mole' && lp.role === 'mole') ||
        (matchState.winner === 'operatives' && lp.role !== 'mole');
      handleUpdateProfile({
        matchesPlayed: profile.matchesPlayed + 1,
        wins: profile.wins + (won ? 1 : 0),
        moleWins: profile.moleWins + (won && lp.role === 'mole' ? 1 : 0),
        operativeWins: profile.operativeWins + (won && lp.role !== 'mole' ? 1 : 0),
        tasksCompleted: profile.tasksCompleted + lp.completedTaskIds.length
      });
    }

    if (isHostAuthority) {
      void recordMatchResult({
        roomCode: matchState.roomCode,
        mode: matchState.mode,
        winnerFaction: matchState.winner,
        winReason: matchState.winReason ?? 'Operation Complete',
        durationSec: Math.max(1, Math.round((Date.now() - matchState.startedAt) / 1000)),
        players: Object.values(matchState.players).map((p) => ({
          id: p.id,
          codename: p.codename,
          role: p.role,
          color: p.color,
          alive: p.alive
        }))
      });
      if (matchState.roomCode) {
        void updateRoomMeta(matchState.roomCode, { status: 'lobby' });
      }
    }
  }, [matchState?.phase, matchState?.matchId]);

  // Mount & destroy Phaser 3 WebGL Canvas cleanly
  useEffect(() => {
    if (!matchState || !phaserContainerRef.current) return;
    if (phaserGameRef.current) return;

    const scene = new FacilityScene();
    scene.bindCallbacks({
      getLocalPlayerId: () => profile.id,
      getLatestMatchState: () => matchRef.current!,
      onLocalMove: (pos: Vec2, vel: Vec2, aimAngle: number) => {
        const cur = matchRef.current;
        if (!cur || !cur.players[profile.id]) return;
        cur.players[profile.id] = {
          ...cur.players[profile.id],
          pos,
          vel,
          aimAngle
        };
        if (cur.mode === 'squad' && adapterRef.current) {
          adapterRef.current.sendMove({
            playerId: profile.id,
            pos,
            vel,
            aimAngle,
            inVent: cur.players[profile.id].inVent
          });
        }
      },
      onPromptsChanged: (nextPrompts, nextKillTarget, nextRoom) => {
        setPrompts(nextPrompts);
        setKillTargetId(nextKillTarget);
        setCurrentRoomId(nextRoom);
      },
      onInteractPrompt: (prompt) => handleInteractPrompt(prompt),
      onTriggerKill: (targetId) => dispatchAction({ type: 'kill', killerId: profile.id, victimId: targetId }),
      onTriggerReport: (bodyId) => dispatchAction({ type: 'report_body', reporterId: profile.id, bodyId })
    });

    sceneRef.current = scene;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: phaserContainerRef.current,
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#0B0F14',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
      },
      scene: [scene]
    });
    phaserGameRef.current = game;

    return () => {
      game.destroy(true);
      phaserGameRef.current = null;
      sceneRef.current = null;
    };
  }, [Boolean(matchState)]);

  const dispatchAction = (action: PlayerActionPacket) => {
    const cur = matchRef.current;
    if (!cur) return;
    if (cur.mode === 'solo' || isHostAuthority) {
      applyActionOnHost(action);
    } else {
      adapterRef.current?.sendAction(action);
    }
  };

  const handleInteractPrompt = (prompt: NearbyPrompt) => {
    soundEngine.playUiClick();
    if (prompt.kind === 'task') {
      const station = FACILITY_MAP.tasks.find((t) => t.id === prompt.id);
      if (station) setActiveTask(station);
    } else if (prompt.kind === 'cctv') {
      setCctvOpen(true);
    } else if (prompt.kind === 'body') {
      dispatchAction({ type: 'report_body', reporterId: profile.id, bodyId: prompt.id });
    } else if (prompt.kind === 'emergency') {
      dispatchAction({ type: 'emergency_meeting', callerId: profile.id });
    } else if (prompt.kind === 'sabotage_fix') {
      dispatchAction({ type: 'repair_sabotage', playerId: profile.id, nodeId: prompt.id });
    } else if (prompt.kind === 'vent') {
      const vent = FACILITY_MAP.vents.find((v) => v.id === prompt.id);
      const cur = matchRef.current;
      const lp = cur?.players[profile.id];
      if (!vent || !lp) return;
      const nextVentId = vent.linkedTo[0];
      const nextVent = FACILITY_MAP.vents.find((v) => v.id === nextVentId) ?? vent;
      dispatchAction({
        type: 'vent_move',
        playerId: profile.id,
        inVent: false,
        pos: { ...nextVent.pos }
      });
      sceneRef.current?.burstParticles(nextVent.pos, 0x2ec4b6);
    }
  };

  const handleForensicScan = () => {
    const cur = matchRef.current;
    const lp = cur?.players[profile.id];
    if (!cur || !lp || lp.role !== 'informant' || lp.forensicScanLeft <= 0) return;
    soundEngine.playTaskSuccess();
    const nearby = Object.values(cur.players).filter(
      (p) => p.id !== lp.id && p.alive && Math.hypot(p.pos.x - lp.pos.x, p.pos.y - lp.pos.y) < 420
    );
    const roomName = getRoomDisplayName(findRoomAt(lp.pos, FACILITY_MAP), FACILITY_MAP);
    const trace =
      nearby.length > 0
        ? `FORENSIC TRACE (${roomName}): Detected ${nearby.map((p) => `${p.codename} [${p.color.toUpperCase()}]`).join(', ')}`
        : `FORENSIC TRACE (${roomName}): No recent thermal signatures nearby.`;

    setForensicToast(trace);
    setTimeout(() => setForensicToast(null), 5000);

    const updated: MatchState = {
      ...cur,
      players: {
        ...cur.players,
        [lp.id]: { ...lp, forensicScanLeft: lp.forensicScanLeft - 1 }
      }
    };
    commitMatchState(updated, cur.mode === 'squad' && isHostAuthority);
  };

  const handleExitMatch = () => {
    setActiveTask(null);
    setCctvOpen(false);
    setSabotageOpen(false);
    commitMatchState(null, false);
    void refreshDirectory();
  };

  const handlePlayAgain = () => {
    if (activeRoomCode) {
      if (isHostAuthority) handleStartSquadMatch();
    } else {
      handleStartSolo(lastSettingsRef.current);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const localPlayer = matchState?.players[profile.id];

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {!matchState || !localPlayer ? (
        <LobbyScreen
          profile={profile}
          onUpdateProfile={handleUpdateProfile}
          onStartSolo={handleStartSolo}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onStartSquadMatch={handleStartSquadMatch}
          activeRoomCode={activeRoomCode}
          squadPeers={squadPeers}
          hostId={hostId}
          openRooms={openRooms}
          leaderboard={leaderboard}
          onRefreshDirectory={() => void refreshDirectory()}
          busyMessage={busyMessage}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={toggleMute}
        />
      ) : (
        <>
          <div ref={phaserContainerRef} style={{ width: '100%', height: '100%' }} />

          <GameHUD
            matchState={matchState}
            localPlayer={localPlayer}
            currentRoomId={currentRoomId}
            prompts={prompts}
            killTargetId={killTargetId}
            muted={muted}
            onToggleMute={toggleMute}
            onExitMatch={handleExitMatch}
            onInteract={handleInteractPrompt}
            onKill={(targetId) => dispatchAction({ type: 'kill', killerId: profile.id, victimId: targetId })}
            onReport={(bodyId) => dispatchAction({ type: 'report_body', reporterId: profile.id, bodyId })}
            onOpenSabotage={() => setSabotageOpen(true)}
            onForensicScan={handleForensicScan}
            onQuickPing={(text) => {
              if (matchState.phase === 'meeting') {
                dispatchAction({ type: 'chat', senderId: profile.id, text });
              }
            }}
            onJoystickMove={(vec) => sceneRef.current?.setVirtualJoystick(vec)}
          />

          {forensicToast && (
            <div
              className="tactical-panel font-mono"
              style={{
                position: 'fixed',
                top: 74,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 45,
                padding: '10px 16px',
                borderRadius: 8,
                borderColor: '#F5A623',
                color: '#F5A623',
                fontSize: 12
              }}
            >
              {forensicToast}
            </div>
          )}

          {matchState.phase === 'role_reveal' && (
            <RoleRevealModal
              localPlayer={localPlayer}
              allPlayers={Object.values(matchState.players)}
            />
          )}

          {activeTask && matchState.phase === 'active' && (
            <TaskModal
              station={activeTask}
              onComplete={(taskId) => {
                setActiveTask(null);
                dispatchAction({ type: 'complete_task', playerId: profile.id, taskId });
              }}
              onClose={() => setActiveTask(null)}
            />
          )}

          {cctvOpen && matchState.phase === 'active' && (
            <CctvModal matchState={matchState} onClose={() => setCctvOpen(false)} />
          )}

          {sabotageOpen && matchState.phase === 'active' && (
            <SabotageModal
              onSelect={(type: SabotageType) => {
                setSabotageOpen(false);
                dispatchAction({ type: 'sabotage', moleId: profile.id, sabotageType: type });
              }}
              onClose={() => setSabotageOpen(false)}
            />
          )}

          {(matchState.phase === 'meeting' || matchState.phase === 'ejecting') && (
            <MeetingModal
              matchState={matchState}
              localPlayer={localPlayer}
              onVote={(targetId) => dispatchAction({ type: 'vote', voterId: profile.id, targetId })}
              onSendChat={(text) => dispatchAction({ type: 'chat', senderId: profile.id, text })}
            />
          )}

          {matchState.phase === 'ended' && (
            <MatchResultModal
              matchState={matchState}
              localPlayer={localPlayer}
              onPlayAgain={handlePlayAgain}
              onReturnLobby={handleExitMatch}
            />
          )}
        </>
      )}
    </div>
  );
}
