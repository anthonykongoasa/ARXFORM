import { describe, expect, it } from 'vitest';
import { mergeScorecardExtractions, validateScorecardExtraction, validateVisionDetection } from './ai';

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

describe('scorecard extraction validation', () => {
  it('accepts extracted metadata, per-arrow scores, and uncertainty', () => {
    const extraction = validateScorecardExtraction({
      date: '2026-12-19',
      distance: 18,
      targetSize: '40 cm',
      targetType: 'Indoor',
      arrowsPerEnd: 3,
      ends: [{
        endNumber: 1,
        arrows: [
          { score: 10, isX: true, confidence: 0.96 },
          { score: 9, isX: false, confidence: 0.88 },
          { score: null, isX: false, confidence: 0.3 },
        ],
      }],
    });

    expect(extraction.ends[0].arrows[2].score).toBeNull();
  });

  it('rejects scores outside the valid range', () => {
    expect(() => validateScorecardExtraction({
      date: null,
      distance: null,
      targetSize: null,
      targetType: null,
      arrowsPerEnd: null,
      ends: [{
        endNumber: 1,
        arrows: [{ score: 12, isX: false, confidence: 0.8 }],
      }],
    })).toThrow();
  });

  it('combines sequentially analyzed PDF pages and retains available metadata', () => {
    const firstPage = validateScorecardExtraction({
      date: '2026-12-19',
      distance: 18,
      targetSize: '40 cm',
      targetType: null,
      arrowsPerEnd: 3,
      ends: [{
        endNumber: 1,
        arrows: [{ score: 10, isX: true, confidence: 0.96 }],
      }],
    });
    const secondPage = validateScorecardExtraction({
      date: null,
      distance: null,
      targetSize: null,
      targetType: 'Indoor',
      arrowsPerEnd: null,
      ends: [{
        endNumber: 1,
        arrows: [{ score: 9, isX: false, confidence: 0.88 }],
      }],
    });

    const combined = mergeScorecardExtractions([firstPage, secondPage]);

    expect(combined.date).toBe('2026-12-19');
    expect(combined.targetType).toBe('Indoor');
    expect(combined.ends.map((end) => end.endNumber)).toEqual([1, 2]);
  });
});
