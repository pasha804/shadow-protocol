import { describe, expect, it } from 'vitest';
import { RPS_CARDS, RPS_CARD_MAP } from '../../data/rpsCards';
import {
  buildBalancedDeck,
  resolveRpsClash,
  createRpsMatch,
  submitRpsRoundCard
} from '../rpsEngine';

describe('Shinobi RPS Card Battle Engine', () => {
  it('loads all 59 unique cards with valid stats and WebP paths', () => {
    expect(RPS_CARDS).toHaveLength(59);
    const ids = new Set(RPS_CARDS.map((c) => c.id));
    expect(ids.size).toBe(59);
    for (const c of RPS_CARDS) {
      expect(c.hp).toBeGreaterThan(0);
      expect(c.power).toBeGreaterThan(0);
      expect(c.image.endsWith('.webp')).toBe(true);
    }
  });

  it('resolves Rock-Paper-Scissors advantage with 1.45x elemental strike multiplier', () => {
    // Kaguya (Rare PAPER, power 10750) vs Madara Six Paths (Legendary ROCK, power 13800)
    // 10750 * 1.45 = 15588 > 13800 -> Paper outplays Rock!
    const kaguya = RPS_CARD_MAP.rps_10;
    const madara = RPS_CARD_MAP.rps_06;
    const clash = resolveRpsClash(kaguya, madara);
    expect(clash.advantage).toBe('p1');
    expect(clash.winner).toBe('p1');
    expect(clash.p1EffectivePower).toBeGreaterThan(clash.p2EffectivePower);
  });

  it('uses power + attack damage tiebreaker when elements match', () => {
    // Otsutsuki Clan (PAPER, 14200) vs Kaguya (PAPER, 10750)
    const clash = resolveRpsClash(RPS_CARD_MAP.rps_04, RPS_CARD_MAP.rps_10);
    expect(clash.advantage).toBe('tie');
    expect(clash.winner).toBe('p1');
  });

  it('plays through rounds and ends when a player reaches 3 wins or after 5 rounds', () => {
    const d1 = buildBalancedDeck(() => 0.2);
    const d2 = buildBalancedDeck(() => 0.7);
    expect(d1).toHaveLength(5);
    expect(d2).toHaveLength(5);

    let m = createRpsMatch('rps_m1', 'PASHA', 'BOT-MADARA', d1, d2);
    for (let i = 0; i < 5 && m.phase === 'active'; i++) {
      m = submitRpsRoundCard(m, m.p1Hand[0].id, m.p2Hand[0].id);
    }
    expect(m.phase).toBe('ended');
    expect(m.history.length).toBeGreaterThanOrEqual(3);
    expect(m.history.length).toBeLessThanOrEqual(5);
  });
});
