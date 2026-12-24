import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SessionRecord } from '../lib/types';
import HomeScreen from './HomeScreen';

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: 'session-1',
    date: '2026-12-22T12:00:00.000Z',
    distance: 50,
    targetSize: '122 cm',
    targetType: 'WA 122 cm',
    bowDivision: 'Olympic Recurve',
    sessionType: 'Practice',
    arrowsPerEnd: 6,
    plannedEnds: 12,
    notes: '',
    weatherInfo: '',
    equipmentConfig: '',
    ends: [],
    ...overrides,
  };
}

describe('HomeScreen', () => {
  it('offers to set up a first session when the athlete has no history', () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    act(() => {
      root.render(
        <HomeScreen
          sessions={[]}
          onStartSession={() => {}}
          onContinueSession={() => {}}
          onViewHistory={() => {}}
          onAnalyzeSession={() => {}}
        />,
      );
    });

    expect(container.textContent).toContain('Your training history starts here');
    expect(container.textContent).toContain('Start a training session');

    act(() => root.unmount());
  });

  it('lets the athlete resume the most recent unfinished session', () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    let continuedSessionId = '';
    act(() => {
      root.render(
        <HomeScreen
          sessions={[
            makeSession({ id: 'older-session', date: '2026-12-20T12:00:00.000Z' }),
            makeSession({ id: 'active-session', date: '2026-12-22T12:00:00.000Z' }),
          ]}
          onStartSession={() => {}}
          onContinueSession={(sessionId) => { continuedSessionId = sessionId; }}
          onViewHistory={() => {}}
          onAnalyzeSession={() => {}}
        />,
      );
    });

    const continueButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Continue session'));
    expect(continueButton).toBeDefined();
    act(() => continueButton?.click());
    expect(continuedSessionId).toBe('active-session');

    act(() => root.unmount());
  });
});
