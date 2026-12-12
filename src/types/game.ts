export type SuitColor =
  | 'gold'
  | 'teal'
  | 'crimson'
  | 'silver'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'violet';

export type GadgetId = 'emp_jammer' | 'smoke_grenade' | 'recon_drone' | 'decoy_chip';

export type Role = 'operative' | 'mole' | 'informant';

export type MatchPhase =
  | 'lobby'
  | 'role_reveal'
  | 'active'
  | 'meeting'
  | 'ejecting'
  | 'ended';

export type SabotageType = 'blackout' | 'comms_jam' | 'reactor';

export type TaskMiniGameType =
  | 'cipher_wave'
  | 'laser_grid'
  | 'keycard_swipe'
  | 'server_decrypt'
  | 'cryo_purge';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomZone {
  id: string;
  name: string;
  bounds: Rect;
  accentColor: string;
}

export interface TaskStation {
  id: string;
  roomId: string;
  title: string;
  type: TaskMiniGameType;
  pos: Vec2;
}

export interface VentNode {
  id: string;
  roomId: string;
  pos: Vec2;
  linkedTo: string[];
}

export interface CctvCamera {
  id: string;
  label: string;
  roomId: string;
  pos: Vec2;
  angleRad: number;
  fovRad: number;
  range: number;
}

export interface FacilityMap {
  width: number;
  height: number;
  spawnPoint: Vec2;
  emergencyConsole: Vec2;
  cctvTerminal: Vec2;
  walls: Rect[];
  rooms: RoomZone[];
  tasks: TaskStation[];
  vents: VentNode[];
  cameras: CctvCamera[];
  waypoints: Array<{ id: string; pos: Vec2; neighbors: string[]; roomId: string }>;
}

export interface PlayerState {
  id: string;
  codename: string;
  color: SuitColor;
  gadget: GadgetId;
  isBot: boolean;
  isHost: boolean;
  role: Role;
  alive: boolean;
  inVent: boolean;
  pos: Vec2;
  vel: Vec2;
  aimAngle: number;
  assignedTaskIds: string[];
  completedTaskIds: string[];
  killCooldownRemaining: number;
  emergencyCallsLeft: number;
  forensicScanLeft: number;
  connected: boolean;
}

export interface DeadBody {
  id: string;
  victimId: string;
  victimCodename: string;
  victimColor: SuitColor;
  pos: Vec2;
  roomId: string;
  reported: boolean;
}

export interface ActiveSabotage {
  type: SabotageType;
  triggeredBy: string;
  timeRemaining: number;
  repairNodes: Array<{ id: string; pos: Vec2; fixed: boolean; label: string }>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: SuitColor;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface MeetingState {
  callerId: string;
  callerName: string;
  reason: 'emergency' | 'body_reported';
  victimColor?: SuitColor;
  victimName?: string;
  timeRemaining: number;
  votes: Record<string, string | 'skip'>;
  messages: ChatMessage[];
  ejectedId: string | 'tie' | 'skip' | null;
}

export interface MatchSettings {
  moleCount: 1 | 2;
  killCooldownSec: number;
  discussionSec: number;
  botFill: boolean;
  targetPlayers: number;
}

export interface MatchState {
  matchId: string;
  roomCode: string | null;
  mode: 'solo' | 'squad';
  phase: MatchPhase;
  phaseTimer: number;
  players: Record<string, PlayerState>;
  bodies: DeadBody[];
  sabotage: ActiveSabotage | null;
  sabotageCooldownRemaining: number;
  meeting: MeetingState | null;
  winner: 'operatives' | 'mole' | null;
  winReason: string | null;
  totalTasksRequired: number;
  totalTasksCompleted: number;
  startedAt: number;
}

export interface PlayerProfile {
  id: string;
  codename: string;
  suitColor: SuitColor;
  gadget: GadgetId;
  matchesPlayed: number;
  wins: number;
  moleWins: number;
  operativeWins: number;
  tasksCompleted: number;
}

export interface RoomDirectoryEntry {
  code: string;
  host_id: string;
  host_codename: string;
  status: 'lobby' | 'playing' | 'finished';
  max_players: number;
  player_count: number;
  settings: MatchSettings;
  created_at: string;
}

export interface SuitPalette {
  id: SuitColor;
  label: string;
  hex: string;
  darkHex: string;
  visorHex: string;
}

export const SUIT_PALETTES: Record<SuitColor, SuitPalette> = {
  gold: { id: 'gold', label: 'GOLD', hex: '#F5A623', darkHex: '#9A6309', visorHex: '#FFE082' },
  teal: { id: 'teal', label: 'TEAL', hex: '#2EC4B6', darkHex: '#156B63', visorHex: '#A7F3EC' },
  crimson: { id: 'crimson', label: 'CRIMSON', hex: '#E63946', darkHex: '#8C1720', visorHex: '#FF9AA2' },
  silver: { id: 'silver', label: 'SILVER', hex: '#9FB3C8', darkHex: '#486581', visorHex: '#E6F0FA' },
  cobalt: { id: 'cobalt', label: 'COBALT', hex: '#3B82F6', darkHex: '#1D4ED8', visorHex: '#BFDBFE' },
  emerald: { id: 'emerald', label: 'EMERALD', hex: '#10B981', darkHex: '#047857', visorHex: '#A7F3D0' },
  amber: { id: 'amber', label: 'ORANGE', hex: '#F97316', darkHex: '#9A3412', visorHex: '#FED7AA' },
  violet: { id: 'violet', label: 'VIOLET', hex: '#8B5CF6', darkHex: '#5B21B6', visorHex: '#DDD6FE' }
};
