import type { Rect, Vec2 } from '../types/game';

export const PLAYER_RADIUS = 18;
export const PLAYER_SPEED = 245;

function resolveCircleRect(pos: Vec2, radius: number, rect: Rect): Vec2 {
  const closestX = Math.max(rect.x, Math.min(pos.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(pos.y, rect.y + rect.h));

  const dx = pos.x - closestX;
  const dy = pos.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return pos;
  }

  const dist = Math.sqrt(distSq);
  if (dist > 1e-5) {
    const overlap = radius - dist;
    return {
      x: pos.x + (dx / dist) * overlap,
      y: pos.y + (dy / dist) * overlap
    };
  }

  // Fallback if center is somehow inside rect
  const leftPen = pos.x - rect.x;
  const rightPen = rect.x + rect.w - pos.x;
  const topPen = pos.y - rect.y;
  const bottomPen = rect.y + rect.h - pos.y;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: rect.x - radius, y: pos.y };
  if (minPen === rightPen) return { x: rect.x + rect.w + radius, y: pos.y };
  if (minPen === topPen) return { x: pos.x, y: rect.y - radius };
  return { x: pos.x, y: rect.y + rect.h + radius };
}

/**
 * Fixed-timestep movement with smooth wall-sliding collision & bounds clamping.
 */
export function moveWithCollision(
  pos: Vec2,
  vel: Vec2,
  dt: number,
  radius: number,
  walls: Rect[],
  bounds: { width: number; height: number }
): Vec2 {
  let next: Vec2 = {
    x: pos.x + vel.x * dt,
    y: pos.y + vel.y * dt
  };

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < walls.length; i++) {
      next = resolveCircleRect(next, radius, walls[i]);
    }
  }

  return {
    x: Math.max(radius, Math.min(bounds.width - radius, next.x)),
    y: Math.max(radius, Math.min(bounds.height - radius, next.y))
  };
}
