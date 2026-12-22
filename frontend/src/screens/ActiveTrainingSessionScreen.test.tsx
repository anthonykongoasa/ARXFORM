import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ArrowRecord, SessionRecord } from '../lib/types';
import { combineCurrentEndArrows, getSessionEndProgress } from '../lib/sessionProgress';
import ActiveTrainingSessionScreen from './ActiveTrainingSessionScreen';

const session: SessionRecord = {
  id: 'session-1',
  date: '2026-12-22T00:00:00.000Z',
  distance: 50,
  targetSize: '122 cm',
  targetType: 'WA 122 cm',
  bowDivision: 'Recurve',
  sessionType: 'Practice',
  arrowsPerEnd: 3,
  plannedEnds: 2,
  notes: '',
  weatherInfo: '',
  equipmentConfig: '',
  ends: [],
};

const makeArrows = (count: number): ArrowRecord[] => (
  Array.from({ length: count }, (_, index) => ({
    id: `arrow-${index + 1}`,
    arrowNumber: index + 1,
    x: 0,
    y: 0,
    score: 10,
    detectionMethod: 'manual' as const,
  }))
);

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

function renderScreen(arrows: ArrowRecord[]) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const progress = getSessionEndProgress(session, combineCurrentEndArrows(arrows, null), 3);

  act(() => {
    root.render(
      <ActiveTrainingSessionScreen
        session={session}
        sessions={[]}
        statsCollapsed
        onToggleStats={() => {}}
        arrows={arrows}
        setArrows={() => {}}
        selectedArrowIds={[]}
        setSelectedArrowIds={() => {}}
        arrowsPerEnd={3}
        visionLoading={false}
        progress={progress}
        visionPreview={null}
        visionPhotoUrl={null}
        visionTarget={null}
        visionArrows={[]}
        visionError=""
        onVisionAnalysis={() => {}}
        onVisionTargetChange={() => {}}
        onVisionArrowsChange={() => {}}
        onVisionPreviewChange={() => {}}
        onSaveEnd={() => {}}
        savingEnd={false}
      />,
    );
  });

  return { container, root };
}

describe('active training session arrow accounting', () => {
  it('keeps save disabled and repeats the caution until the end has its planned arrow count', () => {
    const { container, root } = renderScreen(makeArrows(2));
    const saveButton = container.querySelector<HTMLButtonElement>('.end-actions .primary');

    expect(saveButton?.textContent).toBe('Add 1 arrow to continue');
    expect(saveButton?.disabled).toBe(true);
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(2);
    expect(container.textContent).toContain('2 / 3');

    act(() => root.unmount());
    container.remove();
  });

  it('enables save end & next when every planned arrow is accounted for', () => {
    const { container, root } = renderScreen(makeArrows(3));
    const saveButton = container.querySelector<HTMLButtonElement>('.end-actions .primary');

    expect(saveButton?.textContent).toBe('Save end & next');
    expect(saveButton?.disabled).toBe(false);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain('3 / 3');

    act(() => root.unmount());
    container.remove();
  });
});
