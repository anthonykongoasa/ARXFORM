import { describe, expect, it } from 'vitest';
import type { SessionRecord } from './types';
import { buildPrintableScorecardPages, summarizePrintableScorecardRounds } from './scorecard';

describe('printable scorecard rows', () => {
  it('keeps at most two complete rounds on each page when end numbers restart', () => {
    const session: SessionRecord = {
      id: 'session',
      date: '2026-07-25T12:00:00.000Z',
      distance: 50,
      targetSize: '122 cm',
      targetType: 'Outdoor round',
      bowDivision: 'Recurve',
      sessionType: 'Tournament',
      arrowsPerEnd: 6,
      plannedEnds: 24,
      notes: '',
      weatherInfo: '',
      equipmentConfig: '',
      ends: Array.from({ length: 24 }, (_, index) => {
        const endNumber = (index % 6) + 1;
        const roundNumber = Math.floor(index / 6) + 1;
        return {
          id: `end-${index}`,
          endNumber,
          roundNumber,
          totalScore: 34,
          arrows: [
            { id: `arrow-${index}-1`, arrowNumber: 1, x: 0, y: 0, score: 10, detectionMethod: 'ai', isX: true },
            { id: `arrow-${index}-2`, arrowNumber: 2, x: 0, y: 0, score: 10, detectionMethod: 'ai' },
            { id: `arrow-${index}-3`, arrowNumber: 3, x: 0, y: 0, score: 9, detectionMethod: 'ai' },
            { id: `arrow-${index}-4`, arrowNumber: 4, x: 0, y: 0, score: 5, detectionMethod: 'ai' },
            { id: `arrow-${index}-5`, arrowNumber: 5, x: 0, y: 0, score: 0, detectionMethod: 'ai' },
            { id: `arrow-${index}-6`, arrowNumber: 6, x: 0, y: 0, score: 0, detectionMethod: 'ai' },
          ],
        };
      }),
    };

    const pages = buildPrintableScorecardPages(session);

    expect(pages).toHaveLength(2);
    expect(pages.every((page) => page.length <= 2)).toBe(true);
    expect(pages[0][0].ends).toHaveLength(6);
    expect(pages[0][0].ends[0]?.endNumber).toBe(1);
    expect(pages[0][0].totalScore).toBe(204);
    expect(pages[0][0].tens).toBe(12);
    expect(pages[0][0].xs).toBe(6);
    expect(pages[0][0].nines).toBe(6);
    expect(pages[0][1].roundNumber).toBe(2);
    expect(pages[1][1].roundNumber).toBe(4);
    expect(pages[1][1].totalScore).toBe(204);

    expect(summarizePrintableScorecardRounds(pages[0])).toEqual({
      totalScore: 408,
      tens: 24,
      xs: 12,
      nines: 12,
    });
    expect(summarizePrintableScorecardRounds([...pages[0], ...pages[1]])).toEqual({
      totalScore: 816,
      tens: 48,
      xs: 24,
      nines: 24,
    });
  });

  it('uses ten ends per round for indoor three-arrow sessions', () => {
    const session: SessionRecord = {
      id: 'indoor-session',
      date: '2026-12-20T12:00:00.000Z',
      distance: 18,
      targetSize: '40 cm',
      targetType: 'Indoor',
      bowDivision: 'Recurve',
      sessionType: 'Practice',
      arrowsPerEnd: 3,
      plannedEnds: 20,
      notes: '',
      weatherInfo: '',
      equipmentConfig: '',
      ends: [],
    };

    const pages = buildPrintableScorecardPages(session);

    expect(pages).toHaveLength(1);
    expect(pages[0]).toHaveLength(2);
    expect(pages[0][0].ends).toHaveLength(10);
    expect(pages[0][1].roundNumber).toBe(2);
  });
});
