import type { ArrowRecord, EndRecord, SessionRecord, SessionSummary } from './types';

export type QuickStatsRecord = {
  score: number;
  maximum: number;
  detail: string;
};

export type QuickStatsSummary = {
  careerPoints: number;
  careerArrows: number;
  totalBullseyes: number;
  distanceCategories: Array<{
    distance: number;
    targetSize: string;
    bestRound: QuickStatsRecord | null;
    bestTwoRound: QuickStatsRecord | null;
    bestEnd: QuickStatsRecord | null;
    roundMaximum: number;
    twoRoundMaximum: number;
    endMaximum: number;
  }>;
};

export function isIndoorSession(session: SessionRecord): boolean {
  return session.distance <= 30 && (session.arrowsPerEnd ?? 6) === 3;
}

function getBestRecord<T extends QuickStatsRecord>(records: T[]): T | null {
  return records.reduce<T | null>((best, record) => (
    !best || record.score / record.maximum > best.score / best.maximum ? record : best
  ), null);
}

function getCompletedRounds(session: SessionRecord) {
  const arrowsPerEnd = session.arrowsPerEnd ?? 6;
  const endsPerRound = arrowsPerEnd === 3 ? 10 : 6;
  const roundForEnd = (end: EndRecord) => (
    end.roundNumber ?? Math.floor((end.endNumber - 1) / endsPerRound) + 1
  );
  const endsByRound = new Map<number, EndRecord[]>();

  for (const end of session.ends) {
    const roundNumber = roundForEnd(end);
    endsByRound.set(roundNumber, [...(endsByRound.get(roundNumber) ?? []), end]);
  }

  return [...endsByRound.entries()]
    .sort(([first], [second]) => first - second)
    .flatMap(([roundNumber, ends]) => (
      ends.length === endsPerRound && ends.every((end) => end.arrows.length === arrowsPerEnd)
        ? [{
          roundNumber,
          score: ends.reduce((total, end) => total + end.totalScore, 0),
          maximum: endsPerRound * arrowsPerEnd * 10,
        }]
        : []
    ));
}

function getPairedRoundRecords(session: SessionRecord): QuickStatsRecord[] {
  const rounds = getCompletedRounds(session);
  const records: QuickStatsRecord[] = [];

  for (let index = 0; index < rounds.length - 1; index += 1) {
    const first = rounds[index];
    const second = rounds[index + 1];
    if (first.roundNumber % 2 !== 1 || second.roundNumber !== first.roundNumber + 1) continue;

    records.push({
      score: first.score + second.score,
      maximum: first.maximum + second.maximum,
      detail: `${session.targetType} · Rounds ${first.roundNumber}–${second.roundNumber}`,
    });
    index += 1;
  }

  return records;
}

function getCompletedEndRecords(session: SessionRecord): QuickStatsRecord[] {
  const arrowsPerEnd = session.arrowsPerEnd ?? 6;
  return session.ends
    .filter((end) => end.arrows.length === arrowsPerEnd)
    .map((end) => ({
      score: end.totalScore,
      maximum: arrowsPerEnd * 10,
      detail: `${session.targetType} · End ${end.endNumber}`,
    }));
}

function normalizeTargetSize(targetSize: string): string {
  return targetSize.trim().replace(/\s+/g, ' ').replace(/(\d)\s+(cm|mm|in)\b/i, '$1$2').toLowerCase();
}

export function getQuickStats(sessions: SessionRecord[]): QuickStatsSummary {
  const allArrows = sessions.flatMap((session) => session.ends.flatMap((end) => end.arrows));
  const categoryKeys = [...new Set(sessions.map((session) => (
    `${session.distance}|${normalizeTargetSize(session.targetSize)}`
  )))];

  return {
    careerPoints: sessions.reduce(
      (total, session) => total + session.ends.reduce((sessionTotal, end) => sessionTotal + end.totalScore, 0),
      0,
    ),
    careerArrows: allArrows.length,
    totalBullseyes: allArrows.filter((arrow) => arrow.score >= 9).length,
    distanceCategories: categoryKeys.map((key) => {
      const [distanceText, targetSizeKey] = key.split('|');
      const distance = Number(distanceText);
      const categorySessions = sessions.filter((session) => (
        session.distance === distance
        && normalizeTargetSize(session.targetSize) === targetSizeKey
      ));
      const roundRecords = categorySessions.flatMap((session) => (
        getCompletedRounds(session).map((round) => ({
          score: round.score,
          maximum: round.maximum,
          detail: `${session.targetType} · Round ${round.roundNumber}`,
        }))
      ));
      const twoRoundRecords = categorySessions.flatMap(getPairedRoundRecords);
      const endRecords = categorySessions.flatMap(getCompletedEndRecords);
      const arrowsPerEnd = categorySessions[0]?.arrowsPerEnd ?? 6;
      const endsPerRound = arrowsPerEnd === 3 ? 10 : 6;

      return {
        distance,
        targetSize: categorySessions[0]?.targetSize ?? 'Unspecified',
        bestRound: getBestRecord(roundRecords),
        bestTwoRound: getBestRecord(twoRoundRecords),
        bestEnd: getBestRecord(endRecords),
        roundMaximum: endsPerRound * arrowsPerEnd * 10,
        twoRoundMaximum: endsPerRound * arrowsPerEnd * 20,
        endMaximum: arrowsPerEnd * 10,
      };
    }).sort((a, b) => a.distance - b.distance || a.targetSize.localeCompare(b.targetSize)),
  };
}

export function getAllArrows(session: SessionRecord): ArrowRecord[] {
  return session.ends.flatMap((end) => end.arrows);
}

export function getScoreDistribution(arrows: ArrowRecord[]): Record<string, number> {
  const distribution: Record<string, number> = { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0, '9': 0, '10': 0 };

  for (const arrow of arrows) {
    const score = Math.max(0, Math.min(10, arrow.score));
    distribution[String(score)] += 1;
  }

  return distribution;
}

export function calculateCentroid(arrows: ArrowRecord[]): { x: number; y: number } {
  const positionedArrows = arrows.filter((arrow) => arrow.coordinatesRecorded !== false);
  if (positionedArrows.length === 0) return { x: 0, y: 0 };

  const xTotal = positionedArrows.reduce((total, arrow) => total + arrow.x, 0);
  const yTotal = positionedArrows.reduce((total, arrow) => total + arrow.y, 0);

  return {
    x: xTotal / positionedArrows.length,
    y: yTotal / positionedArrows.length,
  };
}

export function calculateGroupSize(arrows: ArrowRecord[]): number {
  const positionedArrows = arrows.filter((arrow) => arrow.coordinatesRecorded !== false);
  if (positionedArrows.length < 2) return 0;
  const centroid = calculateCentroid(positionedArrows);
  const distances = positionedArrows.map((arrow) => Math.hypot(arrow.x - centroid.x, arrow.y - centroid.y));
  return distances.reduce((total, value) => total + value, 0) / distances.length;
}

export function calculateExtremeSpread(arrows: ArrowRecord[]): number {
  const positionedArrows = arrows.filter((arrow) => arrow.coordinatesRecorded !== false);
  if (positionedArrows.length < 2) return 0;
  const distances = positionedArrows.map((arrow) => Math.hypot(arrow.x, arrow.y));
  return Math.max(...distances) - Math.min(...distances);
}

export function calculateHorizontalDeviation(arrows: ArrowRecord[]): number {
  if (!arrows.some((arrow) => arrow.coordinatesRecorded !== false)) return 0;
  const centroid = calculateCentroid(arrows);
  return Math.abs(centroid.x);
}

export function calculateVerticalDeviation(arrows: ArrowRecord[]): number {
  if (!arrows.some((arrow) => arrow.coordinatesRecorded !== false)) return 0;
  const centroid = calculateCentroid(arrows);
  return Math.abs(centroid.y);
}

export function calculateRadialDistance(arrows: ArrowRecord[]): number {
  if (!arrows.some((arrow) => arrow.coordinatesRecorded !== false)) return 0;
  const centroid = calculateCentroid(arrows);
  return Math.hypot(centroid.x, centroid.y);
}

export function calculateStandardDeviation(arrows: ArrowRecord[]): number {
  if (arrows.length === 0) return 0;
  const scores = arrows.map((arrow) => arrow.score);
  const average = scores.reduce((total, score) => total + score, 0) / scores.length;
  const variance = scores.reduce((total, score) => total + (score - average) ** 2, 0) / scores.length;
  return Math.sqrt(variance);
}

export function calculateLeftRightBias(arrows: ArrowRecord[]): number {
  const xValues = arrows.filter((arrow) => arrow.coordinatesRecorded !== false).map((arrow) => arrow.x);
  if (xValues.length === 0) return 0;
  return xValues.reduce((total, value) => total + value, 0) / xValues.length;
}

export function calculateHighLowBias(arrows: ArrowRecord[]): number {
  const yValues = arrows.filter((arrow) => arrow.coordinatesRecorded !== false).map((arrow) => arrow.y);
  if (yValues.length === 0) return 0;
  return yValues.reduce((total, value) => total + value, 0) / yValues.length;
}

export function summarizeSession(session: SessionRecord): SessionSummary {
  const arrows = getAllArrows(session);
  const ends = session.ends;
  const totalScore = ends.reduce((total, end) => total + end.totalScore, 0);
  const averageArrowScore = arrows.length ? totalScore / arrows.length : 0;
  const averageEndScore = ends.length ? totalScore / ends.length : 0;
  const scoreDistribution = getScoreDistribution(arrows);
  const centroid = calculateCentroid(arrows);
  const groupSize = calculateGroupSize(arrows);

  const firstHalf = ends.slice(0, Math.ceil(ends.length / 2));
  const secondHalf = ends.slice(Math.ceil(ends.length / 2));
  const firstHalfScore = firstHalf.reduce((total, end) => total + end.totalScore, 0);
  const secondHalfScore = secondHalf.reduce((total, end) => total + end.totalScore, 0);

  const numericConsistency = ends.length > 1
    ? ends.reduce((total, end) => total + Math.abs(end.totalScore - averageEndScore), 0) / ends.length
    : 0;

  return {
    totalScore,
    averageArrowScore,
    averageEndScore,
    scoreDistribution,
    groupCentroid: centroid,
    horizontalDeviation: calculateHorizontalDeviation(arrows),
    verticalDeviation: calculateVerticalDeviation(arrows),
    radialDistance: calculateRadialDistance(arrows),
    groupSize,
    extremeSpread: calculateExtremeSpread(arrows),
    standardDeviation: calculateStandardDeviation(arrows),
    leftRightBias: calculateLeftRightBias(arrows),
    highLowBias: calculateHighLowBias(arrows),
    firstHalfPerformance: firstHalf.length ? firstHalfScore / firstHalf.length : 0,
    secondHalfPerformance: secondHalf.length ? secondHalfScore / secondHalf.length : 0,
    endConsistency: numericConsistency,
  };
}

export function buildTrendAnalysis(session: SessionRecord, previous: SessionRecord[]): { label: string; details: string[] } {
  const summary = summarizeSession(session);
  const previousSummaries = previous.map((entry) => summarizeSession(entry));

  const details: string[] = [];
  const avg = previousSummaries.reduce((total, current) => total + current.averageArrowScore, 0) / Math.max(previousSummaries.length, 1);

  if (summary.averageArrowScore > avg + 0.3) {
    details.push(`Your average arrow score is above your recent baseline by ${Math.abs(summary.averageArrowScore - avg).toFixed(1)} points.`);
  }
  if (summary.groupSize > 0 && previousSummaries.some((entry) => entry.groupSize > summary.groupSize)) {
    details.push('Your group size is tighter than several recent sessions.');
  }
  if (Math.abs(summary.leftRightBias) > 0.08) {
    details.push(`Your group is biased ${summary.leftRightBias < 0 ? 'left' : 'right'} of center in the current session.`);
  }

  return {
    label: `${session.sessionType} session at ${session.distance}m`,
    details,
  };
}

export function sortSessionsByDate(sessions: SessionRecord[]): SessionRecord[] {
  return [...sessions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}
