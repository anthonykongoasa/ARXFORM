import { z } from 'zod';
import {
  validateVisionDetection,
  type TargetGeometry,
  type VisionDetection,
} from '../../frontend/src/lib/ai';

const detectorResponseSchema = z.object({
  imageWidth: z.number().int().positive(),
  imageHeight: z.number().int().positive(),
  detections: z.array(z.object({
    className: z.enum(['impact_point', 'target']),
    box: z.tuple([
      z.number().finite(),
      z.number().finite(),
      z.number().finite(),
      z.number().finite(),
    ]),
    confidence: z.number().min(0).max(1),
  })),
});

type DetectorResponse = z.infer<typeof detectorResponseSchema>;

function parseDetectorResponse(payload: unknown): DetectorResponse {
  return detectorResponseSchema.parse(payload);
}

export function getDetectedTargetBox(
  detectorPayload: unknown,
): { box: [number, number, number, number] } | null {
  const detector = parseDetectorResponse(detectorPayload);
  const target = detector.detections
    .filter((detection) => detection.className === 'target')
    .sort((left, right) => right.confidence - left.confidence)[0];

  return target ? { box: target.box } : null;
}

export function estimateTargetGeometry(
  targetPayload: unknown,
  detectorPayload: unknown,
): TargetGeometry {
  const detector = parseDetectorResponse(detectorPayload);
  const targetDetection = detector.detections
    .filter((detection) => detection.className === 'target')
    .sort((left, right) => right.confidence - left.confidence)[0];
  const gemmaGeometry = z.object({
    center: z.object({ x: z.number().finite(), y: z.number().finite() }),
    radius: z.number().positive().finite(),
  }).safeParse(targetPayload);

  if (!targetDetection) {
    if (gemmaGeometry.success) return gemmaGeometry.data;
    throw new Error('Neither vision system returned usable target geometry.');
  }

  const [left, top, right, bottom] = targetDetection.box;
  const targetBoxCenter = {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
  };
  const minimumTargetSide = Math.min(right - left, bottom - top);
  if (
    left < 0 ||
    top < 0 ||
    right > detector.imageWidth ||
    bottom > detector.imageHeight ||
    right <= left ||
    bottom <= top
  ) {
    throw new Error('RF-DETR returned an invalid target box.');
  }

  if (gemmaGeometry.success) {
    const { center, radius } = gemmaGeometry.data;
    const centerWithinTargetBox =
      center.x >= left &&
      center.x <= right &&
      center.y >= top &&
      center.y <= bottom;
    const centerNearBoxCenter =
      Math.hypot(
        center.x - targetBoxCenter.x,
        center.y - targetBoxCenter.y,
      ) <= minimumTargetSide * 0.3;
    const radiusFitsTargetBox =
      radius >= minimumTargetSide * 0.3 &&
      radius <= minimumTargetSide * 0.5;

    if (centerWithinTargetBox && centerNearBoxCenter && radiusFitsTargetBox) {
      return gemmaGeometry.data;
    }
  }

  return {
    center: targetBoxCenter,
    radius: minimumTargetSide * 0.4,
  };
}

export function combineVisionDetections(
  targetPayload: unknown,
  detectorPayload: unknown,
): VisionDetection {
  const target: TargetGeometry = estimateTargetGeometry(
    targetPayload,
    detectorPayload,
  );
  const detector = parseDetectorResponse(detectorPayload);

  const arrows = detector.detections
    .filter((detection) => detection.className === 'impact_point')
    .map(({ box: [left, top, right, bottom], confidence }) => {
      if (
        left < 0 ||
        top < 0 ||
        right > detector.imageWidth ||
        bottom > detector.imageHeight ||
        right <= left ||
        bottom <= top
      ) {
        throw new Error('RF-DETR returned an invalid image-space box.');
      }

      return {
        x: (left + right) / 2,
        y: (top + bottom) / 2,
        confidence,
      };
    });

  return validateVisionDetection({ target, arrows });
}
