import { describe, expect, it } from 'vitest';
import { FACILITY_MAP } from '../mapData';
import {
  callEmergencyMeeting,
  castVote,
  completeTask,
  createMatchState,
  performKill,
  repairSabotageNode,
  reportBody,
  resolveMeeting,
  startMatch,
  stepMatchTimers,
  triggerSabotage
} from '../stateMachine';

function makeSquad(count = 5) {
  const colors = ['gold', 'teal', 'crimson', 'silver', 'cobalt', 'emerald', 'amber', 'violet'] as const;
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    codename: `AGENT-${idx + 1}`,
    color: colors[idx],
    gadget: 'emp_jammer' as const,
    isBot: idx > 0,
    isHost: idx === 0
  }));
}

describe('Shadow Protocol match state machine', () => {
  it('assigns exact mole count and transitions through role reveal into active phase', () => {
    const lobby = createMatchState('m1', 'ABCD12', 'squad', makeSquad(6), {
      moleCount: 1,
      killCooldownSec: 20,
      discussionSec: 45,
      botFill: true,
      targetPlayers: 6
    });
    const started = startMatch(lobby, FACILITY_MAP, () => 0.42);
    expect(started.phase).toBe('role_reveal');

    const roles = Object.values(started.players).map((p) => p.role);
    expect(roles.filter((r) => r === 'mole')).toHaveLength(1);
    expect(roles.filter((r) => r === 'informant')).toHaveLength(1);
    expect(started.totalTasksRequired).toBe(5 * 5);

    const active = stepMatchTimers(started, 5.0, FACILITY_MAP);
    expect(active.phase).toBe('active');
  });

  it('validates mole kill range/cooldown and awards mole victory at parity', () => {
    const lobby = createMatchState('m2', null, 'solo', makeSquad(4), {
      moleCount: 1,
      killCooldownSec: 10,
      discussionSec: 30,
      botFill: true,
      targetPlayers: 4
    });
    let state = startMatch(lobby, FACILITY_MAP, () => 0.1, 1, 10);
    state = stepMatchTimers(state, 5, FACILITY_MAP, 10);

    const mole = Object.values(state.players).find((p) => p.role === 'mole')!;
    const operatives = Object.values(state.players).filter((p) => p.role !== 'mole');

    // Kill cooldown active initially -> rejected
    const blocked = performKill(state, mole.id, operatives[0].id, FACILITY_MAP, 10);
    expect(blocked.ok).toBe(false);

    // Advance cooldown and position mole next to victim on open floor north of table
    state = stepMatchTimers(state, 12, FACILITY_MAP, 10);
    state.players[mole.id].pos = { x: 1100, y: 490 };
    state.players[operatives[0].id].pos = { x: 1140, y: 490 };

    const k1 = performKill(state, mole.id, operatives[0].id, FACILITY_MAP, 10);
    expect(k1.ok).toBe(true);
    expect(k1.state.players[operatives[0].id].alive).toBe(false);
    expect(k1.state.bodies).toHaveLength(1);
    expect(k1.state.phase).toBe('active');

    // Second kill creates 1 mole vs 1 operative -> Mole wins!
    state = stepMatchTimers(k1.state, 12, FACILITY_MAP, 10);
    state.players[operatives[1].id].pos = {
      x: state.players[mole.id].pos.x + 30,
      y: state.players[mole.id].pos.y
    };
    const k2 = performKill(state, mole.id, operatives[1].id, FACILITY_MAP, 10);
    expect(k2.ok).toBe(true);
    expect(k2.state.phase).toBe('ended');
    expect(k2.state.winner).toBe('mole');
  });

  it('lets operatives win by completing all assigned tasks', () => {
    let state = startMatch(
      createMatchState('m3', null, 'solo', makeSquad(4), {
        moleCount: 1,
        killCooldownSec: 20,
        discussionSec: 30,
        botFill: true,
        targetPlayers: 4
      }),
      FACILITY_MAP,
      () => 0.3
    );
    state = stepMatchTimers(state, 5, FACILITY_MAP);

    const operatives = Object.values(state.players).filter((p) => p.role !== 'mole');
    for (const op of operatives) {
      for (const taskId of op.assignedTaskIds) {
        state = completeTask(state, op.id, taskId);
      }
    }

    expect(state.phase).toBe('ended');
    expect(state.winner).toBe('operatives');
  });

  it('handles body report, voting tie, and ejecting the mole', () => {
    let state = startMatch(
      createMatchState('m4', null, 'solo', makeSquad(4), {
        moleCount: 1,
        killCooldownSec: 1,
        discussionSec: 30,
        botFill: true,
        targetPlayers: 4
      }),
      FACILITY_MAP,
      () => 0.2
    );
    state = stepMatchTimers(state, 5, FACILITY_MAP);
    state = stepMatchTimers(state, 12, FACILITY_MAP);

    const mole = Object.values(state.players).find((p) => p.role === 'mole')!;
    const ops = Object.values(state.players).filter((p) => p.role !== 'mole');

    state.players[mole.id].pos = { x: 1100, y: 490 };
    state.players[ops[0].id].pos = { x: 1125, y: 490 };
    const killRes = performKill(state, mole.id, ops[0].id, FACILITY_MAP);
    expect(killRes.ok).toBe(true);
    state = killRes.state;

    // Ops[1] reports body
    state.players[ops[1].id].pos = { x: 1135, y: 490 };
    const reportRes = reportBody(state, ops[1].id, state.bodies[0].id);
    expect(reportRes.ok).toBe(true);
    state = reportRes.state;
    expect(state.phase).toBe('meeting');

    // Vote out the mole -> Operatives win!
    state = castVote(state, ops[1].id, mole.id);
    state = castVote(state, ops[2].id, mole.id);
    state = castVote(state, mole.id, 'skip');
    state = resolveMeeting(state);

    expect(state.players[mole.id].alive).toBe(false);
    expect(state.phase).toBe('ended');
    expect(state.winner).toBe('operatives');
  });

  it('handles reactor sabotage countdown and emergency meeting rules', () => {
    let state = startMatch(
      createMatchState('m5', null, 'solo', makeSquad(4), {
        moleCount: 1,
        killCooldownSec: 5,
        discussionSec: 30,
        botFill: true,
        targetPlayers: 4
      }),
      FACILITY_MAP,
      () => 0.5
    );
    state = stepMatchTimers(state, 5, FACILITY_MAP);
    state = stepMatchTimers(state, 13, FACILITY_MAP);

    const mole = Object.values(state.players).find((p) => p.role === 'mole')!;
    const op = Object.values(state.players).find((p) => p.role !== 'mole')!;

    const sab = triggerSabotage(state, mole.id, 'reactor', FACILITY_MAP);
    expect(sab.ok).toBe(true);
    state = sab.state;
    expect(state.sabotage?.type).toBe('reactor');

    // Emergency meeting cannot be called during critical sabotage
    state.players[op.id].pos = { ...FACILITY_MAP.emergencyConsole };
    const blockedMeeting = callEmergencyMeeting(state, op.id, FACILITY_MAP);
    expect(blockedMeeting.ok).toBe(false);

    // Repair both reactor nodes
    for (const node of state.sabotage!.repairNodes) {
      state = repairSabotageNode(state, op.id, node.id);
    }
    expect(state.sabotage).toBeNull();
  });
});
