import type { FacilityMap, MatchState, PlayerState, SuitColor, Vec2 } from '../types/game';
import { findRoomAt, getRoomDisplayName } from './mapData';
import { moveWithCollision, PLAYER_RADIUS, PLAYER_SPEED } from './physics';
import { hasLineOfSight } from './raycast';
import {
  completeTask,
  KILL_RANGE,
  performKill,
  repairSabotageNode,
  reportBody,
  triggerSabotage,
  castVote
} from './stateMachine';

export interface BotSighting {
  observerId: string;
  targetId: string;
  targetColor: SuitColor;
  targetName: string;
  roomId: string;
  timestamp: number;
}

export interface BotAgentBrain {
  targetPos: Vec2 | null;
  path: Vec2[];
  taskPauseTimer: number;
  currentTaskId: string | null;
  lastDecisionAt: number;
  hasVotedInMeeting: boolean;
  hasSpokenInMeeting: boolean;
}

export interface BotMemoryState {
  brains: Record<string, BotAgentBrain>;
  sightings: BotSighting[];
}

export function createBotMemory(): BotMemoryState {
  return { brains: {}, sightings: [] };
}

function findNearestWaypoint(pos: Vec2, map: FacilityMap) {
  let best = map.waypoints[0];
  let bestDist = Infinity;
  for (const wp of map.waypoints) {
    const d = Math.hypot(wp.pos.x - pos.x, wp.pos.y - pos.y);
    if (d < bestDist) {
      bestDist = d;
      best = wp;
    }
  }
  return best;
}

/**
 * BFS over facility waypoints for smooth obstacle-free navigation across rooms.
 */
export function computeWaypointPath(start: Vec2, goal: Vec2, map: FacilityMap): Vec2[] {
  if (hasLineOfSight(start, goal, map.walls)) {
    return [goal];
  }

  const startWp = findNearestWaypoint(start, map);
  const goalWp = findNearestWaypoint(goal, map);

  const queue: string[] = [startWp.id];
  const prev: Record<string, string | null> = { [startWp.id]: null };
  const wpMap = new Map(map.waypoints.map((w) => [w.id, w]));

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === goalWp.id) break;
    const node = wpMap.get(current);
    if (!node) continue;
    for (const neighbor of node.neighbors) {
      if (!(neighbor in prev)) {
        prev[neighbor] = current;
        queue.push(neighbor);
      }
    }
  }

  const chain: Vec2[] = [];
  let cur: string | null = goalWp.id;
  while (cur) {
    const wp = wpMap.get(cur);
    if (wp) chain.unshift({ ...wp.pos });
    cur = prev[cur] ?? null;
  }

  chain.push({ ...goal });
  return chain;
}

function ensureBrain(botId: string, memory: BotMemoryState): BotAgentBrain {
  if (!memory.brains[botId]) {
    memory.brains[botId] = {
      targetPos: null,
      path: [],
      taskPauseTimer: 0,
      currentTaskId: null,
      lastDecisionAt: 0,
      hasVotedInMeeting: false,
      hasSpokenInMeeting: false
    };
  }
  return memory.brains[botId];
}

function recordSightings(state: MatchState, map: FacilityMap, memory: BotMemoryState, now: number) {
  const players = Object.values(state.players).filter((p) => p.alive && !p.inVent);
  for (const bot of players) {
    if (!bot.isBot) continue;
    for (const other of players) {
      if (other.id === bot.id) continue;
      if (hasLineOfSight(bot.pos, other.pos, map.walls, 340)) {
        memory.sightings.push({
          observerId: bot.id,
          targetId: other.id,
          targetColor: other.color,
          targetName: other.codename,
          roomId: findRoomAt(other.pos, map),
          timestamp: now
        });
      }
    }
  }
  if (memory.sightings.length > 180) {
    memory.sightings = memory.sightings.slice(-120);
  }
}

export function stepBotAgents(
  state: MatchState,
  dt: number,
  map: FacilityMap,
  memory: BotMemoryState,
  rng: () => number = Math.random
): MatchState {
  const now = Date.now();
  let next = state;

  if (next.phase === 'meeting' && next.meeting) {
    for (const bot of Object.values(next.players)) {
      if (!bot.isBot || !bot.alive) continue;
      const currentMeeting = next.meeting;
      if (!currentMeeting) break;
      const brain = ensureBrain(bot.id, memory);

      if (!brain.hasSpokenInMeeting && currentMeeting.timeRemaining < 41 && rng() < 0.25) {
        brain.hasSpokenInMeeting = true;
        const recent = memory.sightings
          .filter((s) => s.observerId === bot.id && now - s.timestamp < 25000)
          .slice(-1)[0];

        const msgText =
          bot.role === 'mole'
            ? `I was decrypting in ${getRoomDisplayName(findRoomAt(bot.pos, map), map)}. Clear on my end.`
            : recent
              ? `Spotted ${recent.targetName} (${recent.targetColor.toUpperCase()}) near ${getRoomDisplayName(recent.roomId, map)}.`
              : `No contact yet. Staying on tasks.`;

        next = {
          ...next,
          meeting: {
            ...currentMeeting,
            messages: [
              ...currentMeeting.messages,
              {
                id: `bot_msg_${bot.id}_${now}`,
                senderId: bot.id,
                senderName: bot.codename,
                senderColor: bot.color,
                text: msgText,
                timestamp: now
              }
            ]
          }
        };
      }

      const meetingForVote = next.meeting;
      if (meetingForVote && !brain.hasVotedInMeeting && meetingForVote.timeRemaining < 35 && rng() < 0.3) {
        brain.hasVotedInMeeting = true;
        const aliveCandidates = Object.values(next.players).filter(
          (p) => p.alive && p.id !== bot.id
        );
        const recent = memory.sightings
          .filter((s) => s.observerId === bot.id && now - s.timestamp < 18000)
          .slice(-1)[0];

        let target: string | 'skip' = 'skip';
        if (bot.role === 'mole' && aliveCandidates.length > 0 && rng() < 0.6) {
          const op = aliveCandidates.find((p) => p.role !== 'mole');
          target = op ? op.id : 'skip';
        } else if (recent && next.players[recent.targetId]?.alive && rng() < 0.45) {
          target = recent.targetId;
        }
        next = castVote(next, bot.id, target);
      }
    }
    return next;
  }

  // Reset meeting flags outside meetings
  for (const brain of Object.values(memory.brains)) {
    brain.hasVotedInMeeting = false;
    brain.hasSpokenInMeeting = false;
  }

  if (next.phase !== 'active') return next;

  recordSightings(next, map, memory, now);

  const botList = Object.values(next.players).filter((p) => p.isBot && p.alive);
  for (const bot of botList) {
    const brain = ensureBrain(bot.id, memory);

    // 1. Operatives report visible unreported dead bodies
    if (bot.role !== 'mole') {
      const visibleBody = next.bodies.find(
        (b) => !b.reported && hasLineOfSight(bot.pos, b.pos, map.walls, 280)
      );
      if (visibleBody) {
        const rep = reportBody(next, bot.id, visibleBody.id);
        if (rep.ok) return rep.state;
      }
    }

    // 2. Mole opportunistic takedown when isolated (no witness in sight)
    if (bot.role === 'mole' && bot.killCooldownRemaining <= 0) {
      const targets = Object.values(next.players).filter(
        (p) => p.alive && p.role !== 'mole' && !p.inVent
      );
      const closeTarget = targets.find(
        (t) =>
          Math.hypot(t.pos.x - bot.pos.x, t.pos.y - bot.pos.y) <= KILL_RANGE - 10 &&
          hasLineOfSight(bot.pos, t.pos, map.walls, KILL_RANGE)
      );
      if (closeTarget) {
        const witnesses = targets.filter(
          (w) => w.id !== closeTarget.id && hasLineOfSight(w.pos, bot.pos, map.walls, 320)
        );
        if (witnesses.length === 0) {
          const res = performKill(next, bot.id, closeTarget.id, map);
          if (res.ok) {
            next = res.state;
            brain.path = [];
            continue;
          }
        }
      }

      if (!next.sabotage && next.sabotageCooldownRemaining <= 0 && rng() < 0.015) {
        const sabTypes = ['blackout', 'comms_jam', 'reactor'] as const;
        const pick = sabTypes[Math.floor(rng() * sabTypes.length)];
        const sab = triggerSabotage(next, bot.id, pick, map);
        if (sab.ok) next = sab.state;
      }
    }

    // 3. Task pause simulation
    if (brain.taskPauseTimer > 0) {
      brain.taskPauseTimer -= dt;
      if (brain.taskPauseTimer <= 0 && brain.currentTaskId) {
        if (bot.role !== 'mole') {
          next = completeTask(next, bot.id, brain.currentTaskId);
        }
        brain.currentTaskId = null;
      }
      continue;
    }

    // 4. Pick goal (repair sabotage, complete assigned task, or roam)
    if (brain.path.length === 0) {
      if (next.sabotage && bot.role !== 'mole') {
        const unfixed = next.sabotage.repairNodes.find((n) => !n.fixed);
        if (unfixed) {
          brain.path = computeWaypointPath(bot.pos, unfixed.pos, map);
        }
      }

      if (brain.path.length === 0) {
        const remainingTasks = bot.assignedTaskIds.filter(
          (tid) => !bot.completedTaskIds.includes(tid)
        );
        if (remainingTasks.length > 0) {
          const tid = remainingTasks[Math.floor(rng() * remainingTasks.length)];
          const station = map.tasks.find((t) => t.id === tid);
          if (station) {
            brain.currentTaskId = station.id;
            brain.path = computeWaypointPath(bot.pos, station.pos, map);
          }
        } else {
          const wp = map.waypoints[Math.floor(rng() * map.waypoints.length)];
          brain.path = computeWaypointPath(bot.pos, wp.pos, map);
        }
      }
    }

    // 5. Move along path
    const currentBot: PlayerState = next.players[bot.id];
    const waypoint = brain.path[0];
    if (waypoint) {
      const dx = waypoint.x - currentBot.pos.x;
      const dy = waypoint.y - currentBot.pos.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 22) {
        brain.path.shift();
        if (brain.path.length === 0) {
          if (next.sabotage && bot.role !== 'mole') {
            const nearNode = next.sabotage.repairNodes.find(
              (n) => !n.fixed && Math.hypot(n.pos.x - currentBot.pos.x, n.pos.y - currentBot.pos.y) < 90
            );
            if (nearNode) {
              next = repairSabotageNode(next, bot.id, nearNode.id);
            }
          } else if (brain.currentTaskId) {
            brain.taskPauseTimer = 2.4 + rng() * 2.2;
          }
        }
      } else {
        const speed = PLAYER_SPEED * 0.88;
        const vel = { x: (dx / dist) * speed, y: (dy / dist) * speed };
        const moved = moveWithCollision(
          currentBot.pos,
          vel,
          dt,
          PLAYER_RADIUS,
          map.walls,
          { width: map.width, height: map.height }
        );
        next = {
          ...next,
          players: {
            ...next.players,
            [bot.id]: {
              ...currentBot,
              pos: moved,
              vel,
              aimAngle: Math.atan2(dy, dx)
            }
          }
        };
      }
    }
  }

  return next;
}
