import type {
  ActiveSuitColor,
  CardValue,
  DeckMode,
  HouseRules,
  SuitColor,
  TableEvent,
  UnoAction,
  UnoCard,
  UnoMatchState,
  UnoPlayerState
} from '../types/uno';

export const DEFAULT_HOUSE_RULES: HouseRules = {
  deckMode: 'chaos',
  stackingEnabled: true,
  drawUntilMatch: false,
  sevenZeroSwap: false,
  turnTimeSec: 25,
  botDifficulty: 'tactical',
  targetPlayers: 4,
  cardBack: 'gold'
};

/** Beginner playable-card hints are active ONLY at Levels 1-2 (unless manually turned off). */
export function shouldShowPlayableHints(level: number, hintsDisabled = false): boolean {
  if (level > 2) return false;
  return !hintsDisabled;
}

/** Cleanly normalize agent codename for Profile saves without accidental erasure. */
export function sanitizeCodename(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 14);
  return cleaned.length >= 2 ? cleaned : fallback;
}

const SUITS: ActiveSuitColor[] = ['red', 'blue', 'green', 'yellow'];
const NUMBERS_1_TO_9: CardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const SUIT_ACTIONS: CardValue[] = ['skip', 'reverse', 'draw2'];

/** Build an official 108-card UNO deck or 120-card Royale Chaos deck. */
export function buildDeck(mode: DeckMode): UnoCard[] {
  const cards: UnoCard[] = [];
  let seq = 0;
  const push = (color: UnoCard['color'], value: CardValue, copies = 1) => {
    for (let i = 0; i < copies; i++) {
      seq += 1;
      cards.push({ id: `c_${seq}_${color}_${value}`, color, value });
    }
  };

  for (const suit of SUITS) {
    push(suit, '0', 1);
    for (const num of NUMBERS_1_TO_9) push(suit, num, 2);
    for (const act of SUIT_ACTIONS) push(suit, act, 2);
  }
  push('wild', 'wild', 4);
  push('wild', 'wild4', 4);

  if (mode === 'chaos') {
    push('wild', 'wild6', 2);
    push('wild', 'wild3', 2);
    push('wild', 'swap_hands', 2);
    push('wild', 'silence', 2);
    push('wild', 'duel', 2);
    push('wild', 'wild_reverse', 2);
  }
  return cards;
}

export function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getDrawTier(value: CardValue): number {
  if (value === 'draw2') return 2;
  if (value === 'wild3') return 3;
  if (value === 'wild4') return 4;
  if (value === 'wild6') return 6;
  return 0;
}

export function isTargetCard(value: CardValue): boolean {
  return value === 'swap_hands' || value === 'silence' || value === 'duel';
}

export function getCardNumericRank(value: CardValue): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 9 ? parsed : 0;
}

function drawFromPiles(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number,
  rng: () => number
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[] } {
  let pool = [...drawPile];
  let discard = [...discardPile];
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (pool.length === 0) {
      if (discard.length > 1) {
        const top = discard[discard.length - 1];
        const recycled = discard.slice(0, -1);
        discard = [top];
        pool = shuffleCards(recycled, rng);
      } else {
        pool = shuffleCards(buildDeck('classic'), rng).map((c, idx) => ({
          ...c,
          id: `${c.id}_r_${Date.now()}_${idx}`
        }));
      }
    }
    const next = pool.pop();
    if (next) drawn.push(next);
  }
  return { drawn, drawPile: pool, discardPile: discard };
}

function stepSeatIndex(
  current: number,
  direction: 1 | -1,
  steps: number,
  seatCount: number
): number {
  const raw = (current + direction * steps) % seatCount;
  const idx = raw < 0 ? raw + seatCount : raw;
  return idx === 0 ? 0 : idx;
}

function syncPlayer(p: UnoPlayerState, hand: UnoCard[]): UnoPlayerState {
  return {
    ...p,
    hand,
    cardCount: hand.length,
    calledUno: hand.length === 1 ? p.calledUno : false
  };
}

function nextEvent(
  state: UnoMatchState,
  partial: Omit<TableEvent, 'seq' | 'timestamp'>
): { eventSeq: number; lastEvent: TableEvent } {
  const seq = state.eventSeq + 1;
  return {
    eventSeq: seq,
    lastEvent: { ...partial, seq, timestamp: Date.now() }
  };
}

export interface LobbySeatSeed {
  id: string;
  codename: string;
  avatarColor: SuitColor;
  avatarUrl?: string;
  level: number;
  rankTitle: string;
  isBot: boolean;
  isHost: boolean;
}

export function createUnoMatch(
  matchId: string,
  roomCode: string | null,
  mode: 'solo' | 'squad',
  seats: LobbySeatSeed[],
  rules: HouseRules,
  rng: () => number = Math.random
): UnoMatchState {
  let deck = shuffleCards(buildDeck(rules.deckMode), rng);
  const seatOrder = seats.map((s) => s.id);
  const players: Record<string, UnoPlayerState> = {};

  for (const s of seats) {
    const hand = deck.splice(0, 7);
    players[s.id] = {
      id: s.id,
      codename: s.codename,
      avatarColor: s.avatarColor,
      avatarUrl: s.avatarUrl,
      level: s.level,
      rankTitle: s.rankTitle,
      isBot: s.isBot,
      isHost: s.isHost,
      hand,
      cardCount: hand.length,
      calledUno: false,
      silencedRounds: 0,
      stats: { specialsPlayed: 0, duelsWon: 0, unoCalls: 0, penaltiesDealt: 0 }
    };
  }

  // Pick a non-wild numeric starter card cleanly
  let startIdx = deck.findIndex(
    (c) => c.color !== 'wild' && getDrawTier(c.value) === 0 && c.value !== 'skip' && c.value !== 'reverse'
  );
  if (startIdx < 0) startIdx = deck.findIndex((c) => c.color !== 'wild');
  if (startIdx < 0) startIdx = 0;
  const [starter] = deck.splice(startIdx, 1);

  return {
    matchId,
    roomCode,
    mode,
    phase: 'active',
    rules,
    seatOrder,
    players,
    currentTurnIndex: 0,
    direction: 1,
    activeColor: starter.color === 'wild' ? 'red' : starter.color,
    drawPile: deck,
    discardPile: [starter],
    pendingDrawCount: 0,
    pendingDrawMinTier: 0,
    lastDrawnPlayableCardId: null,
    unoVulnerablePlayerId: null,
    turnTimerRemaining: rules.turnTimeSec,
    lastEvent: {
      seq: 1,
      kind: 'card_played',
      actorId: seatOrder[0],
      card: starter,
      chosenColor: starter.color === 'wild' ? 'red' : starter.color,
      message: 'Deck dealt — Match live!',
      timestamp: Date.now()
    },
    eventSeq: 1,
    finishOrder: [],
    winnerId: null,
    winReason: null,
    startedAt: Date.now()
  };
}

export function canPlayCard(state: UnoMatchState, card: UnoCard): boolean {
  if (state.phase !== 'active') return false;
  if (state.lastDrawnPlayableCardId && card.id !== state.lastDrawnPlayableCardId) {
    return false;
  }
  if (state.pendingDrawCount > 0) {
    if (!state.rules.stackingEnabled) return false;
    const tier = getDrawTier(card.value);
    return tier > 0 && tier >= state.pendingDrawMinTier;
  }
  if (card.color === 'wild') return true;
  if (card.color === state.activeColor) return true;
  const top = state.discardPile[state.discardPile.length - 1];
  return Boolean(top && card.value === top.value);
}

function stepActiveSeatIndex(
  seatOrder: string[],
  finishOrder: string[],
  fromIdx: number,
  direction: 1 | -1,
  steps = 1
): number {
  const n = seatOrder.length;
  if (n === 0) return 0;
  let curr = fromIdx;
  let remainingSteps = steps;
  let safety = 0;
  while (remainingSteps > 0 && safety < n * 4) {
    curr = stepSeatIndex(curr, direction, 1, n);
    safety += 1;
    if (!finishOrder.includes(seatOrder[curr])) {
      remainingSteps -= 1;
    }
  }
  return curr;
}

function findOtherPlayer(state: UnoMatchState, actorId: string, preferred?: string): string | undefined {
  const finished = state.finishOrder ?? [];
  if (preferred && preferred !== actorId && !finished.includes(preferred) && state.players[preferred]) {
    return preferred;
  }
  const idx = state.seatOrder.indexOf(actorId);
  const nextIdx = stepActiveSeatIndex(state.seatOrder, finished, idx >= 0 ? idx : 0, state.direction, 1);
  const nextId = state.seatOrder[nextIdx];
  if (nextId && nextId !== actorId && !finished.includes(nextId)) return nextId;
  return state.seatOrder.find((id) => id !== actorId && !finished.includes(id));
}

function rotateAllHands(
  players: Record<string, UnoPlayerState>,
  seatOrder: string[],
  finishOrder: string[],
  direction: 1 | -1
): Record<string, UnoPlayerState> {
  const activeSeats = seatOrder.filter((id) => !finishOrder.includes(id));
  const next = { ...players };
  const n = activeSeats.length;
  if (n < 2) return next;
  for (let i = 0; i < n; i++) {
    const fromIdx = stepSeatIndex(i, direction === 1 ? -1 : 1, 1, n);
    const receiverId = activeSeats[i];
    const sourceId = activeSeats[fromIdx];
    next[receiverId] = syncPlayer(next[receiverId], [...players[sourceId].hand]);
  }
  return next;
}

export function applyUnoAction(
  state: UnoMatchState,
  action: UnoAction,
  rng: () => number = Math.random
): UnoMatchState {
  if (state.phase !== 'active') return state;
  const finishOrder = state.finishOrder ?? [];
  const activeId = state.seatOrder[state.currentTurnIndex];

  if (action.type === 'finish_now') {
    const remaining = state.seatOrder
      .filter((id) => !finishOrder.includes(id))
      .sort((a, b) => state.players[a].cardCount - state.players[b].cardCount);
    const finalOrder = [...finishOrder, ...remaining];
    const championId = finalOrder[0] ?? state.seatOrder[0];
    const ev = nextEvent(state, {
      kind: 'round_won',
      actorId: championId,
      message: `${state.players[championId]?.codename ?? 'AGENT'} claimed 1st Place!`
    });
    return {
      ...state,
      phase: 'ended',
      finishOrder: finalOrder,
      winnerId: championId,
      winReason: `${state.players[championId]?.codename ?? 'AGENT'} finished #1 — full podium locked!`,
      ...ev
    };
  }

  if (action.type === 'call_uno') {
    const p = state.players[action.playerId];
    if (!p || p.hand.length > 2) return state;
    const ev = nextEvent(state, {
      kind: 'uno_called',
      actorId: p.id,
      message: `${p.codename} shouted UNO!`
    });
    return {
      ...state,
      players: {
        ...state.players,
        [p.id]: { ...p, calledUno: true, stats: { ...p.stats, unoCalls: p.stats.unoCalls + 1 } }
      },
      unoVulnerablePlayerId: state.unoVulnerablePlayerId === p.id ? null : state.unoVulnerablePlayerId,
      ...ev
    };
  }

  if (action.type === 'catch_uno') {
    const targetId = state.unoVulnerablePlayerId;
    if (!targetId || targetId === action.catcherId) return state;
    const target = state.players[targetId];
    const catcher = state.players[action.catcherId];
    if (!target || !catcher || target.hand.length !== 1) return state;

    const { drawn, drawPile, discardPile } = drawFromPiles(state.drawPile, state.discardPile, 2, rng);
    const ev = nextEvent(state, {
      kind: 'uno_caught',
      actorId: catcher.id,
      targetId: target.id,
      count: 2,
      message: `${catcher.codename} caught ${target.codename} without UNO (+2)!`
    });
    return {
      ...state,
      drawPile,
      discardPile,
      players: {
        ...state.players,
        [target.id]: syncPlayer(target, [...target.hand, ...drawn])
      },
      unoVulnerablePlayerId: null,
      ...ev
    };
  }

  if (action.type === 'timeout_turn') {
    if (action.playerId !== activeId) return state;
    return applyUnoAction(
      state,
      state.lastDrawnPlayableCardId
        ? { type: 'pass_turn', playerId: activeId }
        : { type: 'draw_card', playerId: activeId },
      rng
    );
  }

  if (action.type === 'pass_turn') {
    if (action.playerId !== activeId || !state.lastDrawnPlayableCardId) return state;
    const nextIdx = stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, state.direction, 1);
    return {
      ...state,
      lastDrawnPlayableCardId: null,
      currentTurnIndex: nextIdx,
      turnTimerRemaining: state.rules.turnTimeSec
    };
  }

  if (action.type === 'draw_card') {
    if (action.playerId !== activeId) return state;
    const actor = state.players[action.playerId];
    if (!actor) return state;

    if (state.pendingDrawCount > 0) {
      const count = state.pendingDrawCount;
      const { drawn, drawPile, discardPile } = drawFromPiles(state.drawPile, state.discardPile, count, rng);
      const nextPlayers = {
        ...state.players,
        [actor.id]: syncPlayer(actor, [...actor.hand, ...drawn])
      };
      const nextIdx = stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, state.direction, 1);
      const ev = nextEvent(state, {
        kind: 'penalty_barrage',
        actorId: actor.id,
        targetId: actor.id,
        count,
        message: `${actor.codename} absorbed +${count} penalty cards!`
      });
      return {
        ...state,
        drawPile,
        discardPile,
        players: nextPlayers,
        pendingDrawCount: 0,
        pendingDrawMinTier: 0,
        lastDrawnPlayableCardId: null,
        unoVulnerablePlayerId: state.unoVulnerablePlayerId === actor.id ? null : state.unoVulnerablePlayerId,
        currentTurnIndex: nextIdx,
        turnTimerRemaining: state.rules.turnTimeSec,
        ...ev
      };
    }

    if (state.lastDrawnPlayableCardId) return state;

    const maxDraw = state.rules.drawUntilMatch ? 12 : 1;
    let pool = state.drawPile;
    let discard = state.discardPile;
    const newlyDrawn: UnoCard[] = [];

    for (let i = 0; i < maxDraw; i++) {
      const res = drawFromPiles(pool, discard, 1, rng);
      pool = res.drawPile;
      discard = res.discardPile;
      if (res.drawn[0]) {
        newlyDrawn.push(res.drawn[0]);
        if (canPlayCard(state, res.drawn[0])) break;
      }
    }

    const updatedActor = syncPlayer(actor, [...actor.hand, ...newlyDrawn]);
    const lastCard = newlyDrawn[newlyDrawn.length - 1];
    const canImmediatelyPlay = Boolean(lastCard && canPlayCard(state, lastCard));
    const nextIdx = canImmediatelyPlay
      ? state.currentTurnIndex
      : stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, state.direction, 1);

    const ev = nextEvent(state, {
      kind: 'cards_drawn',
      actorId: actor.id,
      count: newlyDrawn.length,
      message: `${actor.codename} drew ${newlyDrawn.length} card${newlyDrawn.length > 1 ? 's' : ''}.`
    });

    return {
      ...state,
      drawPile: pool,
      discardPile: discard,
      players: { ...state.players, [actor.id]: updatedActor },
      lastDrawnPlayableCardId: canImmediatelyPlay && lastCard ? lastCard.id : null,
      unoVulnerablePlayerId: state.unoVulnerablePlayerId === actor.id ? null : state.unoVulnerablePlayerId,
      currentTurnIndex: nextIdx,
      turnTimerRemaining: canImmediatelyPlay ? state.turnTimerRemaining : state.rules.turnTimeSec,
      ...ev
    };
  }

  // action.type === 'play_card'
  if (action.playerId !== activeId) return state;
  const actor = state.players[action.playerId];
  if (!actor) return state;
  const cardIdx = actor.hand.findIndex((c) => c.id === action.cardId);
  if (cardIdx < 0) return state;
  const card = actor.hand[cardIdx];
  if (!canPlayCard(state, card)) return state;

  const remainingHand = actor.hand.filter((_, i) => i !== cardIdx);
  const nextDiscard = [...state.discardPile, card];
  const nextColor: ActiveSuitColor =
    card.color === 'wild' ? (action.chosenColor ?? state.activeColor) : card.color;

  let nextPlayers: Record<string, UnoPlayerState> = {
    ...state.players,
    [actor.id]: {
      ...syncPlayer(actor, remainingHand),
      stats: {
        ...actor.stats,
        specialsPlayed:
          actor.stats.specialsPlayed + (card.color === 'wild' || getDrawTier(card.value) > 0 ? 1 : 0)
      }
    }
  };

  if (actor.silencedRounds > 0) {
    nextPlayers[actor.id] = {
      ...nextPlayers[actor.id],
      silencedRounds: Math.max(0, nextPlayers[actor.id].silencedRounds - 1)
    };
  }

  // Player emptied their hand -> record podium rank! Only end match when <= 1 active player remains!
  if (remainingHand.length === 0) {
    const nextFinishOrder = finishOrder.includes(actor.id) ? finishOrder : [...finishOrder, actor.id];
    const remainingActive = state.seatOrder.filter((id) => !nextFinishOrder.includes(id));

    if (remainingActive.length <= 1) {
      const finalOrder = [...nextFinishOrder, ...remainingActive];
      const championId = finalOrder[0];
      const champName = nextPlayers[championId]?.codename ?? actor.codename;
      const ev = nextEvent(state, {
        kind: 'round_won',
        actorId: championId,
        card,
        chosenColor: nextColor,
        message: `${champName} won 1st Place! Final podium complete.`
      });
      return {
        ...state,
        phase: 'ended',
        discardPile: nextDiscard,
        activeColor: nextColor,
        players: nextPlayers,
        finishOrder: finalOrder,
        lastDrawnPlayableCardId: null,
        pendingDrawCount: 0,
        pendingDrawMinTier: 0,
        unoVulnerablePlayerId: null,
        winnerId: championId,
        winReason: `${champName} claimed 1st Place — all podium ranks decided!`,
        ...ev
      };
    }

    // Match continues with remaining players!
    const nextDir =
      card.value === 'reverse' || card.value === 'wild_reverse'
        ? ((state.direction * -1) as 1 | -1)
        : state.direction;
    const drawTierOnOut = getDrawTier(card.value);
    const nextPendingCount =
      drawTierOnOut > 0 && state.rules.stackingEnabled ? state.pendingDrawCount + drawTierOnOut : 0;
    const nextPendingTier =
      drawTierOnOut > 0 && state.rules.stackingEnabled ? Math.max(state.pendingDrawMinTier, drawTierOnOut) : 0;
    const rankNum = nextFinishOrder.length;
    const nextIdx = stepActiveSeatIndex(state.seatOrder, nextFinishOrder, state.currentTurnIndex, nextDir, 1);
    const ev = nextEvent(state, {
      kind: 'player_finished',
      actorId: actor.id,
      count: rankNum,
      card,
      chosenColor: nextColor,
      message: `🏆 #${rankNum} ${actor.codename} FINISHED! ${remainingActive.length} players battle on!`
    });

    return {
      ...state,
      direction: nextDir,
      discardPile: nextDiscard,
      activeColor: nextColor,
      players: nextPlayers,
      finishOrder: nextFinishOrder,
      winnerId: nextFinishOrder[0],
      lastDrawnPlayableCardId: null,
      pendingDrawCount: nextPendingCount,
      pendingDrawMinTier: nextPendingTier,
      unoVulnerablePlayerId: state.unoVulnerablePlayerId === actor.id ? null : state.unoVulnerablePlayerId,
      currentTurnIndex: nextIdx,
      turnTimerRemaining: state.rules.turnTimeSec,
      ...ev
    };
  }

  const nextUnoVulnerable =
    remainingHand.length === 1 && !nextPlayers[actor.id].calledUno ? actor.id : null;

  let nextDirection = state.direction;
  let steps = 1;
  let drawPile = state.drawPile;
  let discardPile = nextDiscard;
  let pendingDrawCount = state.pendingDrawCount;
  let pendingDrawMinTier = state.pendingDrawMinTier;
  const activeCount = state.seatOrder.filter((id) => !finishOrder.includes(id)).length;
  let evPayload: Omit<TableEvent, 'seq' | 'timestamp'> = {
    kind: 'card_played',
    actorId: actor.id,
    card,
    chosenColor: nextColor,
    message: `${actor.codename} played ${card.color === 'wild' ? '' : card.color.toUpperCase() + ' '}${card.value.toUpperCase()}`
  };

  const drawTier = getDrawTier(card.value);

  if (card.value === 'reverse' || card.value === 'wild_reverse') {
    nextDirection = (state.direction * -1) as 1 | -1;
    if (activeCount === 2) steps = 2;
    evPayload = {
      kind: 'reversed',
      actorId: actor.id,
      card,
      chosenColor: nextColor,
      message: `${actor.codename} reversed the arena direction!`
    };
  } else if (card.value === 'skip') {
    const victimIdx = stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, nextDirection, 1);
    const victimId = state.seatOrder[victimIdx];
    steps = 2;
    evPayload = {
      kind: 'skipped',
      actorId: actor.id,
      targetId: victimId,
      card,
      chosenColor: nextColor,
      message: `${state.players[victimId].codename} was SKIPPED!`
    };
  } else if (drawTier > 0) {
    if (state.rules.stackingEnabled) {
      pendingDrawCount += drawTier;
      pendingDrawMinTier = Math.max(pendingDrawMinTier, drawTier);
      nextPlayers[actor.id].stats.penaltiesDealt += drawTier;
      const targetIdx = stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, nextDirection, 1);
      evPayload = {
        kind: 'card_played',
        actorId: actor.id,
        targetId: state.seatOrder[targetIdx],
        count: pendingDrawCount,
        card,
        chosenColor: nextColor,
        message: `${actor.codename} dropped +${drawTier} (Stack: +${pendingDrawCount})!`
      };
    } else {
      const victimIdx = stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, nextDirection, 1);
      const victimId = state.seatOrder[victimIdx];
      const drawnRes = drawFromPiles(drawPile, discardPile, drawTier, rng);
      drawPile = drawnRes.drawPile;
      discardPile = drawnRes.discardPile;
      const victim = nextPlayers[victimId];
      nextPlayers[victimId] = syncPlayer(victim, [...victim.hand, ...drawnRes.drawn]);
      nextPlayers[actor.id].stats.penaltiesDealt += drawTier;
      steps = 2;
      evPayload = {
        kind: 'penalty_barrage',
        actorId: actor.id,
        targetId: victimId,
        count: drawTier,
        card,
        chosenColor: nextColor,
        message: `${victim.codename} hit with +${drawTier} cards!`
      };
    }
  } else if (card.value === 'swap_hands' || (state.rules.sevenZeroSwap && card.value === '7')) {
    const targetId = findOtherPlayer(state, actor.id, action.targetPlayerId);
    if (targetId) {
      const target = nextPlayers[targetId];
      const actorHand = [...nextPlayers[actor.id].hand];
      const targetHand = [...target.hand];
      nextPlayers[actor.id] = syncPlayer(nextPlayers[actor.id], targetHand);
      nextPlayers[targetId] = syncPlayer(target, actorHand);
      evPayload = {
        kind: 'swap_hands',
        actorId: actor.id,
        targetId,
        card,
        chosenColor: nextColor,
        message: `${actor.codename} swapped hands with ${target.codename}!`
      };
    }
  } else if (state.rules.sevenZeroSwap && card.value === '0') {
    nextPlayers = rotateAllHands(nextPlayers, state.seatOrder, finishOrder, nextDirection);
    evPayload = {
      kind: 'swap_hands',
      actorId: actor.id,
      card,
      chosenColor: nextColor,
      message: `${actor.codename} rotated every hand around the table!`
    };
  } else if (card.value === 'silence') {
    const targetId = findOtherPlayer(state, actor.id, action.targetPlayerId);
    if (targetId) {
      nextPlayers[targetId] = {
        ...nextPlayers[targetId],
        silencedRounds: nextPlayers[targetId].silencedRounds + 1
      };
      evPayload = {
        kind: 'silenced',
        actorId: actor.id,
        targetId,
        card,
        chosenColor: nextColor,
        message: `${nextPlayers[targetId].codename} was SILENCED!`
      };
    }
  } else if (card.value === 'duel') {
    const targetId = findOtherPlayer(state, actor.id, action.targetPlayerId);
    if (targetId) {
      const target = nextPlayers[targetId];
      const actorBest = Math.max(0, ...nextPlayers[actor.id].hand.map((c) => getCardNumericRank(c.value)));
      const targetBest = Math.max(0, ...target.hand.map((c) => getCardNumericRank(c.value)));
      const loserId = targetBest > actorBest ? actor.id : targetId;
      const drawnRes = drawFromPiles(drawPile, discardPile, 2, rng);
      drawPile = drawnRes.drawPile;
      discardPile = drawnRes.discardPile;
      nextPlayers[loserId] = syncPlayer(nextPlayers[loserId], [
        ...nextPlayers[loserId].hand,
        ...drawnRes.drawn
      ]);
      if (loserId !== actor.id) {
        nextPlayers[actor.id].stats.duelsWon += 1;
        nextPlayers[actor.id].stats.penaltiesDealt += 2;
      }
      evPayload = {
        kind: 'duel_clash',
        actorId: actor.id,
        targetId,
        count: 2,
        card,
        chosenColor: nextColor,
        duelDetail: { challengerCardValue: actorBest, targetCardValue: targetBest, loserId },
        message: `${actor.codename} (${actorBest}) dueled ${target.codename} (${targetBest}) — ${nextPlayers[loserId].codename} draws +2!`
      };
    }
  }

  const nextIdx = stepActiveSeatIndex(state.seatOrder, finishOrder, state.currentTurnIndex, nextDirection, steps);
  const ev = nextEvent(state, evPayload);

  return {
    ...state,
    direction: nextDirection,
    activeColor: nextColor,
    drawPile,
    discardPile,
    players: nextPlayers,
    pendingDrawCount,
    pendingDrawMinTier,
    lastDrawnPlayableCardId: null,
    unoVulnerablePlayerId: nextUnoVulnerable,
    currentTurnIndex: nextIdx,
    turnTimerRemaining: state.rules.turnTimeSec,
    ...ev
  };
}

/** Mask opponent hands so networked clients only inspect their own cards. */
export function redactStateForPlayer(state: UnoMatchState, viewerId: string): UnoMatchState {
  const players: Record<string, UnoPlayerState> = {};
  for (const [id, p] of Object.entries(state.players)) {
    if (id === viewerId || state.phase === 'ended') {
      players[id] = p;
    } else {
      players[id] = {
        ...p,
        hand: p.hand.map((_, idx) => ({ id: `hidden_${id}_${idx}`, color: 'wild', value: '0' })),
        cardCount: p.hand.length
      };
    }
  }
  return { ...state, drawPile: [], players };
}
