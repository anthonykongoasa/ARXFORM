import { describe, expect, it } from 'vitest';
import type { ArrowRecord, SessionRecord } from './types';
import {
  combineCurrentEndArrows,
  getEndArrowCountWarning,
  getSessionEndProgress,
} from './sessionProgress';

const session: SessionRecord = {
  id: 'session-1',
  date: '2026-12-22T00:00:00.000Z',
  distance: 50,
  targetSize: '122 cm',
  targetType: 'WA 122 cm',
  bowDivision: 'Recurve',
  sessionType: 'Practice',
  arrowsPerEnd: 3,
  plannedEnds: 3,
  notes: '',
  weatherInfo: '',
  equipmentConfig: '',
  ends: [{
    id: 'end-1',
    endNumber: 1,
    arrows: [
      { id: 'saved-1', arrowNumber: 1, x: 0, y: 0, score: 10, detectionMethod: 'manual' },
      { id: 'saved-2', arrowNumber: 2, x: 0.2, y: 0, score: 9, detectionMethod: 'manual' },
    ],
    totalScore: 19,
  }],
};

const currentArrows: ArrowRecord[] = [
  { id: 'current-1', arrowNumber: 1, x: 0, y: 0, score: 8, detectionMethod: 'manual' },
  { id: 'current-2', arrowNumber: 2, x: 0.1, y: 0, score: 7, detectionMethod: 'manual' },
];

describe('session end progress', () => {
  it('warns when the detected count differs from the planned arrows per end', () => {
    expect(getEndArrowCountWarning(4, 4, 6)).toContain('⚠ Detected 4 of 6');
    expect(getEndArrowCountWarning(7, 7, 6)).toContain('⚠ This end has 7 arrows');
    expect(getEndArrowCountWarning(null, 4, 6)).toContain('⚠ 4 of 6 arrows are accounted for');
    expect(getEndArrowCountWarning(6, 6, 6)).toBeNull();
  });

  it('includes detected arrows with manual arrows in the pending end', () => {
    const detectedArrow: ArrowRecord = {
      id: 'detected-1',
      arrowNumber: 3,
      x: 0.3,
      y: 0.1,
      score: 8,
      detectionMethod: 'ai',
      coordinatesRecorded: true,
    };

    expect(combineCurrentEndArrows(currentArrows.slice(0, 1), [detectedArrow])).toEqual([
      currentArrows[0],
      detectedArrow,
    ]);
  });

  it('combines saved and current-end score, arrow count, and average', () => {
    expect(getSessionEndProgress(session, currentArrows)).toMatchObject({
      completedEnds: 1,
      currentEndNumber: 2,
      currentEndArrowCount: 2,
      currentEndScore: 15,
      runningTotal: 34,
      arrowCount: 4,
      arrowCapacity: 9,
      averageArrowScore: 8.5,
      maxPossibleScore: 90,
      isComplete: false,
    });
  });

  it('marks completion only after all planned ends have been saved', () => {
    const completedSession = {
      ...session,
      ends: [
        ...session.ends,
        { id: 'end-2', endNumber: 2, arrows: [], totalScore: 0 },
        { id: 'end-3', endNumber: 3, arrows: [], totalScore: 0 },
      ],
    };

    expect(getSessionEndProgress(completedSession, []).isComplete).toBe(true);
    expect(getSessionEndProgress(completedSession, []).currentEndNumber).toBe(3);
  });

  it('uses the configured arrows-per-end value for the session maximum', () => {
    const sessionWithoutArrowSetting = { ...session, arrowsPerEnd: undefined };
    expect(getSessionEndProgress(sessionWithoutArrowSetting, [], 4).maxPossibleScore).toBe(120);
  });
});
