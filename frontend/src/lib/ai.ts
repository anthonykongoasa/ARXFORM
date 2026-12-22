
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

const targetGeometrySchema = z.object({
  center: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  radius: z.number().positive().finite(),
});

const visionDetectionSchema = z.object({
  target: targetGeometrySchema,

  arrows: z.array(
    z.object({
      x: z.number().finite(),
      y: z.number().finite(),
      confidence: z.number().min(0).max(1),
    })
  ),
});

/** The target-face center and radius are measured in uploaded-image pixels. */
export type TargetGeometry = z.infer<typeof targetGeometrySchema>;
/** Arrow x/y coordinates use the same uploaded-image pixel coordinate system. */
export type VisionDetection = z.infer<typeof visionDetectionSchema>;
export type VisionArrow = VisionDetection['arrows'][number] & { id: string };

export function validateTargetGeometry(payload: unknown): TargetGeometry {
  return targetGeometrySchema.parse(payload);
}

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
  return (await analyzeTargetImage(image)).detection;
}

export async function analyzeTargetImage(
  image: File
): Promise<{ detection: VisionDetection; image: File }> {
  const normalizedImage = await normalizeImageFile(image);
  const formData = new FormData();

  formData.append('image', normalizedImage);

  const response = await fetch('/api/ai/vision', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = typeof body === 'object' && body !== null && 'message' in body
      && typeof body.message === 'string'
      ? body.message
      : `Vision analysis failed (${response.status}).`;
    throw new Error(message);
  }

  const payload: unknown = await response.json();

  return {
    detection: visionDetectionSchema.parse(payload),
    image: normalizedImage,
  };
}

const scorecardExtractionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  distance: z.number().positive().finite().nullable(),
  targetSize: z.string().nullable(),
  targetType: z.string().nullable(),
  arrowsPerEnd: z.number().int().min(1).max(12).nullable(),
  ends: z.array(
    z.object({
      roundNumber: z.number().int().positive().nullable().optional(),
      endNumber: z.number().int().positive(),
      arrows: z.array(
        z.object({
          score: z.number().int().min(0).max(10).nullable(),
          isX: z.boolean(),
          confidence: z.number().min(0).max(1),
        })
      ),
    })
  ),
});

export type ScorecardExtraction = z.infer<typeof scorecardExtractionSchema>;

export function validateScorecardExtraction(
  payload: unknown
): ScorecardExtraction {
  return scorecardExtractionSchema.parse(payload);
}

export function mergeScorecardExtractions(
  extractions: ScorecardExtraction[]
): ScorecardExtraction {
  const firstValue = <T>(select: (extraction: ScorecardExtraction) => T | null): T | null => (
    extractions.map(select).find((value): value is T => value !== null) ?? null
  );
  const ends = extractions.flatMap((extraction) => extraction.ends);

  return {
    date: firstValue((extraction) => extraction.date),
    distance: firstValue((extraction) => extraction.distance),
    targetSize: firstValue((extraction) => extraction.targetSize),
    targetType: firstValue((extraction) => extraction.targetType),
    arrowsPerEnd: firstValue((extraction) => extraction.arrowsPerEnd),
    ends: ends.map((end, index) => ({ ...end, endNumber: index + 1 })),
  };
}

const maximumRenderedImageDimension = 2200;
const maximumPdfPages = 20;

async function normalizeImageFile(image: File): Promise<File> {
  let processedImage = image;

  // Convert HEIC/HEIF images to JPEG first
  const isHeic =
    image.type === 'image/heic' ||
    image.type === 'image/heif' ||
    /\.(heic|heif)$/i.test(image.name);

  if (isHeic) {
    const { default: heic2any } = await import('heic2any');

    const converted = await heic2any({
      blob: image,
      toType: 'image/jpeg',
      quality: 0.9,
    });

    const jpegBlob = Array.isArray(converted)
      ? converted[0]
      : converted;

    if (!jpegBlob) {
      throw new Error('Could not convert the HEIC image to JPEG.');
    }

    processedImage = new File(
      [jpegBlob],
      'scorecard.jpg',
      { type: 'image/jpeg' }
    );
  }

  // Decode the image
  const bitmap = await createImageBitmap(processedImage);

  const scale = Math.min(
    1,
    maximumRenderedImageDimension / Math.max(bitmap.width, bitmap.height),
  );

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  try {
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('This browser cannot process the selected image.');
    }

    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.drawImage(
      bitmap,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error('Could not convert the selected image.')),
        'image/jpeg',
        0.9,
      );
    });

    return new File(
      [blob],
      'scorecard.jpg',
      { type: 'image/jpeg' },
    );
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function renderPdfPages(file: File): Promise<File[]> {
  const [pdfjs, pdfWorkerUrl] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl.default;
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await loadingTask.promise;
    if (pdf.numPages > maximumPdfPages) {
      throw new Error(`This PDF has ${pdf.numPages} pages. Import PDFs with ${maximumPdfPages} pages or fewer.`);
    }

    const images: File[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const originalViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2, maximumRenderedImageDimension / Math.max(originalViewport.width, originalViewport.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser cannot render PDF pages.');

      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => result ? resolve(result) : reject(new Error(`Could not render PDF page ${pageNumber}.`)),
          'image/jpeg',
          0.9,
        );
      });
      images.push(new File([blob], `scorecard-page-${pageNumber}.jpg`, { type: 'image/jpeg' }));
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
    return images;
  } finally {
    await loadingTask.destroy();
  }
}

async function getScorecardImages(file: File): Promise<File[]> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return renderPdfPages(file);
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a PDF or an image file (such as JPEG, PNG, GIF, BMP, or WebP).');
  }
  try {
    return [await normalizeImageFile(file)];
  } catch {
    throw new Error('This image format could not be opened by your browser. Try saving it as JPEG or PNG.');
  }
}

async function readScorecardImage(image: File): Promise<ScorecardExtraction> {
  const formData = new FormData();
  formData.append('image', image);

  const response = await fetch('/api/ai/scorecard', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = typeof body === 'object' && body !== null && 'message' in body
      && typeof body.message === 'string'
      ? body.message
      : `Scorecard reading failed (${response.status}).`;
    throw new Error(message);
  }

  const payload: unknown = await response.json();
  return scorecardExtractionSchema.parse(payload);
}

export async function readScorecard(
  image: File
): Promise<ScorecardExtraction> {
  const images = await getScorecardImages(image);
  const extractions: ScorecardExtraction[] = [];

  for (const [index, page] of images.entries()) {
    try {
      extractions.push(await readScorecardImage(page));
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown scorecard reading error.';
      const location = images.length > 1 ? ` on page ${index + 1}` : '';
      throw new Error(`Could not read the scorecard${location}: ${detail}`);
    }
  }

  return mergeScorecardExtractions(extractions);
}
