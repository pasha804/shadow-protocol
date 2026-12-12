import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  GadgetId,
  MatchSettings,
  PlayerProfile,
  RoomDirectoryEntry,
  SuitColor
} from '../types/game';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        realtime: {
          params: { eventsPerSecond: 15 }
        }
      })
    : null;

const LOCAL_ID_KEY = 'sp_agent_id_v1';
const LOCAL_PROFILE_KEY = 'sp_agent_profile_v1';

export function getOrCreateAgentId(): string {
  if (typeof window === 'undefined') return 'agent_local';
  const existing = localStorage.getItem(LOCAL_ID_KEY);
  if (existing) return existing;
  const created = `ag_${crypto.randomUUID().slice(0, 12)}`;
  localStorage.setItem(LOCAL_ID_KEY, created);
  return created;
}

export function getDefaultProfile(): PlayerProfile {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as PlayerProfile;
      } catch {
        // ignore invalid local cache
      }
    }
  }
  return {
    id: getOrCreateAgentId(),
    codename: `VIPER-${Math.floor(10 + Math.random() * 89)}`,
    suitColor: 'gold',
    gadget: 'emp_jammer',
    matchesPlayed: 0,
    wins: 0,
    moleWins: 0,
    operativeWins: 0,
    tasksCompleted: 0
  };
}

export function cacheLocalProfile(profile: PlayerProfile) {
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
        gadget: profile.gadget,
        matches_played: profile.matchesPlayed,
        wins: profile.wins,
        mole_wins: profile.moleWins,
        operative_wins: profile.operativeWins,
        tasks_completed: profile.tasksCompleted,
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
    gadget: data.gadget as GadgetId,
    matchesPlayed: data.matches_played,
    wins: data.wins,
    moleWins: data.mole_wins,
    operativeWins: data.operative_wins,
    tasksCompleted: data.tasks_completed
  };
  cacheLocalProfile(synced);
  return synced;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createSquadRoom(
  host: PlayerProfile,
  settings: MatchSettings
): Promise<{ ok: boolean; room?: RoomDirectoryEntry; error?: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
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

  if (error || !data) {
    return { ok: false, error: error?.message ?? 'Failed to create room' };
  }
  return { ok: true, room: data as RoomDirectoryEntry };
}

export async function joinSquadRoom(
  code: string
): Promise<{ ok: boolean; room?: RoomDirectoryEntry; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const cleanCode = code.trim().toUpperCase();
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', cleanCode)
    .single();

  if (error || !data) {
    return { ok: false, error: `Room ${cleanCode} not found` };
  }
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
  await supabase
    .from('rooms')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('code', code);
}

export async function recordMatchResult(payload: {
  roomCode: string | null;
  mode: 'solo' | 'squad';
  winnerFaction: 'operatives' | 'mole';
  winReason: string;
  durationSec: number;
  players: Array<{ id: string; codename: string; role: string; color: string; alive: boolean }>;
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
    .order('wins', { ascending: false })
    .limit(12);
  return (data as LeaderboardEntry[]) ?? [];
}
