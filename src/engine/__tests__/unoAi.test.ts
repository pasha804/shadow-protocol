import { describe, expect, it } from 'vitest';
import { chooseBotAction } from '../unoAi';
import { createUnoMatch, DEFAULT_HOUSE_RULES, applyUnoAction } from '../unoRules';
import type { HouseRules } from '../../types/uno';

describe('UNO Bot AI', () => {
  it('always returns a legal action and handles wild color + target choices', () => {
    const rules: HouseRules = { ...DEFAULT_HOUSE_RULES, deckMode: 'chaos', botDifficulty: 'tactical', targetPlayers: 3 };
    const state = createUnoMatch('ai_m1', null, 'solo', [
      { id: 'p1', codename: 'PASHA', avatarColor: 'gold', level: 2, rankTitle: 'STREET AGENT', isBot: false, isHost: true },
      { id: 'bot1', codename: 'BOT-NOVA', avatarColor: 'teal', level: 4, rankTitle: 'CARD SHARK', isBot: true, isHost: false },
      { id: 'bot2', codename: 'BOT-REAPER', avatarColor: 'crimson', level: 3, rankTitle: 'STREET AGENT', isBot: true, isHost: false }
    ], rules);

    state.currentTurnIndex = 1;
    state.discardPile = [{ id: 'top', color: 'red', value: '3' }];
    state.activeColor = 'red';
    state.players.bot1.hand = [
      { id: 'b_swap', color: 'wild', value: 'swap_hands' },
      { id: 'b_num', color: 'blue', value: '9' }
    ];
    state.players.p1.hand = [{ id: 'p_only', color: 'green', value: '1' }];

    const action = chooseBotAction(state, 'bot1');
    expect(action).not.toBeNull();
    if (!action) throw new Error('Expected bot action');
    expect(action.type).toBe('play_card');
    if (action.type === 'play_card') {
      expect(action.targetPlayerId).toBe('p1');
      expect(action.chosenColor).toBeDefined();
    }
    const next = applyUnoAction(state, action);
    expect(next.lastEvent?.kind).toBe('swap_hands');
  });

  it('accepts penalty draw when pending draw cannot be stacked', () => {
    const state = createUnoMatch('ai_m2', null, 'solo', [
      { id: 'p1', codename: 'PASHA', avatarColor: 'gold', level: 2, rankTitle: 'STREET AGENT', isBot: false, isHost: true },
      { id: 'bot1', codename: 'BOT-NOVA', avatarColor: 'teal', level: 4, rankTitle: 'CARD SHARK', isBot: true, isHost: false }
    ], { ...DEFAULT_HOUSE_RULES, targetPlayers: 2 });

    state.currentTurnIndex = 1;
    state.pendingDrawCount = 4;
    state.pendingDrawMinTier = 4;
    state.players.bot1.hand = [{ id: 'only_num', color: 'red', value: '7' }];

    const action = chooseBotAction(state, 'bot1');
    expect(action).toEqual({ type: 'draw_card', playerId: 'bot1' });
  });
});
