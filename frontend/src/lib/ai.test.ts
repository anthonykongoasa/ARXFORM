import { describe, expect, it } from 'vitest';
import { validateVisionDetection } from './ai';

describe('vision detection validation', () => {
  it('accepts target-centered impact coordinates and AI confidence', () => {
    const detection = validateVisionDetection({
      target: {
        center: { x: 420, y: 310 },
        radius: 180,
      },
      arrows: [{
        x: 438,
        y: 294,
        confidence: 0.91,
      }],
    });

    expect(detection.target.center).toEqual({ x: 420, y: 310 });
    expect(detection.arrows[0].confidence).toBe(0.91);
  });

  it('rejects invalid target radii and confidence values', () => {
    expect(() => validateVisionDetection({
      target: {
        center: { x: 420, y: 310 },
        radius: 0,
      },
      arrows: [{
        x: 438,
        y: 294,
        confidence: 1.1,
      }],
    })).toThrow();
  });
});
