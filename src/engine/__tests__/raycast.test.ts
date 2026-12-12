import { describe, expect, it } from 'vitest';
import { computeVisionCone, hasLineOfSight } from '../raycast';
import type { Rect } from '../../types/game';

describe('raycast & line-of-sight', () => {
  const wall: Rect = { x: 200, y: 80, w: 40, h: 140 };

  it('detects unobstructed line of sight within range', () => {
    const visible = hasLineOfSight({ x: 100, y: 150 }, { x: 180, y: 150 }, [wall], 300);
    expect(visible).toBe(true);
  });

  it('blocks line of sight when a wall sits between origin and target', () => {
    const visible = hasLineOfSight({ x: 100, y: 150 }, { x: 300, y: 150 }, [wall], 400);
    expect(visible).toBe(false);
  });

  it('blocks line of sight when target exceeds max distance', () => {
    const visible = hasLineOfSight({ x: 100, y: 150 }, { x: 190, y: 150 }, [], 50);
    expect(visible).toBe(false);
  });

  it('clamps vision cone polygon vertices at wall faces', () => {
    const poly = computeVisionCone({ x: 100, y: 150 }, 0, Math.PI / 3, 400, [wall], 24);
    expect(poly.length).toBeGreaterThan(10);
    // Rays pointing straight right (y ~ 150) should stop at x <= 200.5
    const centerRays = poly.filter((p) => p.x > 120 && Math.abs(p.y - 150) < 15);
    expect(centerRays.length).toBeGreaterThan(0);
    for (const p of centerRays) {
      expect(p.x).toBeLessThanOrEqual(200.5);
    }
  });
});
