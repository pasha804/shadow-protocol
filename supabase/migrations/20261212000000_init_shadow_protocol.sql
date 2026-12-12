-- Shadow Protocol: Covert Deduction — Initial Database Schema & RLS Policies
-- Matches src/network/supabaseClient.ts

CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  codename TEXT NOT NULL,
  suit_color TEXT NOT NULL DEFAULT 'gold',
  gadget TEXT NOT NULL DEFAULT 'emp_jammer',
  matches_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  mole_wins INTEGER NOT NULL DEFAULT 0,
  operative_wins INTEGER NOT NULL DEFAULT 0,
  tasks_completed INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rooms (
  code TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  host_codename TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'lobby',
  max_players INTEGER NOT NULL DEFAULT 6,
  player_count INTEGER NOT NULL DEFAULT 1,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.match_results (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_code TEXT,
  mode TEXT NOT NULL,
  winner_faction TEXT NOT NULL,
  win_reason TEXT NOT NULL,
  duration_sec INTEGER NOT NULL,
  players JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_results ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'profiles_public_rw') THEN
    CREATE POLICY profiles_public_rw ON public.profiles FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rooms' AND policyname = 'rooms_public_rw') THEN
    CREATE POLICY rooms_public_rw ON public.rooms FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'match_results' AND policyname = 'match_results_public_rw') THEN
    CREATE POLICY match_results_public_rw ON public.match_results FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
