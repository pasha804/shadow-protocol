export type SuitColor =
  | 'gold'
  | 'teal'
  | 'crimson'
  | 'silver'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'violet';

export type ActiveSuitColor = 'red' | 'blue' | 'green' | 'yellow';
export type CardColor = ActiveSuitColor | 'wild';

export type ClassicValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export type ChaosValue =
  | 'wild6'
  | 'wild3'
  | 'swap_hands'
  | 'silence'
  | 'duel'
  | 'wild_reverse';

export type CardValue = ClassicValue | ChaosValue;

export type DeckMode = 'classic' | 'chaos';
export type CardBackStyle = 'gold' | 'carbon' | 'crimson' | 'cobalt';
export type BotDifficulty = 'casual' | 'tactical';

export interface HouseRules {
  deckMode: DeckMode;
  stackingEnabled: boolean;
  drawUntilMatch: boolean;
  sevenZeroSwap: boolean;
  turnTimeSec: 15 | 25;
  botDifficulty: BotDifficulty;
  targetPlayers: 2 | 3 | 4;
  cardBack: CardBackStyle;
}

export interface UnoCard {
  id: string;
  color: CardColor;
  value: CardValue;
}

export interface UnoPlayerState {
  id: string;
  codename: string;
  avatarColor: SuitColor;
  avatarUrl?: string;
  level: number;
  rankTitle: string;
  isBot: boolean;
  isHost: boolean;
  hand: UnoCard[];
  cardCount: number;
  calledUno: boolean;
  silencedRounds: number;
  stats: {
    specialsPlayed: number;
    duelsWon: number;
    unoCalls: number;
    penaltiesDealt: number;
  };
}

export type TableEventKind =
  | 'card_played'
  | 'cards_drawn'
  | 'penalty_barrage'
  | 'swap_hands'
  | 'duel_clash'
  | 'silenced'
  | 'skipped'
  | 'reversed'
  | 'uno_called'
  | 'uno_caught'
  | 'player_finished'
  | 'round_won';

export interface TableEvent {
  seq: number;
  kind: TableEventKind;
  actorId: string;
  targetId?: string;
  count?: number;
  card?: UnoCard;
  chosenColor?: ActiveSuitColor;
  duelDetail?: {
    challengerCardValue: number;
    targetCardValue: number;
    loserId: string;
  };
  message: string;
  timestamp: number;
}

export type MatchPhase = 'active' | 'ended';

export interface UnoMatchState {
  matchId: string;
  roomCode: string | null;
  mode: 'solo' | 'squad';
  phase: MatchPhase;
  rules: HouseRules;
  seatOrder: string[];
  players: Record<string, UnoPlayerState>;
  currentTurnIndex: number;
  direction: 1 | -1;
  activeColor: ActiveSuitColor;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  pendingDrawCount: number;
  pendingDrawMinTier: number;
  lastDrawnPlayableCardId: string | null;
  unoVulnerablePlayerId: string | null;
  turnTimerRemaining: number;
  lastEvent: TableEvent | null;
  eventSeq: number;
  finishOrder: string[];
  winnerId: string | null;
  winReason: string | null;
  startedAt: number;
}

export type UnoAction =
  | {
      type: 'play_card';
      playerId: string;
      cardId: string;
      chosenColor?: ActiveSuitColor;
      targetPlayerId?: string;
    }
  | { type: 'draw_card'; playerId: string }
  | { type: 'pass_turn'; playerId: string }
  | { type: 'call_uno'; playerId: string }
  | { type: 'catch_uno'; catcherId: string }
  | { type: 'timeout_turn'; playerId: string }
  | { type: 'finish_now' };

export interface PlayerProfile {
  id: string;
  codename: string;
  suitColor: SuitColor;
  cardBack: CardBackStyle;
  avatarUrl?: string;
  hintsDisabled?: boolean;
  xp: number;
  coins: number;
  packsOpened: number;
  collectedRpsIds: string[];
  matchesPlayed: number;
  wins: number;
  unoCalls: number;
  penaltiesDealt: number;
}

export interface RoomDirectoryEntry {
  code: string;
  host_id: string;
  host_codename: string;
  status: 'lobby' | 'playing' | 'finished';
  max_players: number;
  player_count: number;
  settings: HouseRules;
  created_at: string;
}

export interface SeatColorPalette {
  id: SuitColor;
  label: string;
  hex: string;
  darkHex: string;
  glowHex: string;
}

export const SUIT_PALETTES: Record<SuitColor, SeatColorPalette> = {
  gold: { id: 'gold', label: 'GOLD', hex: '#F59E0B', darkHex: '#92400E', glowHex: '#FDE68A' },
  teal: { id: 'teal', label: 'TEAL', hex: '#14B8A6', darkHex: '#115E59', glowHex: '#99F6E4' },
  crimson: { id: 'crimson', label: 'CRIMSON', hex: '#E11D48', darkHex: '#881337', glowHex: '#FDA4AF' },
  silver: { id: 'silver', label: 'SILVER', hex: '#94A3B8', darkHex: '#334155', glowHex: '#E2E8F0' },
  cobalt: { id: 'cobalt', label: 'COBALT', hex: '#2563EB', darkHex: '#1E3A8A', glowHex: '#93C5FD' },
  emerald: { id: 'emerald', label: 'EMERALD', hex: '#10B981', darkHex: '#065F46', glowHex: '#6EE7B7' },
  amber: { id: 'amber', label: 'ORANGE', hex: '#F97316', darkHex: '#9A3412', glowHex: '#FED7AA' },
  violet: { id: 'violet', label: 'VIOLET', hex: '#8B5CF6', darkHex: '#4C1D95', glowHex: '#C4B5FD' }
};

export const UNO_SUIT_META: Record<
  ActiveSuitColor,
  { name: string; hex: string; darkHex: string; rimHex: string }
> = {
  red: { name: 'RED', hex: '#E11D48', darkHex: '#881337', rimHex: '#FB7185' },
  blue: { name: 'BLUE', hex: '#2563EB', darkHex: '#1E3A8A', rimHex: '#60A5FA' },
  green: { name: 'GREEN', hex: '#10B981', darkHex: '#065F46', rimHex: '#34D399' },
  yellow: { name: 'YELLOW', hex: '#F59E0B', darkHex: '#92400E', rimHex: '#FBBF24' }
};
