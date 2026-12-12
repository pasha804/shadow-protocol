import type { Rect, Vec2 } from '../types/game';

/**
 * Ray-vs-AABB intersection distance along unit direction (dx, dy).
 * Returns distance t in [0, maxDist], or maxDist if no hit.
 */
function intersectRayRect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  rect: Rect
): number {
  const invDx = dx === 0 ? 1e12 : 1 / dx;
  const invDy = dy === 0 ? 1e12 : 1 / dy;

  const t1 = (rect.x - ox) * invDx;
  const t2 = (rect.x + rect.w - ox) * invDx;
  const t3 = (rect.y - oy) * invDy;
  const t4 = (rect.y + rect.h - oy) * invDy;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0 || tmin > tmax || tmin > maxDist) {
    return maxDist;
  }
  const hitT = tmin >= 0 ? tmin : tmax;
  return hitT >= 0 && hitT < maxDist ? hitT : maxDist;
}

/**
 * Casts a single ray from origin along angleRad and returns closest wall hit point.
 */
export function castRay(
  origin: Vec2,
  angleRad: number,
  maxDist: number,
  walls: Rect[]
): Vec2 {
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  let bestT = maxDist;

  for (let i = 0; i < walls.length; i++) {
    const t = intersectRayRect(origin.x, origin.y, dx, dy, bestT, walls[i]);
    if (t < bestT) {
      bestT = t;
    }
  }

  return {
    x: origin.x + dx * bestT,
    y: origin.y + dy * bestT
  };
}

/**
 * Computes a 2D visibility polygon for the player's tactical flashlight cone.
 */
export function computeVisionCone(
  origin: Vec2,
  aimAngle: number,
  fovRad: number,
  maxDist: number,
  walls: Rect[],
  rayCount = 56
): Vec2[] {
  const points: Vec2[] = [{ x: origin.x, y: origin.y }];
  const startAngle = aimAngle - fovRad / 2;
  const step = fovRad / rayCount;

  for (let i = 0; i <= rayCount; i++) {
    const angle = startAngle + i * step;
    points.push(castRay(origin, angle, maxDist, walls));
  }

  return points;
}

/**
 * Computes a short close-range ambient awareness ring around the operative.
 */
export function computeAmbientRing(
  origin: Vec2,
  radius: number,
  walls: Rect[],
  rayCount = 32
): Vec2[] {
  const points: Vec2[] = [];
  const step = (Math.PI * 2) / rayCount;
  for (let i = 0; i < rayCount; i++) {
    points.push(castRay(origin, i * step, radius, walls));
  }
  return points;
}

/**
 * Exact line-of-sight check between two points against wall AABBs.
 */
export function hasLineOfSight(
  a: Vec2,
  b: Vec2,
  walls: Rect[],
  maxDist = Infinity
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist > maxDist) return false;
  if (dist < 1e-4) return true;

  const ndx = dx / dist;
  const ndy = dy / dist;

  for (let i = 0; i < walls.length; i++) {
    const t = intersectRayRect(a.x, a.y, ndx, ndy, dist - 0.5, walls[i]);
    if (t < dist - 0.5) {
      return false;
    }
  }
  return true;
}
