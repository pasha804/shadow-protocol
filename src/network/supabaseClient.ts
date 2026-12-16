import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  CardBackStyle,
  HouseRules,
  PlayerProfile,
  RoomDirectoryEntry,
  SuitColor
} from '../types/uno';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        realtime: { params: { eventsPerSecond: 20 } }
      })
    : null;

const LOCAL_ID_KEY = 'uno_royale_agent_id_v1';
const LOCAL_PROFILE_KEY = 'uno_royale_profile_v1';
const VALID_BACKS: CardBackStyle[] = ['gold', 'carbon', 'crimson', 'cobalt'];

function toValidCardBack(raw: unknown): CardBackStyle {
  return VALID_BACKS.includes(raw as CardBackStyle) ? (raw as CardBackStyle) : 'gold';
}

export function getOrCreateAgentId(): string {
  if (typeof window === 'undefined') return 'agent_local';
  const existing = localStorage.getItem(LOCAL_ID_KEY);
  if (existing) return existing;
  const created = `uno_${crypto.randomUUID().slice(0, 12)}`;
  localStorage.setItem(LOCAL_ID_KEY, created);
  return created;
}

export function getDefaultProfile(): PlayerProfile {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
        return {
          id: parsed.id ?? getOrCreateAgentId(),
          codename: parsed.codename ?? `ACE-${Math.floor(10 + Math.random() * 89)}`,
          suitColor: (parsed.suitColor as SuitColor) ?? 'gold',
          cardBack: toValidCardBack(parsed.cardBack),
          avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : undefined,
          hintsDisabled: Boolean(parsed.hintsDisabled),
          xp: parsed.xp ?? 0,
          coins: typeof parsed.coins === 'number' ? parsed.coins : 250,
          packsOpened: typeof parsed.packsOpened === 'number' ? parsed.packsOpened : 0,
          collectedRpsIds: Array.isArray(parsed.collectedRpsIds) ? parsed.collectedRpsIds : [],
          matchesPlayed: parsed.matchesPlayed ?? 0,
          wins: parsed.wins ?? 0,
          unoCalls: parsed.unoCalls ?? 0,
          penaltiesDealt: parsed.penaltiesDealt ?? 0
        };
      } catch {
        // Ignore invalid local cache
      }
    }
  }
  return {
    id: getOrCreateAgentId(),
    codename: `ACE-${Math.floor(10 + Math.random() * 89)}`,
    suitColor: 'gold',
    cardBack: 'gold',
    xp: 0,
    coins: 250,
    packsOpened: 0,
    collectedRpsIds: [],
    matchesPlayed: 0,
    wins: 0,
    unoCalls: 0,
    penaltiesDealt: 0
  };
}

export function cacheLocalProfile(profile: PlayerProfile): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  }
}

export async function syncProfileToSupabase(profile: PlayerProfile): Promise<PlayerProfile> {
  cacheLocalProfile(profile);
  if (!supabase) return profile;

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: profile.id,
        codename: profile.codename,
        suit_color: profile.suitColor,
        gadget: profile.cardBack,
        matches_played: profile.matchesPlayed,
        wins: profile.wins,
        mole_wins: profile.penaltiesDealt,
        operative_wins: profile.unoCalls,
        tasks_completed: profile.xp,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (error || !data) return profile;
  const synced: PlayerProfile = {
    id: data.id,
    codename: data.codename,
    suitColor: data.suit_color as SuitColor,
    cardBack: toValidCardBack(data.gadget),
    avatarUrl: profile.avatarUrl,
    hintsDisabled: profile.hintsDisabled,
    xp: data.tasks_completed ?? profile.xp,
    coins: profile.coins,
    packsOpened: profile.packsOpened,
    collectedRpsIds: profile.collectedRpsIds,
    matchesPlayed: data.matches_played ?? 0,
    wins: data.wins ?? 0,
    unoCalls: data.operative_wins ?? 0,
    penaltiesDealt: data.mole_wins ?? 0
  };
  cacheLocalProfile(synced);
  return synced;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export async function createSquadRoom(
  host: PlayerProfile,
  settings: HouseRules
): Promise<{ ok: boolean; room?: RoomDirectoryEntry; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const code = generateRoomCode();
  const { data, error } = await supabase
    .from('rooms')
    .insert({
      code,
      host_id: host.id,
      host_codename: host.codename,
      status: 'lobby',
      max_players: settings.targetPlayers,
      player_count: 1,
      settings
    })
    .select()
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? 'Failed to create room' };
  return { ok: true, room: data as RoomDirectoryEntry };
}

export async function joinSquadRoom(
  code: string
): Promise<{ ok: boolean; room?: RoomDirectoryEntry; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const cleanCode = code.trim().toUpperCase();
  const { data, error } = await supabase.from('rooms').select('*').eq('code', cleanCode).single();
  if (error || !data) return { ok: false, error: `Room ${cleanCode} not found` };
  return { ok: true, room: data as RoomDirectoryEntry };
}

export async function listOpenRooms(): Promise<RoomDirectoryEntry[]> {
  if (!supabase) return [];
  const cutoff = new Date(Date.now() - 1000 * 60 * 90).toISOString();
  const { data } = await supabase
    .from('rooms')
    .select('*')
    .eq('status', 'lobby')
    .gte('updated_at', cutoff)
    .order('updated_at', { ascending: false })
    .limit(12);
  return (data as RoomDirectoryEntry[]) ?? [];
}

export async function updateRoomMeta(
  code: string,
  patch: Partial<Pick<RoomDirectoryEntry, 'status' | 'player_count' | 'host_id' | 'host_codename'>>
) {
  if (!supabase) return;
  await supabase.from('rooms').update({ ...patch, updated_at: new Date().toISOString() }).eq('code', code);
}

export async function recordMatchResult(payload: {
  roomCode: string | null;
  mode: 'solo' | 'squad';
  winnerFaction: 'operatives' | 'mole';
  winReason: string;
  durationSec: number;
  players: Array<{ id: string; codename: string; cardsLeft: number; color: string }>;
}) {
  if (!supabase) return;
  await supabase.from('match_results').insert({
    room_code: payload.roomCode,
    mode: payload.mode,
    winner_faction: payload.winnerFaction,
    win_reason: payload.winReason,
    duration_sec: payload.durationSec,
    players: payload.players
  });
}

export interface LeaderboardEntry {
  id: string;
  codename: string;
  suit_color: SuitColor;
  wins: number;
  matches_played: number;
  tasks_completed: number;
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('profiles')
    .select('id, codename, suit_color, wins, matches_played, tasks_completed')
    .order('tasks_completed', { ascending: false })
    .limit(12);
  return (data as LeaderboardEntry[]) ?? [];
}
