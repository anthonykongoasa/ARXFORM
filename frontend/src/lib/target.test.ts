import { describe, expect, it } from 'vitest';
import { getArrowDistanceMm, getTargetRing, isArrowLimitReached, isArrowXRing, normalizePointFromPixels, normalizePointFromTargetImage, scoreArrow, scoreArrowAtNormalizedDistance } from './target';

describe('target scoring', () => {
  it('detects when an end has reached its configured arrow limit', () => {
    expect(isArrowLimitReached(2, 3)).toBe(false);
    expect(isArrowLimitReached(3, 3)).toBe(true);
    expect(isArrowLimitReached(4, 3)).toBe(true);
  });

  it('scores a 10 ring at center', () => {
    const score = scoreArrow(0, 0);
    expect(score).toBe(10);
  });

  it('scores a 9 ring near center just outside the 10 ring', () => {
    const score = scoreArrow(0, 0.13);
    expect(score).toBe(9);
  });

  it('scores at the visible 10-ring boundary and steps down outside it', () => {
    expect(scoreArrow(17 / 140, 0)).toBe(10);
    expect(scoreArrow(18 / 140, 0)).toBe(9);
  });

  it('identifies arrows inside the visible X-ring boundary', () => {
    expect(isArrowXRing(8 / 140, 0)).toBe(true);
    expect(isArrowXRing(9 / 140, 0)).toBe(false);
    expect(scoreArrow(8 / 140, 0)).toBe(10);
  });

  it('maps the visible target edge to the scoring target edge', () => {
    expect(normalizePointFromPixels(290, 150, 300, 300).x).toBe(1);
    expect(normalizePointFromPixels(150, 10, 300, 300).y).toBe(1);
    expect(scoreArrow(normalizePointFromPixels(290, 150, 300, 300).x, 0)).toBe(1);
  });

  it('maps image impact coordinates relative to the detected target center and radius', () => {
    const diagonalPoint = normalizePointFromTargetImage(120, 80, 100, 100, 40);
    expect(diagonalPoint.x).toBeCloseTo(0.5);
    expect(diagonalPoint.y).toBeCloseTo(0.5);
    expect(diagonalPoint.radialDistance).toBeCloseTo(Math.SQRT1_2);

    const topPoint = normalizePointFromTargetImage(100, 60, 100, 100, 40);
    expect(topPoint.x).toBeCloseTo(0);
    expect(topPoint.y).toBeCloseTo(1);
    expect(topPoint.radialDistance).toBe(1);
  });

  it('scores AI arrow positions from normalized radial distance, not AI-supplied scores', () => {
    const point = normalizePointFromTargetImage(120, 100, 100, 100, 140);
    expect(scoreArrowAtNormalizedDistance(point.radialDistance)).toBe(9);
  });

  it('uses the exact radial distance at scoring-ring boundaries', () => {
    expect(scoreArrowAtNormalizedDistance(17 / 140)).toBe(10);
    expect(scoreArrowAtNormalizedDistance(18 / 140)).toBe(9);
  });

  it('rejects invalid target radii when converting image coordinates', () => {
    expect(() => normalizePointFromTargetImage(10, 10, 10, 10, 0)).toThrow('Target radius must be a positive number.');
  });

  it('scores a miss outside the target', () => {
    const score = scoreArrow(2.5, 0.5);
    expect(score).toBe(0);
  });

  it('reports ring geometry and distance in mm', () => {
    const ring = getTargetRing(0, 0);
    expect(ring).toBe('10-ring');
    expect(getArrowDistanceMm(0, 0)).toBe(0);
  });
});
