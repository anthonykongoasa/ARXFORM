
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';

import {
  buildFallbackAiInsight,
  validateAiInsight,
  validateScorecardExtraction,
  validateVisionDetection,
} from '../../frontend/src/lib/ai';
import {
  combineVisionDetections,
  getDetectedTargetBox,
} from './visionService';

dotenv.config();

const app = express();
const port = Number(process.env.PORT ?? 3001);

const dataDir = path.join(process.cwd(), 'backend', 'data');
const storePath = path.join(dataDir, 'store.json');

const emptyStore = { sessions: [] };

// ==========================================
// IMAGE UPLOAD CONFIGURATION
// ==========================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      callback(new Error('Unsupported image format.'));
      return;
    }

    callback(null, true);
  },
});

// ==========================================
// DATA STORE
// ==========================================

function ensureDataStore() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(storePath)) {
    fs.writeFileSync(
      storePath,
      JSON.stringify(emptyStore, null, 2)
    );
  }
}

function readStore() {
  ensureDataStore();

  const raw = fs.readFileSync(storePath, 'utf8');

  try {
    return JSON.parse(raw);
  } catch {
    return emptyStore;
  }
}

function writeStore(nextStore: typeof emptyStore) {
  ensureDataStore();

  fs.writeFileSync(
    storePath,
    JSON.stringify(nextStore, null, 2)
  );
}

// ==========================================
// SESSION NORMALIZATION
// ==========================================

function normalizeSession(session: any) {
  const normalizedEnds = Array.isArray(session.ends)
    ? session.ends.map((end: any) => {
        const arrows = Array.isArray(end.arrows)
          ? end.arrows.map((arrow: any, index: number) => ({
              id: arrow.id ?? randomUUID(),
              arrowNumber: Number(arrow.arrowNumber ?? index + 1),
              x: Number(arrow.x ?? 0),
              y: Number(arrow.y ?? 0),
              score: Number(arrow.score ?? 0),
              detectionMethod: arrow.detectionMethod ?? 'manual',
              coordinatesRecorded: arrow.coordinatesRecorded ?? true,
              isX: arrow.isX ?? false,
              confidence: arrow.confidence ?? undefined,
            }))
          : [];

        return {
          id: end.id ?? randomUUID(),
          endNumber: Number(end.endNumber ?? 1),
          roundNumber:
            end.roundNumber === undefined
              ? undefined
              : Number(end.roundNumber),
          dayNumber:
            end.dayNumber === undefined
              ? undefined
              : Number(end.dayNumber),
          totalScore: arrows.reduce(
            (total: number, arrow: any) => total + Number(arrow.score ?? 0),
            0
          ),
          arrows,
        };
      })
    : [];

  return {
    id: session.id ?? randomUUID(),
    date: session.date ?? new Date().toISOString(),

    distance: Number(session.distance ?? 50),

    targetSize:
      session.targetSize ??
      session.targetType?.match(/\d+\s?cm/i)?.[0] ??
      '122 cm',

    targetType: session.targetType ?? 'World Archery 50m',
    bowDivision: session.bowDivision ?? 'Barebow',
    sessionType: session.sessionType ?? 'Practice',

    arrowsPerEnd: Number(session.arrowsPerEnd ?? 6),
    plannedEnds: Number(session.plannedEnds ?? 12),

    notes: session.notes ?? '',
    weatherInfo: session.weatherInfo ?? '',
    equipmentConfig: session.equipmentConfig ?? '',

    ends: normalizedEnds,
  };
}

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// SESSION ROUTES
// ==========================================

app.get('/api/sessions', (_req, res) => {
  const store = readStore();

  const sessions = (store.sessions ?? []).map(
    normalizeSession
  );

  res.json(sessions);
});

app.post('/api/sessions', (req, res) => {
  const plannedEnds = Number(req.body?.plannedEnds);

  if (!Number.isInteger(plannedEnds) || plannedEnds < 1) {
    res.status(400).json({
      message:
        'Planned ends must be a whole number greater than zero.',
    });
    return;
  }

  const arrowsPerEnd = Number(req.body?.arrowsPerEnd ?? 6);
  const requestedEnds = req.body?.ends ?? [];
  if (!Number.isInteger(arrowsPerEnd) || arrowsPerEnd < 1 || arrowsPerEnd > 12) {
    res.status(400).json({ message: 'Arrows per end must be between 1 and 12.' });
    return;
  }
  if (!Array.isArray(requestedEnds) || requestedEnds.length > plannedEnds) {
    res.status(400).json({ message: 'Imported ends must fit within the planned session.' });
    return;
  }

  const importedEnds = [];
  for (const [endIndex, end] of requestedEnds.entries()) {
    if (!Array.isArray(end?.arrows) || end.arrows.length > arrowsPerEnd) {
      res.status(400).json({
        message: `End ${endIndex + 1} cannot contain more than ${arrowsPerEnd} arrows.`,
      });
      return;
    }

    const endArrows = [];
    for (const [arrowIndex, arrow] of end.arrows.entries()) {
      const score = Number(arrow?.score);
      if (!Number.isInteger(score) || score < 0 || score > 10) {
        res.status(400).json({
          message: `End ${endIndex + 1}, arrow ${arrowIndex + 1} has an invalid score.`,
        });
        return;
      }

      endArrows.push({
        id: randomUUID(),
        arrowNumber: arrowIndex + 1,
        x: 0,
        y: 0,
        score,
        detectionMethod: 'ai',
        coordinatesRecorded: false,
        isX: arrow?.isX === true,
        confidence: Number.isFinite(arrow?.confidence)
          ? Math.max(0, Math.min(1, Number(arrow.confidence)))
          : undefined,
      });
    }

    importedEnds.push({
      id: randomUUID(),
      endNumber: Number.isInteger(end?.endNumber) ? end.endNumber : endIndex + 1,
      roundNumber: Number.isInteger(end?.roundNumber) ? end.roundNumber : undefined,
      totalScore: endArrows.reduce((total, arrow) => total + arrow.score, 0),
      arrows: endArrows,
    });
  }

  const store = readStore();

  const session = normalizeSession({
    ...req.body,
    plannedEnds,
    date: req.body.date ?? new Date().toISOString(),
    id: randomUUID(),
    ends: importedEnds,
  });

  store.sessions.push(session);

  writeStore(store);

  res.status(201).json(session);
});

app.patch('/api/sessions/:sessionId', (req, res) => {
  const store = readStore();
  const sessionIndex = store.sessions.findIndex(
    (entry: any) => entry.id === req.params.sessionId
  );

  if (sessionIndex === -1) {
    res.status(404).json({ message: 'Session not found' });
    return;
  }

  const { date, distance, targetSize, bowDivision } = req.body ?? {};
  if (typeof date !== 'string' || !Number.isFinite(Date.parse(date))) {
    res.status(400).json({ message: 'Enter a valid session date.' });
    return;
  }
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance <= 0) {
    res.status(400).json({ message: 'Distance must be a positive number.' });
    return;
  }
  if (typeof targetSize !== 'string' || !targetSize.trim() || targetSize.length > 40) {
    res.status(400).json({ message: 'Enter a valid target face size.' });
    return;
  }
  if (typeof bowDivision !== 'string' || !bowDivision.trim() || bowDivision.length > 80) {
    res.status(400).json({ message: 'Enter a valid bow division.' });
    return;
  }

  const updatedSession = normalizeSession({
    ...store.sessions[sessionIndex],
    date: new Date(date).toISOString(),
    distance,
    targetSize: targetSize.trim(),
    bowDivision: bowDivision.trim(),
  });
  store.sessions[sessionIndex] = updatedSession;
  writeStore(store);

  res.json(updatedSession);
});

app.delete('/api/sessions/:sessionId', (req, res) => {
  const store = readStore();

  const sessionIndex = store.sessions.findIndex(
    (entry: any) => entry.id === req.params.sessionId
  );

  if (sessionIndex === -1) {
    res.status(404).json({
      message: 'Session not found',
    });
    return;
  }

  store.sessions.splice(sessionIndex, 1);

  writeStore(store);

  res.status(204).end();
});

app.post('/api/sessions/:sessionId/ends', (req, res) => {
  const store = readStore();

  const session = store.sessions.find(
    (entry: any) => entry.id === req.params.sessionId
  );

  if (!session) {
    res.status(404).json({
      message: 'Session not found',
    });
    return;
  }

  const plannedEnds = Number(session.plannedEnds ?? 12);

  if (session.ends.length >= plannedEnds) {
    res.status(400).json({
      message: `This session is limited to ${plannedEnds} ends.`,
    });
    return;
  }

  const requestedArrows = Array.isArray(req.body.arrows)
    ? req.body.arrows
    : [];

  const arrowsPerEnd = Number(session.arrowsPerEnd ?? 6);

  if (requestedArrows.length > arrowsPerEnd) {
    res.status(400).json({
      message: `An end can contain no more than ${arrowsPerEnd} arrows.`,
    });
    return;
  }

  const arrows = requestedArrows.map(
    (arrow: any, index: number) => ({
      id: randomUUID(),

      arrowNumber: Number(
        arrow.arrowNumber ?? index + 1
      ),

      x: Number(arrow.x ?? 0),
      y: Number(arrow.y ?? 0),
      score: Number(arrow.score ?? 0),

      detectionMethod:
        arrow.detectionMethod ?? 'manual',

      isX: arrow.isX === true,
      coordinatesRecorded: arrow.coordinatesRecorded ?? false,
      confidence: arrow.confidence ?? undefined,
    })
  );

  const end = {
    id: randomUUID(),

    endNumber: Number(
      req.body.endNumber ?? session.ends.length + 1
    ),
    roundNumber:
      Number.isInteger(req.body.roundNumber)
        ? Number(req.body.roundNumber)
        : undefined,

    totalScore: arrows.reduce(
      (sum: number, arrow: any) =>
        sum + Number(arrow.score ?? 0),
      0
    ),

    arrows,
  };

  session.ends.push(end);

  writeStore(store);

  res.status(201).json(end);
});

// ==========================================
// GEMMA 4 COMPUTER VISION
// ==========================================

async function analyzeImageWithGemma(image: Buffer, prompt: string): Promise<unknown> {
  const response = await fetch(
    process.env.OLLAMA_URL ?? 'http://localhost:11434/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
      model: process.env.OLLAMA_MODEL ?? 'gemma4:e2b',
      stream: false,
      format: 'json',
      options: {
        temperature: 0,
        num_ctx: 8192,
        num_predict: 8192,
      },
      messages: [{
        role: 'user',
        content: prompt,
        images: [image.toString('base64')],
      }],
    }),
    }
  );

  if (!response.ok) {
    throw new Error(`Ollama returned status ${response.status}`);
  }

  const result = await response.json();
  const content = result.message?.content;
  if (typeof content !== 'string') {
    throw new Error('Invalid Ollama response.');
  }

  return JSON.parse(content);
}

async function analyzeImageWithRfdetr(
  image: Buffer,
  mimeType: string,
): Promise<unknown> {
  const serviceUrl = process.env.RFDETR_SERVICE_URL;
  if (!serviceUrl) {
    throw new Error('RFDETR_SERVICE_URL is not configured.');
  }

  const formData = new FormData();
  formData.append(
    'image',
    new Blob([new Uint8Array(image)], { type: mimeType }),
    'target-image',
  );

  const response = await fetch(serviceUrl, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    throw new Error(`RF-DETR service returned status ${response.status}.`);
  }

  return response.json();
}

app.post(
  '/api/ai/vision',
  upload.single('image'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({
          message: 'No image was uploaded.',
        });
        return;
      }

      const rfdetrServiceUrl = process.env.RFDETR_SERVICE_URL;
      if (rfdetrServiceUrl) {
        const detectorPayload = await analyzeImageWithRfdetr(
          req.file.buffer,
          req.file.mimetype,
        );
        const detectedTarget = getDetectedTargetBox(detectorPayload);
        const targetBoxDescription = detectedTarget
          ? `RF-DETR localized the complete target paper inside image-pixel box ${JSON.stringify(detectedTarget.box)}.`
          : 'RF-DETR did not return a target-paper box.';
        const targetPayload = await analyzeImageWithGemma(
          req.file.buffer,
          `
Analyze this photograph of an archery target.

Return ONLY valid JSON with this exact structure:
{
  "center": { "x": 0, "y": 0 },
  "radius": 0
}

${targetBoxDescription}
Locate the center of the outer scoring-face rings within the target paper, not the center of the photograph or arrow group.
Estimate the radius in pixels from that center to the outer scoring-face edge.
Return coordinates in the original image's pixel coordinate system. Do not identify arrows.
`,
        );
        res.json(combineVisionDetections(targetPayload, detectorPayload));
        return;
      }

      const parsed = await analyzeImageWithGemma(
        req.file.buffer,
        `
Analyze this photograph of an archery target.

Return ONLY valid JSON with this exact structure:

{
  "target": {
    "center": {
      "x": 0,
      "y": 0
    },
    "radius": 0
  },
  "arrows": [
    {
      "x": 0,
      "y": 0,
      "confidence": 0.0
    }
  ]
}

Instructions:
- First locate the actual center of the yellow/gold scoring rings. This is the center of the target face, not the center of the photograph or the arrow group.
- Map the visible concentric scoring rings by their colors before locating arrow impacts.
- Estimate the target-face radius from the yellow-ring center to the outer scoring-face edge.
- Identify each distinct arrow impact point in image pixel coordinates.
- Estimate target radius in pixels.
- Return the yellow-ring center, radius, and impact coordinates in image pixel coordinates so impacts can be plotted on a clean target.
- Confidence must be between 0 and 1.
- Do not invent arrows that cannot be identified.
- Do not estimate arrow scores or ring colors. The application calculates scores from the detected positions.
- Return an empty arrows array if no arrows can be identified.
`,
      );

      const detection = validateVisionDetection(parsed);

      res.json(detection);
    } catch (error) {
      console.error('Vision analysis failed:', error);

      res.status(500).json({
        message: 'Vision analysis failed.',
      });
    }
  }
);

app.post(
  '/api/ai/scorecard',
  upload.single('image'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ message: 'No scorecard image was uploaded.' });
        return;
      }

      const parsed = await analyzeImageWithGemma(
        req.file.buffer,
        `
Read this completed archery scorecard from a photo or screenshot.

You are the scorecard data extraction system for ARXFORM, an archery performance platform.
Your ONLY job is to accurately read and transcribe individual arrow scores.

Read every page. Identify every round and every end within each round.
Each end may contain a different number of arrows.
Read individual arrow values from the numbered columns from left to right.
Treat X as score 10 and preserve isX=true. Treat M as score 0. Preserve numeric values.
Do not read or output Sum or Total columns. Never use cumulative totals as arrow scores.
Do not calculate or guess arrow scores. Do not invent missing or unreadable values.
For unreadable arrow values, use null and set confidence low.
Do not mistake round totals, cumulative totals, X counts, or 10 counts for arrow scores.
Keep rounds separate and do not combine ends from different rounds.
ARXFORM will calculate end sums, round totals, cumulative totals, and overall totals.



REQUIRED JSON STRUCTURE:

You MUST include ALL six top-level fields in every response.

1. date:
   - Use YYYY-MM-DD if the exact shooting date is known.
   - Otherwise return null.
   - Do not use event date ranges.

2. distance:
   - Return the numeric distance if explicitly visible.
   - Otherwise return null.

3. targetSize:
   - Return the target size if explicitly visible.
   - Otherwise return null.

4. targetType:
   - Return the target type if explicitly visible.
   - Otherwise return null.

5. arrowsPerEnd:
   - Return the number of arrow columns in each end.
   - For six numbered arrow columns, return 6.

6. ends:
   - Return every end from every round.
   - Each end must contain:
     - roundNumber
     - endNumber
     - arrows

EACH ARROW MUST CONTAIN:
- score: integer from 0 to 10, or null if unreadable.
- isX: true if the original score is X, otherwise false.
- confidence: decimal between 0 and 1.

Only extract scores from the individual arrow columns.
Ignore all end sums, running totals, and other non-arrow columns, regardless of their values.
Never interpret a number greater than 10 as an arrow score.
If an end row contains 7 values, the 1st value is the end number, so omit it from arrow extraction.
If a value is greater than 10, it is the end total, omit it from the arrow extraction.

IMPORTANT:
- Never omit required JSON fields.
- Use null for unknown information.
- Never invent scores.
- Preserve round numbers and end numbers.
- Return valid JSON only.


Return ONLY valid JSON with exactly this structure:
{
  "date": null,
  "distance": null,
  "targetSize": null,
  "targetType": null,
  "arrowsPerEnd": null,
  "ends": [
    {
      "roundNumber": null,
      "endNumber": 1,
      "arrows": [
        {
          "score": null,
          "isX": false,
          "confidence": 0.0
        }
      ]
    }
  ]
}

- Extract only visible information. Use null for unreadable or absent metadata and arrow scores.
- Return one object per scored end. Preserve left-to-right arrow order. Omit genuinely blank cells.
- Scores are integers from 0 to 10.
- isX is true only when a score is explicitly written X.
- Return roundNumber when identifiable; otherwise null.
- Keep roundNumber and endNumber consistent within each round.
- Do not create rows for blank ends.
- Return no Markdown or text outside the JSON.
`
      );
      console.log("RAW SCORECARD EXTRACTION:", JSON.stringify(parsed, null, 2));
      res.json(validateScorecardExtraction(parsed));
    } catch (error) {
      console.error('Scorecard reading failed:', error);
      res.status(500).json({ message: 'Scorecard reading failed.' });
    }
  }
);

// ==========================================
// AI SESSION ANALYSIS
// ==========================================

app.post('/api/ai/analysis', (req, res) => {
  try {
    const parsed = validateAiInsight(
      req.body ?? buildFallbackAiInsight()
    );

    res.json(parsed);
  } catch {
    res.json(buildFallbackAiInsight());
  }
});

// ==========================================
// ERROR HANDLING
// ==========================================

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('API error:', error.message);

  if (error.message === 'Unsupported image format.') {
    res.status(415).json({ message: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
    return;
  }

  res.status(error instanceof multer.MulterError ? 400 : 500).json({
    message: error instanceof multer.MulterError
      ? 'Uploaded file exceeds the request limit or could not be processed.'
      : 'Request could not be processed.',
  });
});

// ==========================================
// START SERVER
// ==========================================

app.listen(port, () => {
  console.log(
    `ARXFORM API running at http://localhost:${port}`
  );
});
