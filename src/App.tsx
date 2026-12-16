import { useCallback, useEffect, useRef, useState } from 'react';
import { unoSound } from './audio/unoSound';
import { computeMatchXp, getLevelProgress } from './engine/progression';
import { calculateMatchCoins } from './engine/rpsEngine';
import { chooseBotAction } from './engine/unoAi';
import {
  applyUnoAction,
  createUnoMatch,
  DEFAULT_HOUSE_RULES,
  redactStateForPlayer,
  type LobbySeatSeed
} from './engine/unoRules';
import type { PresencePeer } from './network/networkAdapter';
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
import { VoiceMeshManager, type VoiceSignalPayload } from './network/voiceMesh';
import { WorldChatClient, type WorldChatMessage } from './network/worldChat';
import {
  SUIT_PALETTES,
  type HouseRules,
  type PlayerProfile,
  type RoomDirectoryEntry,
  type UnoAction,
  type UnoMatchState
} from './types/uno';
import { RpsArena } from './ui/components/RpsArena';
import type { TableChatMessage } from './ui/components/TableCommsBar';
import { UnoLobby } from './ui/components/UnoLobby';
import { UnoTable } from './ui/components/UnoTable';
import { UnoVictoryModal } from './ui/components/UnoVictoryModal';

const BOT_POOL = [
  { codename: 'NOVA', color: 'teal' as const, level: 4 },
  { codename: 'REAPER', color: 'crimson' as const, level: 6 },
  { codename: 'COBALT', color: 'cobalt' as const, level: 5 },
  { codename: 'VIPER', color: 'emerald' as const, level: 7 }
];

export function App() {
  const [activeGame, setActiveGame] = useState<'uno' | 'rps'>('uno');
  const [rpsInitialTab, setRpsInitialTab] = useState<'arena' | 'vault' | 'packs'>('arena');
  const [profile, setProfile] = useState<PlayerProfile>(() => getDefaultProfile());
  const [matchState, setMatchState] = useState<UnoMatchState | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [squadPeers, setSquadPeers] = useState<PresencePeer[]>([]);
  const [hostId, setHostId] = useState<string | null>(null);
  const [openRooms, setOpenRooms] = useState<RoomDirectoryEntry[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const [chatMessages, setChatMessages] = useState<TableChatMessage[]>([]);
  const [worldMessages, setWorldMessages] = useState<WorldChatMessage[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [voiceStatusMsg, setVoiceStatusMsg] = useState<string | null>(null);
  const [victoryMeta, setVictoryMeta] = useState<{
    matchId: string;
    xpEarned: number;
    coinsEarned: number;
    totalXpAfter: number;
    leveledUp: boolean;
  } | null>(null);

  const authStateRef = useRef<UnoMatchState | null>(null);
  const adapterRef = useRef<SupabaseRealtimeAdapter | null>(null);
  const voiceRef = useRef<VoiceMeshManager>(new VoiceMeshManager());
  const worldChatRef = useRef<WorldChatClient>(new WorldChatClient());
  const rulesRef = useRef<HouseRules>(DEFAULT_HOUSE_RULES);
  const savedMatchIdRef = useRef<string | null>(null);

  const isHost = !activeRoomCode || hostId === profile.id;

  const refreshDirectory = useCallback(async () => {
    const [rooms, board] = await Promise.all([listOpenRooms(), fetchLeaderboard()]);
    setOpenRooms(rooms);
    setLeaderboard(board);
  }, []);

  useEffect(() => {
    void syncProfileToSupabase(profile);
    void refreshDirectory();
  }, []);

  // Connect Global World Chat & Live Online Presence
  useEffect(() => {
    const lvl = getLevelProgress(profile.xp);
    worldChatRef.current.connect(
      { id: profile.id, codename: profile.codename, level: lvl.level },
      {
        onMessage: (msg) => {
          setWorldMessages((prev) => [...prev.slice(-40), msg]);
        },
        onOnlineCount: (count) => {
          setOnlineCount(count);
        }
      }
    );
    return () => {
      worldChatRef.current.disconnect();
    };
  }, [profile.id, profile.codename, profile.xp]);

  const updateProfile = (patch: Partial<PlayerProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      void syncProfileToSupabase(next);
      return next;
    });
  };

  const broadcastPerSeatStates = useCallback((fullState: UnoMatchState) => {
    const adapter = adapterRef.current;
    if (!adapter || fullState.mode !== 'squad') return;
    for (const seatId of fullState.seatOrder) {
      const seat = fullState.players[seatId];
      if (!seat || seat.isBot || seatId === profile.id) continue;
      adapter.sendTargetedState(seatId, redactStateForPlayer(fullState, seatId));
    }
  }, [profile.id]);

  const commitState = useCallback(
    (fullState: UnoMatchState, broadcast = false) => {
      authStateRef.current = fullState;
      setMatchState(fullState.mode === 'squad' ? redactStateForPlayer(fullState, profile.id) : fullState);
      if (broadcast) broadcastPerSeatStates(fullState);
    },
    [broadcastPerSeatStates, profile.id]
  );

  const handleAuthoritativeAction = useCallback(
    (action: UnoAction) => {
      const curr = authStateRef.current;
      if (!curr) return;
      const next = applyUnoAction(curr, action);
      if (next !== curr) {
        commitState(next, next.mode === 'squad');
      }
    },
    [commitState]
  );

  const connectRoomChannel = useCallback(
    async (roomCode: string) => {
      const adapter = new SupabaseRealtimeAdapter();
      adapterRef.current = adapter;
      const lvl = getLevelProgress(profile.xp);
      const localPeer: PresencePeer = {
        id: profile.id,
        codename: profile.codename,
        color: profile.suitColor,
        avatarUrl: profile.avatarUrl,
        level: lvl.level,
        rankTitle: lvl.rankTitle,
        joinedAt: Date.now()
      };

      voiceRef.current.configure(
        profile.id,
        (sig: VoiceSignalPayload) => adapter.sendVoiceSignal(sig),
        (ids) => setSpeakingIds(ids)
      );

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
          setMatchState(incoming);
        },
        onActionRequest: (action) => {
          handleAuthoritativeAction(action);
        },
        onChatMessage: (msg) => {
          setChatMessages((prev) => [...prev.slice(-30), msg]);
        },
        onVoiceSignal: (sig) => {
          void voiceRef.current.handleSignal(sig);
        }
      });

      setActiveRoomCode(roomCode);
    },
    [handleAuthoritativeAction, profile]
  );

  const handleJoinRoom = useCallback(
    async (code: string) => {
      setErrorMessage(null);
      setBusyMessage(`Connecting to Room ${code.toUpperCase()}...`);
      const res = await joinSquadRoom(code);
      if (!res.ok || !res.room) {
        setBusyMessage(null);
        setErrorMessage(res.error ?? 'Room not found');
        return;
      }
      rulesRef.current = res.room.settings ?? DEFAULT_HOUSE_RULES;
      try {
        await connectRoomChannel(res.room.code);
        setBusyMessage(null);
      } catch (err) {
        setBusyMessage(null);
        setErrorMessage(err instanceof Error ? err.message : 'Realtime connection failed');
      }
    },
    [connectRoomChannel]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) void handleJoinRoom(roomParam);
  }, [handleJoinRoom]);

  const handleCreateRoom = async (rules: HouseRules) => {
    unoSound.unlock();
    setErrorMessage(null);
    setBusyMessage('Provisioning encrypted Squad Room...');
    rulesRef.current = rules;
    const res = await createSquadRoom(profile, rules);
    if (!res.ok || !res.room) {
      setBusyMessage(null);
      setErrorMessage(res.error ?? 'Failed to create room');
      return;
    }
    try {
      await connectRoomChannel(res.room.code);
      setBusyMessage(null);
    } catch (err) {
      setBusyMessage(null);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to connect Realtime');
    }
  };

  const handleLeaveRoom = async () => {
    voiceRef.current.leaveVoice();
    setVoiceJoined(false);
    if (adapterRef.current) {
      await adapterRef.current.disconnect();
      adapterRef.current = null;
    }
    setActiveRoomCode(null);
    setSquadPeers([]);
    setHostId(null);
    setBusyMessage(null);
  };

  const fillBotSeats = (humans: LobbySeatSeed[], target: number): LobbySeatSeed[] => {
    const usedColors = new Set(humans.map((h) => h.avatarColor));
    const list = [...humans];
    let idx = 0;
    while (list.length < target && idx < BOT_POOL.length) {
      const bot = BOT_POOL[idx++];
      const color = usedColors.has(bot.color)
        ? (Object.keys(SUIT_PALETTES).find((c) => !usedColors.has(c as PlayerProfile['suitColor'])) as PlayerProfile['suitColor']) ?? 'silver'
        : bot.color;
      usedColors.add(color);
      const lvl = getLevelProgress(bot.level * 180);
      list.push({
        id: `bot_${idx}`,
        codename: `BOT-${bot.codename}`,
        avatarColor: color,
        level: bot.level,
        rankTitle: lvl.rankTitle,
        isBot: true,
        isHost: false
      });
    }
    return list;
  };

  const startSoloMatch = (rules: HouseRules) => {
    unoSound.unlock();
    unoSound.playCardSnap();
    rulesRef.current = rules;
    savedMatchIdRef.current = null;
    setVictoryMeta(null);
    setChatMessages([]);
    const myLvl = getLevelProgress(profile.xp);
    const humans: LobbySeatSeed[] = [
      {
        id: profile.id,
        codename: profile.codename,
        avatarColor: profile.suitColor,
        avatarUrl: profile.avatarUrl,
        level: myLvl.level,
        rankTitle: myLvl.rankTitle,
        isBot: false,
        isHost: true
      }
    ];
    const seats = fillBotSeats(humans, rules.targetPlayers);
    const state = createUnoMatch(`solo_${Date.now()}`, null, 'solo', seats, rules);
    commitState(state, false);
  };

  const startSquadMatch = (rules: HouseRules) => {
    if (!activeRoomCode) return;
    unoSound.unlock();
    unoSound.playCardSnap();
    rulesRef.current = rules;
    savedMatchIdRef.current = null;
    setVictoryMeta(null);
    const myLvl = getLevelProgress(profile.xp);
    const humans: LobbySeatSeed[] =
      squadPeers.length > 0
        ? squadPeers.map((p) => ({
            id: p.id,
            codename: p.codename,
            avatarColor: p.color,
            avatarUrl: p.id === profile.id ? profile.avatarUrl : p.avatarUrl,
            level: p.level,
            rankTitle: p.rankTitle,
            isBot: false,
            isHost: p.id === hostId
          }))
        : [
            {
              id: profile.id,
              codename: profile.codename,
              avatarColor: profile.suitColor,
              avatarUrl: profile.avatarUrl,
              level: myLvl.level,
              rankTitle: myLvl.rankTitle,
              isBot: false,
              isHost: true
            }
          ];
    const seats = fillBotSeats(humans, Math.max(humans.length, rules.targetPlayers));
    const state = createUnoMatch(`squad_${activeRoomCode}_${Date.now()}`, activeRoomCode, 'squad', seats, rules);
    void updateRoomMeta(activeRoomCode, { status: 'playing' });
    commitState(state, true);
  };

  const dispatchAction = (action: UnoAction) => {
    const active = matchState;
    if (!active) return;
    if (active.mode === 'solo' || isHost) {
      handleAuthoritativeAction(action);
    } else {
      adapterRef.current?.sendAction(action);
    }
  };

  // Turn countdown & Smart AI Bot turn scheduler (Host / Solo authoritative)
  useEffect(() => {
    if (!matchState || matchState.phase !== 'active' || !isHost) return;

    const timer = window.setInterval(() => {
      const curr = authStateRef.current;
      if (!curr || curr.phase !== 'active') return;
      const nextSec = Math.max(0, curr.turnTimerRemaining - 0.5);
      if (nextSec <= 0) {
        const activeId = curr.seatOrder[curr.currentTurnIndex];
        handleAuthoritativeAction({ type: 'timeout_turn', playerId: activeId });
      } else {
        const updated = { ...curr, turnTimerRemaining: nextSec };
        authStateRef.current = updated;
        setMatchState((prev) => (prev ? { ...prev, turnTimerRemaining: nextSec } : prev));
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [matchState?.phase, matchState?.matchId, isHost, handleAuthoritativeAction]);

  useEffect(() => {
    if (!matchState || matchState.phase !== 'active' || !isHost) return;
    const curr = authStateRef.current;
    if (!curr) return;
    const activeId = curr.seatOrder[curr.currentTurnIndex];
    const activePlayer = curr.players[activeId];
    if (!activePlayer || !activePlayer.isBot) return;

    const localFinished = (curr.finishOrder ?? []).includes(profile.id);
    const heavyEvent =
      curr.lastEvent &&
      (curr.lastEvent.kind === 'penalty_barrage' ||
        curr.lastEvent.kind === 'duel_clash' ||
        curr.lastEvent.kind === 'swap_hands' ||
        curr.lastEvent.kind === 'player_finished');
    const botDelayMs = localFinished ? 1150 : heavyEvent ? 2750 : 2200;

    const botTimeout = window.setTimeout(() => {
      const latest = authStateRef.current;
      if (!latest || latest.phase !== 'active') return;
      // Bots also try to catch human UNO lapses sometimes!
      if (latest.unoVulnerablePlayerId && latest.unoVulnerablePlayerId !== activeId && Math.random() < 0.45) {
        handleAuthoritativeAction({ type: 'catch_uno', catcherId: activeId });
        return;
      }
      const action = chooseBotAction(latest, activeId);
      if (action) {
        if (action.type === 'play_card' && activePlayer.hand.length === 2 && Math.random() < 0.78) {
          handleAuthoritativeAction({ type: 'call_uno', playerId: activeId });
        }
        handleAuthoritativeAction(action);
      }
    }, botDelayMs);

    return () => window.clearTimeout(botTimeout);
  }, [matchState?.currentTurnIndex, matchState?.eventSeq, matchState?.phase, isHost, handleAuthoritativeAction, profile.id]);

  // Sync forced Silence card state with WebRTC Mic
  useEffect(() => {
    const me = matchState?.players[profile.id];
    voiceRef.current.setForcedSilence(Boolean(me && me.silencedRounds > 0));
  }, [matchState?.players, profile.id]);

  // Record XP, Level-Up & Supabase Leaderboard when match ends
  useEffect(() => {
    if (!matchState || matchState.phase !== 'ended' || savedMatchIdRef.current === matchState.matchId) return;
    savedMatchIdRef.current = matchState.matchId;

    const me = matchState.players[profile.id];
    if (me) {
      const won = matchState.winnerId === profile.id;
      const finishIdx = (matchState.finishOrder ?? []).indexOf(profile.id);
      const rankIndex = finishIdx >= 0 ? finishIdx : won ? 0 : 3;
      const coinsGained = calculateMatchCoins('uno', won, rankIndex);
      const gained = computeMatchXp({
        won,
        specialsPlayed: me.stats.specialsPlayed,
        unoCalls: me.stats.unoCalls,
        penaltiesDealt: me.stats.penaltiesDealt
      });
      const oldLevel = getLevelProgress(profile.xp).level;
      const nextXp = profile.xp + gained;
      const newLevel = getLevelProgress(nextXp).level;
      setVictoryMeta({
        matchId: matchState.matchId,
        xpEarned: gained,
        coinsEarned: coinsGained,
        totalXpAfter: nextXp,
        leveledUp: newLevel > oldLevel
      });
      updateProfile({
        xp: nextXp,
        coins: profile.coins + coinsGained,
        matchesPlayed: profile.matchesPlayed + 1,
        wins: profile.wins + (won ? 1 : 0),
        unoCalls: profile.unoCalls + me.stats.unoCalls,
        penaltiesDealt: profile.penaltiesDealt + me.stats.penaltiesDealt
      });
    }

    if (isHost) {
      void recordMatchResult({
        roomCode: matchState.roomCode,
        mode: matchState.mode,
        winnerFaction: matchState.winnerId === profile.id ? 'operatives' : 'mole',
        winReason: matchState.winReason ?? 'UNO Match Complete',
        durationSec: Math.max(1, Math.round((Date.now() - matchState.startedAt) / 1000)),
        players: Object.values(matchState.players).map((p) => ({
          id: p.id,
          codename: p.codename,
          cardsLeft: p.cardCount,
          color: p.avatarColor
        }))
      });
      if (matchState.roomCode) void updateRoomMeta(matchState.roomCode, { status: 'lobby' });
    }
  }, [matchState?.phase, matchState?.matchId]);

  const handleSendChat = (text: string) => {
    const msg: TableChatMessage = {
      id: `chat_${Date.now()}_${Math.random()}`,
      senderId: profile.id,
      senderName: profile.codename,
      senderColor: profile.suitColor,
      text: text.slice(0, 120),
      timestamp: Date.now()
    };
    setChatMessages((prev) => [...prev.slice(-30), msg]);
    if (activeRoomCode || matchState?.mode === 'squad') {
      adapterRef.current?.sendChat(msg);
    }
  };

  const handleSendWorldChat = (text: string) => {
    const lvl = getLevelProgress(profile.xp);
    const msg: WorldChatMessage = {
      id: `w_${Date.now()}_${Math.random()}`,
      senderId: profile.id,
      senderName: profile.codename,
      senderColor: profile.suitColor,
      senderLevel: lvl.level,
      senderAvatar: profile.avatarUrl,
      text: text.slice(0, 140),
      timestamp: Date.now()
    };
    setWorldMessages((prev) => [...prev.slice(-40), msg]);
    worldChatRef.current.sendMessage(msg);
  };

  const handleJoinVoice = async () => {
    const peerIds = squadPeers.map((p) => p.id);
    const res = await voiceRef.current.joinVoice(peerIds);
    if (res.ok) {
      setVoiceJoined(true);
      setVoiceStatusMsg(null);
    } else {
      setVoiceStatusMsg(res.error ?? 'Voice unavailable');
    }
  };

  const handleLeaveVoice = () => {
    voiceRef.current.leaveVoice();
    setVoiceJoined(false);
    setMicMuted(false);
  };

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    voiceRef.current.setMicMuted(next);
  };

  const handleToggleDeafen = () => {
    const next = !deafened;
    setDeafened(next);
    voiceRef.current.setDeafened(next);
  };

  const leaveMatch = () => {
    if (!activeRoomCode) {
      voiceRef.current.leaveVoice();
      setVoiceJoined(false);
    }
    authStateRef.current = null;
    setMatchState(null);
    setVictoryMeta(null);
    void refreshDirectory();
  };

  const toggleAudioMute = () => {
    const next = !muted;
    setMuted(next);
    unoSound.setMuted(next);
  };

  const handleRpsMatchComplete = (won: boolean, xpGained: number, coinsGained: number) => {
    updateProfile({
      xp: profile.xp + xpGained,
      coins: profile.coins + coinsGained,
      matchesPlayed: profile.matchesPlayed + 1,
      wins: profile.wins + (won ? 1 : 0)
    });
  };

  const handleOpenPackCommit = (pulledIds: string[], cost: number) => {
    const merged = Array.from(new Set([...(profile.collectedRpsIds ?? []), ...pulledIds]));
    updateProfile({
      coins: Math.max(0, profile.coins - cost),
      packsOpened: (profile.packsOpened ?? 0) + 1,
      collectedRpsIds: merged
    });
  };

  const handleClaimBonusCoins = (amount: number) => {
    updateProfile({
      coins: profile.coins + amount
    });
  };

  if (activeGame === 'rps') {
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
        <RpsArena
          profile={profile}
          initialSubTab={rpsInitialTab}
          onSwitchToUno={() => setActiveGame('uno')}
          onRpsMatchComplete={handleRpsMatchComplete}
          onOpenPackCommit={handleOpenPackCommit}
          onClaimBonusCoins={handleClaimBonusCoins}
        />
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {!matchState ? (
        <UnoLobby
          profile={profile}
          onUpdateProfile={updateProfile}
          onStartSolo={startSoloMatch}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onStartSquadMatch={startSquadMatch}
          activeRoomCode={activeRoomCode}
          squadPeers={squadPeers}
          hostId={hostId}
          openRooms={openRooms}
          leaderboard={leaderboard}
          worldMessages={worldMessages}
          onlineCount={onlineCount}
          onSendWorldChat={handleSendWorldChat}
          squadChatMessages={chatMessages}
          onSendSquadChat={handleSendChat}
          voiceJoined={voiceJoined}
          micMuted={micMuted}
          deafened={deafened}
          voiceStatusMsg={voiceStatusMsg}
          speakingIds={speakingIds}
          onJoinVoice={() => void handleJoinVoice()}
          onLeaveVoice={handleLeaveVoice}
          onToggleMic={handleToggleMic}
          onToggleDeafen={handleToggleDeafen}
          onRefreshDirectory={() => void refreshDirectory()}
          busyMessage={busyMessage}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={toggleAudioMute}
          onOpenRpsGame={(tab = 'arena') => {
            setRpsInitialTab(tab);
            setActiveGame('rps');
          }}
        />
      ) : (
        <>
          <UnoTable
            matchState={matchState}
            localId={profile.id}
            muted={muted}
            hintsDisabled={profile.hintsDisabled}
            chatMessages={chatMessages}
            worldMessages={worldMessages}
            onlineCount={onlineCount}
            speakingIds={speakingIds}
            voiceJoined={voiceJoined}
            micMuted={micMuted}
            deafened={deafened}
            voiceStatusMsg={voiceStatusMsg}
            onAction={dispatchAction}
            onToggleMute={toggleAudioMute}
            onToggleHints={() => updateProfile({ hintsDisabled: !profile.hintsDisabled })}
            onLeaveMatch={leaveMatch}
            onJoinVoice={() => void handleJoinVoice()}
            onLeaveVoice={handleLeaveVoice}
            onToggleMic={handleToggleMic}
            onToggleDeafen={handleToggleDeafen}
            onSendChat={handleSendChat}
            onSendWorldChat={handleSendWorldChat}
          />
          {matchState.phase === 'ended' && victoryMeta && (
            <UnoVictoryModal
              matchState={matchState}
              localId={profile.id}
              xpEarned={victoryMeta.xpEarned}
              coinsEarned={victoryMeta.coinsEarned}
              totalXpAfter={victoryMeta.totalXpAfter}
              leveledUp={victoryMeta.leveledUp}
              isHost={isHost}
              onPlayAgain={() =>
                matchState.mode === 'squad'
                  ? startSquadMatch(rulesRef.current)
                  : startSoloMatch(rulesRef.current)
              }
              onReturnLobby={leaveMatch}
            />
          )}
        </>
      )}
    </div>
  );
}

export default App;
