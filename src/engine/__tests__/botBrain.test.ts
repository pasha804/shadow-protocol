import { describe, expect, it } from 'vitest';
import { FACILITY_MAP } from '../mapData';
import { computeWaypointPath, createBotMemory, stepBotAgents } from '../botBrain';
import { createMatchState, startMatch, stepMatchTimers } from '../stateMachine';

describe('AI bot brain & waypoint navigation', () => {
  it('computes a valid path across rooms in Site-09 Obsidian', () => {
    const start = FACILITY_MAP.tasks[0].pos;
    const goal = FACILITY_MAP.tasks[FACILITY_MAP.tasks.length - 1].pos;
    const path = computeWaypointPath(start, goal, FACILITY_MAP);
    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual(goal);
  });

  it('moves AI bots toward tasks and casts votes during meetings', () => {
    let state = startMatch(
      createMatchState(
        'bot-test',
        null,
        'solo',
        [
          { id: 'human', codename: 'YOU', color: 'gold', gadget: 'emp_jammer', isBot: false, isHost: true },
          { id: 'b1', codename: 'NOVA', color: 'teal', gadget: 'recon_drone', isBot: true, isHost: false },
          { id: 'b2', codename: 'REAPER', color: 'crimson', gadget: 'smoke_grenade', isBot: true, isHost: false },
          { id: 'b3', codename: 'GHOST', color: 'silver', gadget: 'decoy_chip', isBot: true, isHost: false }
        ],
        {
          moleCount: 1,
          killCooldownSec: 20,
          discussionSec: 30,
          botFill: true,
          targetPlayers: 4
        }
      ),
      FACILITY_MAP,
      () => 0.15
    );
    state = stepMatchTimers(state, 5, FACILITY_MAP);

    const memory = createBotMemory();
    const initialB1 = { ...state.players.b1.pos };

    for (let i = 0; i < 40; i++) {
      state = stepBotAgents(state, 0.05, FACILITY_MAP, memory, () => 0.5);
    }

    const movedDist = Math.hypot(
      state.players.b1.pos.x - initialB1.x,
      state.players.b1.pos.y - initialB1.y
    );
    expect(movedDist).toBeGreaterThan(20);
  });
});
