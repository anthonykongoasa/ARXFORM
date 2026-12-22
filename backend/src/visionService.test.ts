import { describe, expect, it } from 'vitest';
import { combineVisionDetections } from './visionService';

describe('RF-DETR vision response adapter', () => {
  const target = {
    center: { x: 300, y: 250 },
    radius: 160,
  };

  it('converts impact boxes to centers and excludes target boxes', () => {
    const detection = combineVisionDetections(target, {
      imageWidth: 640,
      imageHeight: 480,
      detections: [
        {
          className: 'target',
          box: [100, 50, 500, 450],
          confidence: 0.94,
        },
        {
          className: 'impact_point',
          box: [310, 226, 330, 246],
          confidence: 0.87,
        },
      ],
    });

    expect(detection.target).toEqual(target);
    expect(detection.arrows).toEqual([
      { x: 320, y: 236, confidence: 0.87 },
    ]);
  });

  it('rejects impact boxes outside the image', () => {
    expect(() => combineVisionDetections(target, {
      imageWidth: 640,
      imageHeight: 480,
      detections: [{
        className: 'impact_point',
        box: [-1, 10, 20, 30],
        confidence: 0.9,
      }],
    })).toThrow('RF-DETR returned an invalid image-space box.');
  });

  it('uses a bounded target-box estimate when Gemma radius is too small', () => {
    const detection = combineVisionDetections({
      center: { x: 239, y: 286.5 },
      radius: 25,
    }, {
      imageWidth: 640,
      imageHeight: 640,
      detections: [
        {
          className: 'target',
          box: [168, 150, 310, 423],
          confidence: 0.94,
        },
        {
          className: 'impact_point',
          box: [219, 293, 240, 316],
          confidence: 0.49,
        },
      ],
    });

    expect(detection.target.center.x).toBe(239);
    expect(detection.target.center.y).toBe(286.5);
    expect(detection.target.radius).toBeCloseTo(56.8);
  });
});
