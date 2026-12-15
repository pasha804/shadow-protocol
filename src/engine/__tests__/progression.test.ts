import { describe, expect, it } from 'vitest';
import { computeMatchXp, getLevelProgress, getRankTitle } from '../progression';

describe('XP & Level Progression', () => {
  it('computes levels, rank titles, and XP reward cleanly', () => {
    expect(getLevelProgress(0)).toEqual({ level: 1, currentXp: 0, nextLevelXp: 150, progressPct: 0, rankTitle: 'STREET AGENT' });
    expect(getRankTitle(1)).toBe('STREET AGENT');
    expect(getRankTitle(5)).toBe('CARD SHARK');
    expect(getRankTitle(9)).toBe('TACTICAL ACE');
    expect(getRankTitle(15)).toBe('SYNDICATE VIP');
    expect(getRankTitle(22)).toBe('SHADOW ROYALE');

    const gained = computeMatchXp({ won: true, specialsPlayed: 3, unoCalls: 1, penaltiesDealt: 6 });
    expect(gained).toBeGreaterThanOrEqual(160);
    const lvlInfo = getLevelProgress(600);
    expect(lvlInfo.level).toBeGreaterThan(2);
  });
});
