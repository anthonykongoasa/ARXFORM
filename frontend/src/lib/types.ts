export type ScoreRing = 10 | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 2 | 1 | 0;

export type DetectionMethod = 'manual' | 'ai';

export type ArrowRecord = {
  id: string;
  arrowNumber: number;
  x: number;
  y: number;
  score: number;
  detectionMethod: DetectionMethod;
  coordinatesRecorded?: boolean;
  isX?: boolean;
  confidence?: number;
};

export type EndRecord = {
  id: string;
  endNumber: number;
  roundNumber?: number;
  dayNumber?: number;
  arrows: ArrowRecord[];
  totalScore: number;
};

export type SessionRecord = {
  id: string;
  date: string;
  distance: number;
  targetSize: string;
  targetType: string;
  bowDivision: string;
  sessionType: string;
  arrowsPerEnd?: number;
  plannedEnds: number;
  notes: string;
  weatherInfo: string;
  equipmentConfig: string;
  ends: EndRecord[];
};

export type SessionDetailsUpdate = Pick<
  SessionRecord,
  'date' | 'distance' | 'targetSize' | 'bowDivision'
>;

export type SessionSummary = {
  totalScore: number;
  averageArrowScore: number;
  averageEndScore: number;
  scoreDistribution: Record<string, number>;
  groupCentroid: { x: number; y: number };
  horizontalDeviation: number;
  verticalDeviation: number;
  radialDistance: number;
  groupSize: number;
  extremeSpread: number;
  standardDeviation: number;
  leftRightBias: number;
  highLowBias: number;
  firstHalfPerformance: number;
  secondHalfPerformance: number;
  endConsistency: number;
};
