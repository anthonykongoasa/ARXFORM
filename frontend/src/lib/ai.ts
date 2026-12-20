
import { z } from 'zod';

// ==========================================
// AI SESSION INSIGHTS
// ==========================================

const aiObservationSchema = z.object({
  observations: z.array(z.string()),
  trends: z.array(z.string()),
  changes: z.array(z.string()),
  possible_explanations: z.array(z.string()),
  suggested_focus: z.array(z.string()),
});

export type AIInsight = z.infer<typeof aiObservationSchema>;

export function validateAiInsight(payload: unknown): AIInsight {
  return aiObservationSchema.parse(payload);
}

export function buildFallbackAiInsight(): AIInsight {
  return {
    observations: [
      'AI analysis is currently unavailable.',
      'Session data is still available for manual review.',
    ],
    trends: [
      'Trend analysis is available in the local statistics engine.',
    ],
    changes: [
      'Use session history and score comparisons to review progress.',
    ],
    possible_explanations: [
      'Additional AI analysis is needed to interpret these results.',
    ],
    suggested_focus: [
      'Review score distribution and end-by-end consistency.',
    ],
  };
}

// ==========================================
// COMPUTER VISION
// ==========================================

const visionDetectionSchema = z.object({
  target: z.object({
    center: z.object({
      x: z.number().finite(),
      y: z.number().finite(),
    }),
    radius: z.number().positive().finite(),
  }),

  arrows: z.array(
    z.object({
      x: z.number().finite(),
      y: z.number().finite(),
      confidence: z.number().min(0).max(1),
    })
  ),
});

export type VisionDetection = z.infer<typeof visionDetectionSchema>;

export function validateVisionDetection(
  payload: unknown
): VisionDetection {
  return visionDetectionSchema.parse(payload);
}

/**
 * Sends a target photograph to the backend
 * for AI vision analysis.
 */
export async function detectArrows(
  image: File
): Promise<VisionDetection> {
  const formData = new FormData();

  formData.append('image', image);

  const response = await fetch('/api/ai/vision', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(
      `Vision analysis failed: ${response.status}`
    );
  }

  const payload: unknown = await response.json();

  return visionDetectionSchema.parse(payload);
}
