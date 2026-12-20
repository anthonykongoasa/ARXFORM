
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
  validateVisionDetection,
} from '../../frontend/src/lib/ai';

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

    ends: Array.isArray(session.ends)
      ? session.ends.map((end: any) => ({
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

          totalScore: Number(end.totalScore ?? 0),

          arrows: Array.isArray(end.arrows)
            ? end.arrows.map((arrow: any) => ({
                id: arrow.id ?? randomUUID(),

                arrowNumber: Number(
                  arrow.arrowNumber ?? 1
                ),

                x: Number(arrow.x ?? 0),
                y: Number(arrow.y ?? 0),
                score: Number(arrow.score ?? 0),

                detectionMethod:
                  arrow.detectionMethod ?? 'manual',

                coordinatesRecorded:
                  arrow.coordinatesRecorded ?? true,

                isX: arrow.isX ?? false,

                confidence:
                  arrow.confidence ?? undefined,
              }))
            : [],
        }))
      : [],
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

  const store = readStore();

  const session = normalizeSession({
    ...req.body,
    plannedEnds,
    date: req.body.date ?? new Date().toISOString(),
    id: randomUUID(),
    ends: [],
  });

  store.sessions.push(session);

  writeStore(store);

  res.status(201).json(session);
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

      confidence: arrow.confidence ?? undefined,
    })
  );

  const end = {
    id: randomUUID(),

    endNumber: Number(
      req.body.endNumber ?? session.ends.length + 1
    ),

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

      const ollamaResponse = await fetch(
        process.env.OLLAMA_URL ??
          'http://localhost:11434/api/chat',
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            model:
              process.env.OLLAMA_MODEL ?? 'gemma4:e2b',

            stream: false,
            format: 'json',

            messages: [
              {
                role: 'user',

                content: `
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

                images: [
                  req.file.buffer.toString('base64'),
                ],
              },
            ],
          }),
        }
      );

      if (!ollamaResponse.ok) {
        throw new Error(
          `Ollama returned status ${ollamaResponse.status}`
        );
      }

      const ollamaData = await ollamaResponse.json();

      const content = ollamaData.message?.content;

      if (typeof content !== 'string') {
        throw new Error('Invalid Ollama response.');
      }

      const parsed = JSON.parse(content);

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

  res.status(error instanceof multer.MulterError ? 400 : 500).json({
    message: 'Request could not be processed.',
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
