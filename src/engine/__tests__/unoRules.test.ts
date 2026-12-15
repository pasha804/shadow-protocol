import { describe, expect, it } from 'vitest';
import {
  buildDeck,
  canPlayCard,
  createUnoMatch,
  applyUnoAction,
  redactStateForPlayer,
  DEFAULT_HOUSE_RULES
} from '../unoRules';
import type { HouseRules, UnoCard, UnoMatchState } from '../../types/uno';

const SEEDED = (() => {
  let s = 42;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
})();

function baseLobbyPlayers(count: 2 | 3 | 4 = 3) {
  const list = [
    { id: 'p1', codename: 'PASHA', avatarColor: 'gold' as const, level: 3, rankTitle: 'STREET AGENT', isBot: false, isHost: true },
    { id: 'p2', codename: 'BOT-NOVA', avatarColor: 'teal' as const, level: 2, rankTitle: 'STREET AGENT', isBot: true, isHost: false },
    { id: 'p3', codename: 'BOT-REAPER', avatarColor: 'crimson' as const, level: 4, rankTitle: 'CARD SHARK', isBot: true, isHost: false },
    { id: 'p4', codename: 'BOT-GHOST', avatarColor: 'cobalt' as const, level: 5, rankTitle: 'CARD SHARK', isBot: true, isHost: false }
  ];
  return list.slice(0, count);
}

describe('UNO Rules Engine (Classic & Royale Chaos)', () => {
  it('builds an exact 108-card Classic UNO deck and 120-card Chaos deck', () => {
    const classic = buildDeck('classic');
    expect(classic).toHaveLength(108);
    expect(classic.filter((c) => c.value === '0')).toHaveLength(4);
    expect(classic.filter((c) => c.value === 'wild')).toHaveLength(4);
    expect(classic.filter((c) => c.value === 'wild4')).toHaveLength(4);

    const chaos = buildDeck('chaos');
    expect(chaos).toHaveLength(120);
    expect(chaos.filter((c) => c.value === 'wild6')).toHaveLength(2);
    expect(chaos.filter((c) => c.value === 'swap_hands')).toHaveLength(2);
    expect(chaos.filter((c) => c.value === 'silence')).toHaveLength(2);
    expect(chaos.filter((c) => c.value === 'duel')).toHaveLength(2);
  });

  it('deals 7 cards each and places a non-wild starter card on discard pile', () => {
    const rules: HouseRules = { ...DEFAULT_HOUSE_RULES, deckMode: 'classic', targetPlayers: 3 };
    const state = createUnoMatch('m1', null, 'solo', baseLobbyPlayers(3), rules, SEEDED);
    expect(state.phase).toBe('active');
    expect(state.seatOrder).toHaveLength(3);
    for (const id of state.seatOrder) {
      expect(state.players[id].hand).toHaveLength(7);
      expect(state.players[id].cardCount).toBe(7);
    }
    expect(state.discardPile).toHaveLength(1);
    expect(state.discardPile[0].color).not.toBe('wild');
    expect(state.activeColor).toBe(state.discardPile[0].color);
  });

  it('treats Reverse as Skip in 2-player matches', () => {
    const state = createUnoMatch('m2', null, 'solo', baseLobbyPlayers(2), { ...DEFAULT_HOUSE_RULES, targetPlayers: 2 }, SEEDED);
    const reverseCard: UnoCard = { id: 'c_rev', color: 'red', value: 'reverse' };
    state.discardPile = [{ id: 'top', color: 'red', value: '5' }];
    state.activeColor = 'red';
    state.currentTurnIndex = 0;
    state.players.p1.hand = [reverseCard, { id: 'extra', color: 'blue', value: '2' }];

    const next = applyUnoAction(state, { type: 'play_card', playerId: 'p1', cardId: 'c_rev' });
    expect(next.currentTurnIndex).toBe(0);
    expect(next.lastEvent?.kind).toBe('reversed');
  });

  it('supports +2 -> +4 -> +6 draw stacking and delivers exact penalty barrage on draw', () => {
    const rules: HouseRules = { ...DEFAULT_HOUSE_RULES, deckMode: 'chaos', stackingEnabled: true, targetPlayers: 3 };
    const state = createUnoMatch('m3', null, 'solo', baseLobbyPlayers(3), rules, SEEDED);
    state.discardPile = [{ id: 'top', color: 'blue', value: '7' }];
    state.activeColor = 'blue';
    state.currentTurnIndex = 0;

    state.players.p1.hand = [
      { id: 'c_d2', color: 'blue', value: 'draw2' },
      { id: 'c_keep1', color: 'red', value: '1' }
    ];
    state.players.p2.hand = [
      { id: 'c_w4', color: 'wild', value: 'wild4' },
      { id: 'c_keep2', color: 'green', value: '3' }
    ];
    state.players.p3.hand = [
      { id: 'c_w6', color: 'wild', value: 'wild6' },
      { id: 'c_keep3', color: 'yellow', value: '9' }
    ];

    let s = applyUnoAction(state, { type: 'play_card', playerId: 'p1', cardId: 'c_d2' });
    expect(s.pendingDrawCount).toBe(2);
    expect(s.currentTurnIndex).toBe(1);

    // P2 cannot stack a plain number under active draw penalty
    expect(canPlayCard(s, { id: 'nope', color: 'blue', value: '8' })).toBe(false);
    // P2 stacks +4 choosing red
    s = applyUnoAction(s, { type: 'play_card', playerId: 'p2', cardId: 'c_w4', chosenColor: 'red' });
    expect(s.pendingDrawCount).toBe(6);
    expect(s.activeColor).toBe('red');
    expect(s.currentTurnIndex).toBe(2);

    // P3 stacks +6 choosing green
    s = applyUnoAction(s, { type: 'play_card', playerId: 'p3', cardId: 'c_w6', chosenColor: 'green' });
    expect(s.pendingDrawCount).toBe(12);
    expect(s.currentTurnIndex).toBe(0);

    // P1 takes the stacked +12 penalty barrage
    const beforeCount = s.players.p1.hand.length;
    s = applyUnoAction(s, { type: 'draw_card', playerId: 'p1' });
    expect(s.players.p1.hand.length).toBe(beforeCount + 12);
    expect(s.pendingDrawCount).toBe(0);
    expect(s.lastEvent?.kind).toBe('penalty_barrage');
    expect(s.lastEvent?.count).toBe(12);
    expect(s.currentTurnIndex).toBe(1);
  });

  it('executes Chaos Swap Hands, Silence, and Duel Swords accurately', () => {
    const rules: HouseRules = { ...DEFAULT_HOUSE_RULES, deckMode: 'chaos', targetPlayers: 3 };
    const state = createUnoMatch('m4', null, 'solo', baseLobbyPlayers(3), rules, SEEDED);
    state.currentTurnIndex = 0;
    state.players.p1.hand = [
      { id: 'c_swap', color: 'wild', value: 'swap_hands' },
      { id: 'c_high', color: 'red', value: '9' },
      { id: 'c_silence', color: 'wild', value: 'silence' },
      { id: 'c_duel', color: 'wild', value: 'duel' }
    ];
    state.players.p2.hand = [
      { id: 'p2_a', color: 'green', value: '2' },
      { id: 'p2_b', color: 'blue', value: '4' }
    ];

    // Swap Hands P1 <-> P2
    let s = applyUnoAction(state, {
      type: 'play_card',
      playerId: 'p1',
      cardId: 'c_swap',
      chosenColor: 'green',
      targetPlayerId: 'p2'
    });
    expect(s.players.p1.hand.map((c) => c.id)).toEqual(['p2_a', 'p2_b']);
    expect(s.players.p2.hand.map((c) => c.id)).toEqual(['c_high', 'c_silence', 'c_duel']);
    expect(s.lastEvent?.kind).toBe('swap_hands');

    // Duel Swords by P2 vs P1 (P2 has 9, P1 has 4 -> P1 draws 2)
    s.currentTurnIndex = 1;
    const p1BeforeDuel = s.players.p1.hand.length;
    s = applyUnoAction(s, {
      type: 'play_card',
      playerId: 'p2',
      cardId: 'c_duel',
      chosenColor: 'red',
      targetPlayerId: 'p1'
    });
    expect(s.lastEvent?.kind).toBe('duel_clash');
    expect(s.lastEvent?.duelDetail?.loserId).toBe('p1');
    expect(s.players.p1.hand.length).toBe(p1BeforeDuel + 2);
  });

  it('handles UNO callout and Catch +2 penalty + victory on 0 cards', () => {
    const state: UnoMatchState = createUnoMatch('m5', null, 'solo', baseLobbyPlayers(2), { ...DEFAULT_HOUSE_RULES, targetPlayers: 2 }, SEEDED);
    state.discardPile = [{ id: 'top', color: 'yellow', value: '4' }];
    state.activeColor = 'yellow';
    state.currentTurnIndex = 0;
    state.players.p1.hand = [
      { id: 'c1', color: 'yellow', value: '7' },
      { id: 'c2', color: 'yellow', value: '8' }
    ];

    // Drop to 1 card -> vulnerable
    let s = applyUnoAction(state, { type: 'play_card', playerId: 'p1', cardId: 'c1' });
    expect(s.players.p1.hand).toHaveLength(1);
    expect(s.unoVulnerablePlayerId).toBe('p1');

    // Opponent catches P1 before P1 shouts UNO -> +2 cards
    s = applyUnoAction(s, { type: 'catch_uno', catcherId: 'p2' });
    expect(s.players.p1.hand).toHaveLength(3);
    expect(s.unoVulnerablePlayerId).toBeNull();
    expect(s.lastEvent?.kind).toBe('uno_caught');

    // Redact hides opponent card faces cleanly
    const viewForP2 = redactStateForPlayer(s, 'p2');
    expect(viewForP2.players.p1.hand.every((c) => c.value === '0' && c.id.startsWith('hidden_'))).toBe(true);
    expect(viewForP2.players.p1.cardCount).toBe(3);

    // P1 empties hand -> match ends (2P match)
    s.currentTurnIndex = 0;
    s.players.p1.hand = [{ id: 'final', color: 'yellow', value: '5' }];
    s.discardPile = [{ id: 'top2', color: 'yellow', value: '4' }];
    s.activeColor = 'yellow';
    s = applyUnoAction(s, { type: 'play_card', playerId: 'p1', cardId: 'final' });
    expect(s.phase).toBe('ended');
    expect(s.winnerId).toBe('p1');
    expect(s.finishOrder).toEqual(['p1', 'p2']);
    expect(s.lastEvent?.kind).toBe('round_won');
  });

  it('continues 4-player match after 1st and 2nd finish until only 1 player remains with full rankings', () => {
    const state = createUnoMatch('m6', null, 'solo', baseLobbyPlayers(4), { ...DEFAULT_HOUSE_RULES, targetPlayers: 4 }, SEEDED);
    state.discardPile = [{ id: 'top', color: 'red', value: '3' }];
    state.activeColor = 'red';
    state.currentTurnIndex = 0;
    state.players.p1.hand = [{ id: 'f1', color: 'red', value: '4' }];
    state.players.p2.hand = [{ id: 'f2', color: 'red', value: '5' }];
    state.players.p3.hand = [{ id: 'f3', color: 'red', value: '6' }];
    state.players.p4.hand = [{ id: 'f4', color: 'blue', value: '9' }, { id: 'f5', color: 'green', value: '8' }];

    // P1 finishes 1st -> match MUST stay active for remaining 3 players!
    let s = applyUnoAction(state, { type: 'play_card', playerId: 'p1', cardId: 'f1' });
    expect(s.phase).toBe('active');
    expect(s.finishOrder).toEqual(['p1']);
    expect(s.lastEvent?.kind).toBe('player_finished');
    expect(s.seatOrder[s.currentTurnIndex]).toBe('p2');

    // P2 finishes 2nd -> match MUST stay active for P3 and P4!
    s = applyUnoAction(s, { type: 'play_card', playerId: 'p2', cardId: 'f2' });
    expect(s.phase).toBe('active');
    expect(s.finishOrder).toEqual(['p1', 'p2']);
    expect(s.seatOrder[s.currentTurnIndex]).toBe('p3');

    // P3 finishes 3rd -> only P4 remains, so match ENDS with exact 1st-4th ranking!
    s = applyUnoAction(s, { type: 'play_card', playerId: 'p3', cardId: 'f3' });
    expect(s.phase).toBe('ended');
    expect(s.winnerId).toBe('p1');
    expect(s.finishOrder).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(s.lastEvent?.kind).toBe('round_won');
  });
});
