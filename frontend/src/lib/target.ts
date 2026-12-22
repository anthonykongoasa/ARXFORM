import type { TargetGeometry } from './ai';

export const TARGET_FACE_RADIUS = 140;
export const TARGET_VIEWBOX_RADIUS = 150;
export const TARGET_RING_RADII = {
  x: 8,
  ten: 17,
  nine: 28,
  eight: 42,
  seven: 56,
  six: 70,
  five: 84,
  four: 98,
  three: 112,
  two: 126,
  one: 140,
} as const;
export const TARGET_OUTER_RADIUS = TARGET_RING_RADII.one / TARGET_FACE_RADIUS;
export const TARGET_X_RING_RADIUS = TARGET_RING_RADII.x / TARGET_FACE_RADIUS;

export function isArrowLimitReached(arrowCount: number, arrowsPerEnd: number): boolean {
  return arrowCount >= arrowsPerEnd;
}

const ringBoundaries = [
  TARGET_RING_RADII.ten,
  TARGET_RING_RADII.nine,
  TARGET_RING_RADII.eight,
  TARGET_RING_RADII.seven,
  TARGET_RING_RADII.six,
  TARGET_RING_RADII.five,
  TARGET_RING_RADII.four,
  TARGET_RING_RADII.three,
  TARGET_RING_RADII.two,
  TARGET_RING_RADII.one,
]
  .map((radius) => radius / TARGET_FACE_RADIUS);
const scoringValues = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

export function isArrowXRing(x: number, y: number): boolean {
  return Math.hypot(x, y) <= TARGET_X_RING_RADIUS;
}

export function getArrowDistanceMm(x: number, y: number): number {
  return Math.sqrt(x * x + y * y) * 610;
}

export function getTargetRing(x: number, y: number): string {
  const distance = Math.sqrt(x * x + y * y);
  if (distance > TARGET_OUTER_RADIUS) return 'miss';
  for (let i = 0; i < ringBoundaries.length; i += 1) {
    if (distance <= ringBoundaries[i]) return `${scoringValues[i]}-ring`;
  }
  return 'miss';
}

export function scoreArrow(x: number, y: number): number {
  return scoreArrowAtNormalizedDistance(Math.hypot(x, y));
}

export function scoreArrowAtNormalizedDistance(distance: number): number {
  if (distance > TARGET_OUTER_RADIUS) return 0;

  for (let i = 0; i < ringBoundaries.length; i += 1) {
    if (distance <= ringBoundaries[i]) return scoringValues[i];
  }

  return 0;
}

export function clampNormalized(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

export function clampArrowGroupDelta(
  points: Array<{ x: number; y: number }>,
  deltaX: number,
  deltaY: number,
): { x: number; y: number } {
  if (!points.length) return { x: 0, y: 0 };

  const minDeltaX = Math.max(...points.map((point) => -1 - point.x));
  const maxDeltaX = Math.min(...points.map((point) => 1 - point.x));
  const minDeltaY = Math.max(...points.map((point) => -1 - point.y));
  const maxDeltaY = Math.min(...points.map((point) => 1 - point.y));

  return {
    x: Math.max(minDeltaX, Math.min(maxDeltaX, deltaX)),
    y: Math.max(minDeltaY, Math.min(maxDeltaY, deltaY)),
  };
}

export function normalizePointFromPixels(px: number, py: number, width: number, height: number): { x: number; y: number } {
  const faceScale = TARGET_VIEWBOX_RADIUS / TARGET_FACE_RADIUS;
  const x = ((px / width) * 2 - 1) * faceScale;
  const y = ((1 - py / height) * 2 - 1) * faceScale;
  return {
    x: clampNormalized(x),
    y: clampNormalized(y),
  };
}

export function normalizePointFromTargetImage(
  px: number,
  py: number,
  centerX: number,
  centerY: number,
  radius: number,
): { x: number; y: number; radialDistance: number } {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new Error('Target radius must be a positive number.');
  }

  const deltaX = px - centerX;
  const deltaY = centerY - py;
  const angle = Math.atan2(deltaY, deltaX);
  const radialDistance = Math.hypot(deltaX, deltaY) / radius;

  return {
    x: radialDistance * Math.cos(angle),
    y: radialDistance * Math.sin(angle),
    radialDistance,
  };
}

export function scoreImagePointAgainstTargetCircle(
  px: number,
  py: number,
  target: TargetGeometry,
): { x: number; y: number; radialDistance: number; score: number } {
  const point = normalizePointFromTargetImage(
    px,
    py,
    target.center.x,
    target.center.y,
    target.radius,
  );

  return {
    ...point,
    score: scoreArrowAtNormalizedDistance(point.radialDistance),
  };
}
