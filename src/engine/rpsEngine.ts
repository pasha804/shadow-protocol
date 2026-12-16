import { RPS_CARDS, RPS_ELEMENT_META, type RpsCard } from '../data/rpsCards';

export interface RpsClashResult {
  round: number;
  p1Card: RpsCard;
  p2Card: RpsCard;
  advantage: 'p1' | 'p2' | 'tie';
  p1EffectivePower: number;
  p2EffectivePower: number;
  winner: 'p1' | 'p2' | 'draw';
  damageDealt: number;
  summary: string;
}

export interface RpsMatchState {
  matchId: string;
  phase: 'active' | 'ended';
  round: number;
  p1Name: string;
  p2Name: string;
  p1Score: number;
  p2Score: number;
  p1Hand: RpsCard[];
  p2Hand: RpsCard[];
  history: RpsClashResult[];
  winner: 'p1' | 'p2' | 'draw' | null;
}

export function buildBalancedDeck(rng: () => number = Math.random): RpsCard[] {
  const pick = (pool: RpsCard[], count: number, exclude: Set<string>): RpsCard[] => {
    const avail = pool.filter((c) => !exclude.has(c.id));
    const copy = [...avail];
    const out: RpsCard[] = [];
    for (let i = 0; i < count && copy.length > 0; i++) {
      const idx = Math.floor(rng() * copy.length);
      const [chosen] = copy.splice(idx, 1);
      exclude.add(chosen.id);
      out.push(chosen);
    }
    return out;
  };

  const used = new Set<string>();
  const topTier = RPS_CARDS.filter((c) => c.rarity === 'mythic' || c.rarity === 'legendary');
  const rares = RPS_CARDS.filter((c) => c.rarity === 'rare');
  const uncommons = RPS_CARDS.filter((c) => c.rarity === 'uncommon');
  const commons = RPS_CARDS.filter((c) => c.rarity === 'common');

  return [
    ...pick(topTier, 1, used),
    ...pick(rares, 1, used),
    ...pick(uncommons, 2, used),
    ...pick(commons, 1, used)
  ];
}

export function resolveRpsClash(p1Card: RpsCard, p2Card: RpsCard, round = 1): RpsClashResult {
  const p1BeatsP2 = RPS_ELEMENT_META[p1Card.element].beats === p2Card.element;
  const p2BeatsP1 = RPS_ELEMENT_META[p2Card.element].beats === p1Card.element;
  const advantage: 'p1' | 'p2' | 'tie' = p1BeatsP2 ? 'p1' : p2BeatsP1 ? 'p2' : 'tie';

  const p1Mult = advantage === 'p1' ? 1.45 : 1;
  const p2Mult = advantage === 'p2' ? 1.45 : 1;

  const p1EffectivePower = Math.round((p1Card.power + p1Card.attackDmg) * p1Mult);
  const p2EffectivePower = Math.round((p2Card.power + p2Card.attackDmg) * p2Mult);

  let winner: 'p1' | 'p2' | 'draw' = 'draw';
  if (p1EffectivePower > p2EffectivePower) winner = 'p1';
  else if (p2EffectivePower > p1EffectivePower) winner = 'p2';
  else if (p1Card.hp > p2Card.hp) winner = 'p1';
  else if (p2Card.hp > p1Card.hp) winner = 'p2';

  const damageDealt =
    winner === 'p1'
      ? Math.round(p1Card.attackDmg * (advantage === 'p1' ? 1.5 : 1))
      : winner === 'p2'
      ? Math.round(p2Card.attackDmg * (advantage === 'p2' ? 1.5 : 1))
      : 0;

  const advLabel =
    advantage === 'p1'
      ? `${RPS_ELEMENT_META[p1Card.element].label} CRUSHES ${RPS_ELEMENT_META[p2Card.element].label} (1.45×)!`
      : advantage === 'p2'
      ? `${RPS_ELEMENT_META[p2Card.element].label} CRUSHES ${RPS_ELEMENT_META[p1Card.element].label} (1.45×)!`
      : 'SAME ELEMENT — PURE POWER CLASH!';

  const summary =
    winner === 'p1'
      ? `${p1Card.name} unleashed ${p1Card.attackName} (${damageDealt} DMG) — ${advLabel}`
      : winner === 'p2'
      ? `${p2Card.name} struck with ${p2Card.attackName} (${damageDealt} DMG) — ${advLabel}`
      : `Deadlock! Both shinobi matched power — ${advLabel}`;

  return {
    round,
    p1Card,
    p2Card,
    advantage,
    p1EffectivePower,
    p2EffectivePower,
    winner,
    damageDealt,
    summary
  };
}

export function createRpsMatch(
  matchId: string,
  p1Name: string,
  p2Name: string,
  p1Deck: RpsCard[],
  p2Deck: RpsCard[]
): RpsMatchState {
  return {
    matchId,
    phase: 'active',
    round: 1,
    p1Name,
    p2Name,
    p1Score: 0,
    p2Score: 0,
    p1Hand: [...p1Deck],
    p2Hand: [...p2Deck],
    history: [],
    winner: null
  };
}

export function chooseSmartRpsBotCard(
  botHand: RpsCard[],
  playerRemainingHand: RpsCard[],
  rng: () => number = Math.random
): RpsCard {
  if (botHand.length === 1) return botHand[0];
  // Score each bot card against the player's remaining hand with a touch of unpredictability
  const scored = botHand.map((card) => {
    let score = 0;
    for (const enemy of playerRemainingHand) {
      const clash = resolveRpsClash(card, enemy);
      if (clash.winner === 'p1') score += 3;
      else if (clash.winner === 'draw') score += 1;
    }
    return { card, score: score + rng() * 3.5 };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].card;
}

export function submitRpsRoundCard(
  state: RpsMatchState,
  p1CardId: string,
  p2CardId: string
): RpsMatchState {
  if (state.phase !== 'active') return state;
  const p1Idx = state.p1Hand.findIndex((c) => c.id === p1CardId);
  const p2Idx = state.p2Hand.findIndex((c) => c.id === p2CardId);
  if (p1Idx < 0 || p2Idx < 0) return state;

  const p1Card = state.p1Hand[p1Idx];
  const p2Card = state.p2Hand[p2Idx];
  const clash = resolveRpsClash(p1Card, p2Card, state.round);

  const nextP1Hand = state.p1Hand.filter((_, i) => i !== p1Idx);
  const nextP2Hand = state.p2Hand.filter((_, i) => i !== p2Idx);
  const nextP1Score = state.p1Score + (clash.winner === 'p1' ? 1 : 0);
  const nextP2Score = state.p2Score + (clash.winner === 'p2' ? 1 : 0);
  const nextHistory = [...state.history, clash];

  const isOver = nextP1Score >= 3 || nextP2Score >= 3 || nextP1Hand.length === 0 || nextP2Hand.length === 0;
  let winner: 'p1' | 'p2' | 'draw' | null = null;
  if (isOver) {
    if (nextP1Score > nextP2Score) winner = 'p1';
    else if (nextP2Score > nextP1Score) winner = 'p2';
    else winner = 'draw';
  }

  return {
    ...state,
    phase: isOver ? 'ended' : 'active',
    round: isOver ? state.round : state.round + 1,
    p1Score: nextP1Score,
    p2Score: nextP2Score,
    p1Hand: nextP1Hand,
    p2Hand: nextP2Hand,
    history: nextHistory,
    winner
  };
}

export const SHINOBI_PACK_COST = 100;

function pickWeightedRarity(rng: () => number, foilSlot: boolean): RpsCard['rarity'] {
  const roll = rng();
  if (foilSlot) {
    if (roll < 0.12) return 'mythic';
    if (roll < 0.38) return 'legendary';
    return 'rare';
  }
  if (roll < 0.015) return 'mythic';
  if (roll < 0.06) return 'legendary';
  if (roll < 0.2) return 'rare';
  if (roll < 0.54) return 'uncommon';
  return 'common';
}

export function openShinobiPack(rng: () => number = Math.random): RpsCard[] {
  const picked: RpsCard[] = [];
  const used = new Set<string>();

  for (let slot = 0; slot < 3; slot++) {
    const targetRarity = pickWeightedRarity(rng, slot === 2);
    let pool = RPS_CARDS.filter((c) => c.rarity === targetRarity && !used.has(c.id));
    if (pool.length === 0) {
      pool = RPS_CARDS.filter((c) => !used.has(c.id));
    }
    const idx = Math.floor(rng() * pool.length);
    const card = pool[Math.min(idx, pool.length - 1)];
    if (card) {
      used.add(card.id);
      picked.push(card);
    }
  }

  return picked;
}

export function calculateMatchCoins(
  mode: 'uno' | 'rps',
  won: boolean,
  rankIndex = won ? 0 : 1
): number {
  if (mode === 'rps') {
    return won ? 85 : 35;
  }
  if (won || rankIndex === 0) return 100;
  if (rankIndex === 1) return 65;
  if (rankIndex === 2) return 45;
  return 30;
}
