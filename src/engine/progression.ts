export interface LevelProgressInfo {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
  rankTitle: string;
}

const RANK_TIERS: Array<{ minLevel: number; title: string }> = [
  { minLevel: 20, title: 'SHADOW ROYALE' },
  { minLevel: 13, title: 'SYNDICATE VIP' },
  { minLevel: 8, title: 'TACTICAL ACE' },
  { minLevel: 4, title: 'CARD SHARK' },
  { minLevel: 1, title: 'STREET AGENT' }
];

export function xpRequiredForLevel(level: number): number {
  return Math.max(150, 150 + (level - 1) * 75);
}

export function getRankTitle(level: number): string {
  for (const tier of RANK_TIERS) {
    if (level >= tier.minLevel) return tier.title;
  }
  return 'STREET AGENT';
}

export function getLevelProgress(totalXp: number): LevelProgressInfo {
  let xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let need = xpRequiredForLevel(level);
  while (xp >= need && level < 99) {
    xp -= need;
    level += 1;
    need = xpRequiredForLevel(level);
  }
  const progressPct = Math.min(100, Math.round((xp / need) * 100));
  return {
    level,
    currentXp: xp,
    nextLevelXp: need,
    progressPct,
    rankTitle: getRankTitle(level)
  };
}

export function computeMatchXp(input: {
  won: boolean;
  specialsPlayed: number;
  unoCalls: number;
  penaltiesDealt: number;
}): number {
  const base = 35;
  const winBonus = input.won ? 90 : 0;
  const specials = Math.min(8, input.specialsPlayed) * 10;
  const unos = Math.min(4, input.unoCalls) * 18;
  const penalties = Math.min(20, input.penaltiesDealt) * 4;
  return base + winBonus + specials + unos + penalties;
}
