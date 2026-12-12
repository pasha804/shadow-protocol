import { describe, expect, it } from 'vitest';
import { moveWithCollision } from '../physics';
import type { Rect } from '../../types/game';

describe('fixed-timestep collision physics', () => {
  const bounds = { width: 1000, height: 1000 };
  const wall: Rect = { x: 200, y: 100, w: 40, h: 200 };

  it('moves freely in open space at velocity * dt', () => {
    const next = moveWithCollision({ x: 100, y: 100 }, { x: 200, y: 0 }, 0.02, 18, [wall], bounds);
    expect(next.x).toBeCloseTo(104, 4);
    expect(next.y).toBeCloseTo(100, 4);
  });

  it('slides smoothly along a wall without penetrating it', () => {
    // Player radius 18 at x=182 is touching wall x=200. Moving diagonally right+down should slide down cleanly.
    const next = moveWithCollision({ x: 182, y: 150 }, { x: 200, y: 200 }, 0.05, 18, [wall], bounds);
    expect(next.x).toBeLessThanOrEqual(182.001);
    expect(next.y).toBeGreaterThan(155);
  });

  it('clamps player inside world bounds', () => {
    const next = moveWithCollision({ x: 10, y: 10 }, { x: -500, y: -500 }, 0.1, 18, [], bounds);
    expect(next.x).toBeGreaterThanOrEqual(18);
    expect(next.y).toBeGreaterThanOrEqual(18);
  });
});
