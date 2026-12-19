import { describe, expect, it } from 'vitest';
import type { SessionRecord } from './types';
import { getQuickStats, isIndoorSession } from './statistics';

function makeSession(
  distance: number,
  arrowsPerEnd: number,
  rounds: Array<{ roundNumber: number; arrowScore: number }>,
): SessionRecord {
  const endsPerRound = arrowsPerEnd === 3 ? 10 : 6;
  const ends = rounds.flatMap(({ roundNumber, arrowScore }) => (
    Array.from({ length: endsPerRound }, (_, endIndex) => {
      const arrows = Array.from({ length: arrowsPerEnd }, (_, arrowIndex) => ({
        id: `${roundNumber}-${endIndex}-${arrowIndex}`,
        arrowNumber: arrowIndex + 1,
        x: 0.5,
        y: 0.5,
        score: arrowScore,
        detectionMethod: 'manual' as const,
      }));

      return {
        id: `${roundNumber}-${endIndex}`,
        endNumber: endIndex + 1,
        roundNumber,
        totalScore: arrowsPerEnd * arrowScore,
        arrows,
      };
    })
  ));

  return {
    id: `${distance}-${arrowsPerEnd}`,
    date: '2026-01-01',
    distance,
    targetSize: distance <= 30 ? '40 cm' : '122 cm',
    targetType: distance <= 30 ? 'Indoor JOAD' : 'Outdoor 720',
    bowDivision: 'Barebow',
    sessionType: 'Tournament',
    arrowsPerEnd,
    plannedEnds: ends.length,
    notes: '',
    weatherInfo: '',
    equipmentConfig: '',
    ends,
  };
}

describe('quick statistics', () => {
  it('groups round and end personal bests by distance and target face', () => {
    const stats = getQuickStats([
      makeSession(50, 6, [
        { roundNumber: 1, arrowScore: 10 },
        { roundNumber: 2, arrowScore: 9 },
      ]),
      makeSession(18, 3, [
        { roundNumber: 1, arrowScore: 9 },
        { roundNumber: 2, arrowScore: 10 },
      ]),
    ]);
    const outdoor = stats.distanceCategories.find((category) => category.distance === 50);
    const indoor = stats.distanceCategories.find((category) => category.distance === 18);

    expect(outdoor?.bestRound).toMatchObject({ score: 360, maximum: 360 });
    expect(outdoor?.bestTwoRound).toMatchObject({ score: 684, maximum: 720 });
    expect(outdoor?.bestEnd).toMatchObject({ score: 60, maximum: 60 });
    expect(indoor?.bestRound).toMatchObject({ score: 300, maximum: 300 });
    expect(indoor?.bestTwoRound).toMatchObject({ score: 570, maximum: 600 });
    expect(indoor?.bestEnd).toMatchObject({ score: 30, maximum: 30 });
    expect(stats.careerPoints).toBe(684 + 570);
    expect(stats.careerArrows).toBe(12 * 6 + 20 * 3);
  });

  it('counts both 9s and 10s as bullseyes', () => {
    const session = makeSession(18, 3, []);
    session.ends = [{
      id: 'test-end',
      endNumber: 1,
      totalScore: 28,
      arrows: [9, 10, 9].map((score, index) => ({
        id: `test-arrow-${index}`,
        arrowNumber: index + 1,
        x: 0.5,
        y: 0.5,
        score,
        detectionMethod: 'manual',
        isX: false,
        coordinatesRecorded: false,
      })),
    }];

    expect(getQuickStats([session]).totalBullseyes).toBe(3);
  });

  it('creates a separate category for every distinct distance and target face combination', () => {
    const thirtyMeterSession = makeSession(30, 6, [{ roundNumber: 1, arrowScore: 8 }]);
    const sameCategorySession = makeSession(30, 6, [{ roundNumber: 1, arrowScore: 9 }]);
    const differentFaceSession = { ...makeSession(30, 6, [{ roundNumber: 1, arrowScore: 10 }]), targetSize: '80 cm' };
    const stats = getQuickStats([thirtyMeterSession, sameCategorySession, differentFaceSession]);
    const fortyCmCategory = stats.distanceCategories.find((category) => category.targetSize === '40 cm');
    const eightyCmCategory = stats.distanceCategories.find((category) => category.targetSize === '80 cm');

    expect(stats.distanceCategories).toHaveLength(2);
    expect(fortyCmCategory?.bestRound).toMatchObject({ score: 324, maximum: 360 });
    expect(eightyCmCategory?.bestRound).toMatchObject({ score: 360, maximum: 360 });
    expect(isIndoorSession(thirtyMeterSession)).toBe(false);
    expect(isIndoorSession(makeSession(18, 3, [{ roundNumber: 1, arrowScore: 10 }]))).toBe(true);
  });
});
