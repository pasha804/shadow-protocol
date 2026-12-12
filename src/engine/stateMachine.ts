import type {
  ActiveSabotage,
  DeadBody,
  FacilityMap,
  GadgetId,
  MatchSettings,
  MatchState,
  PlayerState,
  Role,
  SabotageType,
  SuitColor
} from '../types/game';
import { findRoomAt } from './mapData';
import { hasLineOfSight } from './raycast';

export const KILL_RANGE = 95;
export const INTERACT_RANGE = 88;
export const ROLE_REVEAL_DURATION = 4.2;
export const EJECT_DURATION = 4.0;
export const TASKS_PER_OPERATIVE = 5;

export interface LobbyPlayerInput {
  id: string;
  codename: string;
  color: SuitColor;
  gadget: GadgetId;
  isBot: boolean;
  isHost: boolean;
}

function getRingSpawn(index: number, total: number, center: { x: number; y: number }) {
  const angle = (index / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
  const radius = 112;
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + Math.sin(angle) * radius
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createMatchState(
  matchId: string,
  roomCode: string | null,
  mode: 'solo' | 'squad',
  lobbyPlayers: LobbyPlayerInput[],
  settings: MatchSettings
): MatchState {
  const players: Record<string, PlayerState> = {};
  lobbyPlayers.forEach((lp, idx) => {
    players[lp.id] = {
      id: lp.id,
      codename: lp.codename,
      color: lp.color,
      gadget: lp.gadget,
      isBot: lp.isBot,
      isHost: lp.isHost,
      role: 'operative',
      alive: true,
      inVent: false,
      pos: getRingSpawn(idx, lobbyPlayers.length, { x: 1100, y: 620 }),
      vel: { x: 0, y: 0 },
      aimAngle: 0,
      assignedTaskIds: [],
      completedTaskIds: [],
      killCooldownRemaining: settings.killCooldownSec,
      emergencyCallsLeft: 1,
      forensicScanLeft: 1,
      connected: true
    };
  });

  return {
    matchId,
    roomCode,
    mode,
    phase: 'lobby',
    phaseTimer: 0,
    players,
    bodies: [],
    sabotage: null,
    sabotageCooldownRemaining: 12,
    meeting: null,
    winner: null,
    winReason: null,
    totalTasksRequired: 0,
    totalTasksCompleted: 0,
    startedAt: Date.now()
  };
}

export function startMatch(
  state: MatchState,
  map: FacilityMap,
  rng: () => number = Math.random,
  moleCount = 1,
  killCooldownSec = 20
): MatchState {
  const playerIds = Object.keys(state.players);
  const shuffledIds = shuffleWithRng(playerIds, rng);
  const actualMoles = Math.min(moleCount, Math.max(1, Math.floor(playerIds.length / 4)));
  const allTaskIds = map.tasks.map((t) => t.id);

  const nextPlayers: Record<string, PlayerState> = {};
  let totalTasksRequired = 0;

  playerIds.forEach((id, idx) => {
    const p = state.players[id];
    const moleIdx = shuffledIds.indexOf(id);
    let role: Role = 'operative';
    if (moleIdx < actualMoles) {
      role = 'mole';
    } else if (playerIds.length >= 6 && moleIdx === actualMoles) {
      role = 'informant';
    }

    const assignedTaskIds = shuffleWithRng(allTaskIds, rng).slice(0, TASKS_PER_OPERATIVE);
    if (role !== 'mole') {
      totalTasksRequired += assignedTaskIds.length;
    }

    nextPlayers[id] = {
      ...p,
      role,
      alive: true,
      inVent: false,
      pos: getRingSpawn(idx, playerIds.length, map.spawnPoint),
      vel: { x: 0, y: 0 },
      assignedTaskIds,
      completedTaskIds: [],
      killCooldownRemaining: role === 'mole' ? Math.max(8, killCooldownSec * 0.5) : 0,
      emergencyCallsLeft: 1,
      forensicScanLeft: role === 'informant' ? 1 : 0
    };
  });

  return {
    ...state,
    phase: 'role_reveal',
    phaseTimer: ROLE_REVEAL_DURATION,
    players: nextPlayers,
    bodies: [],
    sabotage: null,
    sabotageCooldownRemaining: 12,
    meeting: null,
    winner: null,
    winReason: null,
    totalTasksRequired,
    totalTasksCompleted: 0,
    startedAt: Date.now()
  };
}

export function checkWinCondition(state: MatchState): MatchState {
  if (state.phase === 'ended' || state.phase === 'lobby') return state;

  const alivePlayers = Object.values(state.players).filter((p) => p.alive);
  const aliveMoles = alivePlayers.filter((p) => p.role === 'mole').length;
  const aliveOps = alivePlayers.filter((p) => p.role !== 'mole').length;

  if (aliveMoles === 0) {
    return {
      ...state,
      phase: 'ended',
      winner: 'operatives',
      winReason: 'The Mole was neutralized by the squad.'
    };
  }

  if (aliveMoles >= aliveOps) {
    return {
      ...state,
      phase: 'ended',
      winner: 'mole',
      winReason: 'The Mole achieved numerical parity in Site-09.'
    };
  }

  if (state.totalTasksRequired > 0 && state.totalTasksCompleted >= state.totalTasksRequired) {
    return {
      ...state,
      phase: 'ended',
      winner: 'operatives',
      winReason: 'All covert facility protocols were decrypted.'
    };
  }

  return state;
}

export function stepMatchTimers(
  state: MatchState,
  dt: number,
  map: FacilityMap,
  killCooldownSec = 20
): MatchState {
  let next = state;

  if (next.phase === 'role_reveal') {
    const remaining = Math.max(0, next.phaseTimer - dt);
    if (remaining === 0) {
      return { ...next, phase: 'active', phaseTimer: 0 };
    }
    return { ...next, phaseTimer: remaining };
  }

  if (next.phase === 'ejecting') {
    const remaining = Math.max(0, next.phaseTimer - dt);
    if (remaining === 0) {
      const resetPlayers: Record<string, PlayerState> = {};
      const ids = Object.keys(next.players);
      ids.forEach((id, idx) => {
        const p = next.players[id];
        resetPlayers[id] = {
          ...p,
          inVent: false,
          pos: getRingSpawn(idx, ids.length, map.spawnPoint),
          vel: { x: 0, y: 0 },
          killCooldownRemaining: p.role === 'mole' ? killCooldownSec : 0
        };
      });
      return checkWinCondition({
        ...next,
        phase: 'active',
        phaseTimer: 0,
        players: resetPlayers,
        bodies: [],
        meeting: null
      });
    }
    return { ...next, phaseTimer: remaining };
  }

  if (next.phase === 'meeting' && next.meeting) {
    const remaining = Math.max(0, next.meeting.timeRemaining - dt);
    if (remaining === 0) {
      return resolveMeeting(next);
    }
    return {
      ...next,
      meeting: { ...next.meeting, timeRemaining: remaining }
    };
  }

  if (next.phase === 'active') {
    const nextPlayers: Record<string, PlayerState> = {};
    for (const [id, p] of Object.entries(next.players)) {
      nextPlayers[id] =
        p.role === 'mole' && p.killCooldownRemaining > 0
          ? { ...p, killCooldownRemaining: Math.max(0, p.killCooldownRemaining - dt) }
          : p;
    }

    let sabotage = next.sabotage;
    if (sabotage && sabotage.type === 'reactor') {
      const timeLeft = Math.max(0, sabotage.timeRemaining - dt);
      if (timeLeft === 0) {
        return {
          ...next,
          players: nextPlayers,
          phase: 'ended',
          winner: 'mole',
          winReason: 'Reactor Core meltdown exceeded containment limits.'
        };
      }
      sabotage = { ...sabotage, timeRemaining: timeLeft };
    }

    next = {
      ...next,
      players: nextPlayers,
      sabotage,
      sabotageCooldownRemaining: Math.max(0, next.sabotageCooldownRemaining - dt)
    };
  }

  return next;
}

export function performKill(
  state: MatchState,
  killerId: string,
  victimId: string,
  map: FacilityMap,
  killCooldownSec = 20
): { ok: boolean; reason?: string; state: MatchState } {
  if (state.phase !== 'active') return { ok: false, reason: 'Match not active', state };
  const killer = state.players[killerId];
  const victim = state.players[victimId];
  if (!killer || !victim) return { ok: false, reason: 'Invalid target', state };
  if (killer.role !== 'mole' || !killer.alive || killer.inVent) {
    return { ok: false, reason: 'Cannot eliminate', state };
  }
  if (!victim.alive || victim.inVent || victim.role === 'mole') {
    return { ok: false, reason: 'Target invalid', state };
  }
  if (killer.killCooldownRemaining > 0) {
    return { ok: false, reason: 'Cooldown active', state };
  }

  const dist = Math.hypot(killer.pos.x - victim.pos.x, killer.pos.y - victim.pos.y);
  if (dist > KILL_RANGE) {
    return { ok: false, reason: 'Out of range', state };
  }
  if (!hasLineOfSight(killer.pos, victim.pos, map.walls, KILL_RANGE + 20)) {
    return { ok: false, reason: 'Wall blocks takedown', state };
  }

  const body: DeadBody = {
    id: `body_${victim.id}_${Date.now()}`,
    victimId: victim.id,
    victimCodename: victim.codename,
    victimColor: victim.color,
    pos: { ...victim.pos },
    roomId: findRoomAt(victim.pos, map),
    reported: false
  };

  const nextState: MatchState = {
    ...state,
    players: {
      ...state.players,
      [killerId]: {
        ...killer,
        pos: { ...victim.pos },
        killCooldownRemaining: killCooldownSec
      },
      [victimId]: {
        ...victim,
        alive: false,
        vel: { x: 0, y: 0 }
      }
    },
    bodies: [...state.bodies, body]
  };

  return { ok: true, state: checkWinCondition(nextState) };
}

export function completeTask(state: MatchState, playerId: string, taskId: string): MatchState {
  if (state.phase !== 'active') return state;
  const player = state.players[playerId];
  if (!player || player.role === 'mole') return state;
  if (!player.assignedTaskIds.includes(taskId) || player.completedTaskIds.includes(taskId)) {
    return state;
  }

  const updatedPlayer: PlayerState = {
    ...player,
    completedTaskIds: [...player.completedTaskIds, taskId]
  };

  const nextState: MatchState = {
    ...state,
    players: { ...state.players, [playerId]: updatedPlayer },
    totalTasksCompleted: state.totalTasksCompleted + 1
  };

  return checkWinCondition(nextState);
}

export function triggerSabotage(
  state: MatchState,
  moleId: string,
  type: SabotageType,
  _map: FacilityMap
): { ok: boolean; state: MatchState } {
  if (state.phase !== 'active' || state.sabotage || state.sabotageCooldownRemaining > 0) {
    return { ok: false, state };
  }
  const mole = state.players[moleId];
  if (!mole || mole.role !== 'mole' || !mole.alive) {
    return { ok: false, state };
  }

  const repairNodes: ActiveSabotage['repairNodes'] =
    type === 'blackout'
      ? [{ id: 'fix_power_grid', pos: { x: 1100, y: 1140 }, fixed: false, label: 'Power Core Breaker' }]
      : type === 'comms_jam'
        ? [{ id: 'fix_comms_relay', pos: { x: 1840, y: 185 }, fixed: false, label: 'Security Comms Relay' }]
        : [
            { id: 'fix_reactor_left', pos: { x: 960, y: 1290 }, fixed: false, label: 'West Coolant Valve' },
            { id: 'fix_reactor_right', pos: { x: 1240, y: 1290 }, fixed: false, label: 'East Coolant Valve' }
          ];

  return {
    ok: true,
    state: {
      ...state,
      sabotage: {
        type,
        triggeredBy: moleId,
        timeRemaining: type === 'reactor' ? 45 : 999,
        repairNodes
      },
      sabotageCooldownRemaining: 28
    }
  };
}

export function repairSabotageNode(state: MatchState, playerId: string, nodeId: string): MatchState {
  if (!state.sabotage || !state.players[playerId]?.alive) return state;
  const updatedNodes = state.sabotage.repairNodes.map((n) =>
    n.id === nodeId ? { ...n, fixed: true } : n
  );
  const allFixed = updatedNodes.every((n) => n.fixed);
  return {
    ...state,
    sabotage: allFixed ? null : { ...state.sabotage, repairNodes: updatedNodes }
  };
}

export function reportBody(
  state: MatchState,
  reporterId: string,
  bodyId: string,
  discussionSec = 45
): { ok: boolean; state: MatchState } {
  if (state.phase !== 'active') return { ok: false, state };
  const reporter = state.players[reporterId];
  const body = state.bodies.find((b) => b.id === bodyId && !b.reported);
  if (!reporter || !reporter.alive || !body) return { ok: false, state };

  return {
    ok: true,
    state: {
      ...state,
      phase: 'meeting',
      sabotage: state.sabotage?.type === 'reactor' ? null : state.sabotage,
      bodies: state.bodies.map((b) => (b.id === bodyId ? { ...b, reported: true } : b)),
      meeting: {
        callerId: reporterId,
        callerName: reporter.codename,
        reason: 'body_reported',
        victimColor: body.victimColor,
        victimName: body.victimCodename,
        timeRemaining: discussionSec,
        votes: {},
        messages: [
          {
            id: `sys_${Date.now()}`,
            senderId: 'system',
            senderName: 'DISPATCH',
            senderColor: 'silver',
            text: `${reporter.codename} discovered ${body.victimCodename} (${body.victimColor.toUpperCase()}) neutralized!`,
            timestamp: Date.now(),
            isSystem: true
          }
        ],
        ejectedId: null
      }
    }
  };
}

export function callEmergencyMeeting(
  state: MatchState,
  callerId: string,
  map: FacilityMap,
  discussionSec = 45
): { ok: boolean; reason?: string; state: MatchState } {
  if (state.phase !== 'active') return { ok: false, reason: 'Not active', state };
  if (state.sabotage) return { ok: false, reason: 'Resolve active sabotage first', state };
  const caller = state.players[callerId];
  if (!caller || !caller.alive || caller.emergencyCallsLeft <= 0) {
    return { ok: false, reason: 'No emergency calls remaining', state };
  }
  const dist = Math.hypot(
    caller.pos.x - map.emergencyConsole.x,
    caller.pos.y - map.emergencyConsole.y
  );
  if (dist > INTERACT_RANGE + 20) {
    return { ok: false, reason: 'Move closer to Briefing Console', state };
  }

  return {
    ok: true,
    state: {
      ...state,
      phase: 'meeting',
      players: {
        ...state.players,
        [callerId]: { ...caller, emergencyCallsLeft: caller.emergencyCallsLeft - 1 }
      },
      meeting: {
        callerId,
        callerName: caller.codename,
        reason: 'emergency',
        timeRemaining: discussionSec,
        votes: {},
        messages: [
          {
            id: `sys_${Date.now()}`,
            senderId: 'system',
            senderName: 'DISPATCH',
            senderColor: 'gold',
            text: `${caller.codename} triggered an Emergency Protocol Briefing.`,
            timestamp: Date.now(),
            isSystem: true
          }
        ],
        ejectedId: null
      }
    }
  };
}

export function castVote(
  state: MatchState,
  voterId: string,
  targetId: string | 'skip'
): MatchState {
  if (state.phase !== 'meeting' || !state.meeting) return state;
  const voter = state.players[voterId];
  if (!voter || !voter.alive) return state;
  if (targetId !== 'skip' && !state.players[targetId]?.alive) return state;

  const updatedVotes = { ...state.meeting.votes, [voterId]: targetId };
  const nextState: MatchState = {
    ...state,
    meeting: { ...state.meeting, votes: updatedVotes }
  };

  const aliveCount = Object.values(nextState.players).filter((p) => p.alive).length;
  if (Object.keys(updatedVotes).length >= aliveCount) {
    return resolveMeeting(nextState);
  }
  return nextState;
}

export function resolveMeeting(state: MatchState): MatchState {
  if (state.phase !== 'meeting' || !state.meeting) return state;

  const counts: Record<string, number> = {};
  for (const choice of Object.values(state.meeting.votes)) {
    counts[choice] = (counts[choice] ?? 0) + 1;
  }

  let topChoice: string | 'skip' = 'skip';
  let topCount = 0;
  let tied = false;

  for (const [choice, count] of Object.entries(counts)) {
    if (count > topCount) {
      topChoice = choice;
      topCount = count;
      tied = false;
    } else if (count === topCount) {
      tied = true;
    }
  }

  const ejectedId: string | 'tie' | 'skip' =
    topCount === 0 ? 'skip' : tied ? 'tie' : topChoice;

  const nextPlayers = { ...state.players };
  if (ejectedId !== 'skip' && ejectedId !== 'tie' && nextPlayers[ejectedId]) {
    nextPlayers[ejectedId] = { ...nextPlayers[ejectedId], alive: false };
  }

  const transitioned: MatchState = {
    ...state,
    phase: 'ejecting',
    phaseTimer: EJECT_DURATION,
    players: nextPlayers,
    meeting: {
      ...state.meeting,
      ejectedId
    }
  };

  return checkWinCondition(transitioned);
}
