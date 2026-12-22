import type { ArrowRecord, SessionRecord } from './types';

export type SessionEndProgress = {
  completedEnds: number;
  currentEndNumber: number;
  isComplete: boolean;
  currentEndArrowCount: number;
  currentEndScore: number;
  runningTotal: number;
  arrowCount: number;
  arrowCapacity: number;
  averageArrowScore: number;
  maxPossibleScore: number;
  lastEndArrowCount: number;
  lastEndScore: number;
};

export function combineCurrentEndArrows(
  manualArrows: ArrowRecord[],
  detectedArrows: ArrowRecord[] | null,
): ArrowRecord[] {
  return [...manualArrows, ...(detectedArrows ?? [])];
}

export function getEndArrowCountWarning(
  detectedArrowCount: number | null,
  currentArrowCount: number,
  expectedArrowCount: number,
): string | null {
  if (currentArrowCount > expectedArrowCount) {
    return `⚠ This end has ${currentArrowCount} arrows, more than the expected ${expectedArrowCount}. Delete extras before saving.`;
  }
  if (detectedArrowCount !== null && detectedArrowCount !== expectedArrowCount) {
    return `⚠ Detected ${detectedArrowCount} of ${expectedArrowCount} expected arrows. Check the photo and adjust the arrows before saving.`;
  }
  if (currentArrowCount < expectedArrowCount) {
    return `⚠ ${currentArrowCount} of ${expectedArrowCount} arrows are accounted for. Add arrows or place a miss (*) before saving.`;
  }
  return null;
}

export function getSessionEndProgress(
  session: SessionRecord,
  currentArrows: ArrowRecord[],
  arrowsPerEnd = session.arrowsPerEnd ?? 6,
): SessionEndProgress {
  const completedEnds = session.ends.length;
  const completedArrowCount = session.ends.reduce(
    (total, end) => total + end.arrows.length,
    0,
  );
  const completedScore = session.ends.reduce(
    (total, end) => total + end.totalScore,
    0,
  );
  const currentEndScore = currentArrows.reduce(
    (total, arrow) => total + arrow.score,
    0,
  );
  const arrowCount = completedArrowCount + currentArrows.length;
  const arrowCapacity = session.plannedEnds * arrowsPerEnd;
  const isComplete = completedEnds >= session.plannedEnds;
  const lastEnd = session.ends[completedEnds - 1];

  return {
    completedEnds,
    currentEndNumber: Math.min(completedEnds + 1, session.plannedEnds),
    isComplete,
    currentEndArrowCount: currentArrows.length,
    currentEndScore,
    runningTotal: completedScore + currentEndScore,
    arrowCount,
    arrowCapacity,
    averageArrowScore: arrowCount
      ? (completedScore + currentEndScore) / arrowCount
      : 0,
    maxPossibleScore: arrowCapacity * 10,
    lastEndArrowCount: lastEnd?.arrows.length ?? 0,
    lastEndScore: lastEnd?.totalScore ?? 0,
  };
}
