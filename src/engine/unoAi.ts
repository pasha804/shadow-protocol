import type { ActiveSuitColor, UnoAction, UnoCard, UnoMatchState } from '../types/uno';
import { canPlayCard, getDrawTier, isTargetCard } from './unoRules';

const SUITS: ActiveSuitColor[] = ['red', 'blue', 'green', 'yellow'];

export function pickBestColorForHand(hand: UnoCard[]): ActiveSuitColor {
  const counts: Record<ActiveSuitColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const c of hand) {
    if (c.color !== 'wild') counts[c.color] += 1;
  }
  let best: ActiveSuitColor = 'red';
  let max = -1;
  for (const suit of SUITS) {
    if (counts[suit] > max) {
      max = counts[suit];
      best = suit;
    }
  }
  return best;
}

function pickLowCardOpponent(state: UnoMatchState, botId: string): string | undefined {
  const finished = state.finishOrder ?? [];
  let targetId: string | undefined;
  let fewest = Infinity;
  for (const id of state.seatOrder) {
    if (id === botId || finished.includes(id)) continue;
    const p = state.players[id];
    if (p && p.cardCount < fewest) {
      fewest = p.cardCount;
      targetId = id;
    }
  }
  return targetId;
}

function scoreCardPlay(state: UnoMatchState, botId: string, card: UnoCard): number {
  let score = 10;
  const drawTier = getDrawTier(card.value);
  const target = pickLowCardOpponent(state, botId);
  const lowCards = target ? state.players[target].cardCount : 7;

  if (drawTier > 0) score += lowCards <= 2 ? 60 + drawTier * 5 : 20 + drawTier * 2;
  if (card.value === 'swap_hands') score += lowCards < state.players[botId].hand.length ? 75 : -10;
  if (card.value === 'duel' || card.value === 'silence') score += lowCards <= 3 ? 45 : 18;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'wild_reverse') score += 28;
  if (card.color === 'wild' && drawTier === 0 && !isTargetCard(card.value)) score -= 5;
  return score;
}

export function chooseBotAction(state: UnoMatchState, botId: string): UnoAction | null {
  if (state.phase !== 'active') return null;
  const activeId = state.seatOrder[state.currentTurnIndex];
  if (activeId !== botId) return null;
  const bot = state.players[botId];
  if (!bot) return null;

  const playable = bot.hand.filter((c) => canPlayCard(state, c));
  if (playable.length === 0) {
    if (state.lastDrawnPlayableCardId) {
      return { type: 'pass_turn', playerId: botId };
    }
    return { type: 'draw_card', playerId: botId };
  }

  let chosen = playable[0];
  if (state.rules.botDifficulty === 'tactical') {
    chosen = [...playable].sort((a, b) => scoreCardPlay(state, botId, b) - scoreCardPlay(state, botId, a))[0];
  }

  const remaining = bot.hand.filter((c) => c.id !== chosen.id);
  const chosenColor = chosen.color === 'wild' ? pickBestColorForHand(remaining) : undefined;
  const targetPlayerId = isTargetCard(chosen.value) || (state.rules.sevenZeroSwap && chosen.value === '7')
    ? pickLowCardOpponent(state, botId)
    : undefined;

  return {
    type: 'play_card',
    playerId: botId,
    cardId: chosen.id,
    chosenColor,
    targetPlayerId
  };
}
