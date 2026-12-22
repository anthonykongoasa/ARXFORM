import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import type { ArrowRecord } from '../lib/types';
import TargetEditor from './TargetEditor';

const initialArrows: ArrowRecord[] = [
  {
    id: 'arrow-1',
    arrowNumber: 1,
    x: 0,
    y: 0,
    score: 10,
    detectionMethod: 'manual',
  },
  {
    id: 'arrow-2',
    arrowNumber: 2,
    x: 0.2,
    y: 0,
    score: 9,
    detectionMethod: 'manual',
  },
];

function TargetEditorHarness() {
  const [arrows, setArrows] = useState(initialArrows);
  const [selectedArrowIds, setSelectedArrowIds] = useState<string[]>([]);

  return (
    <TargetEditor
      arrows={arrows}
      setArrows={setArrows}
      selectedArrowIds={selectedArrowIds}
      setSelectedArrowIds={setSelectedArrowIds}
      arrowsPerEnd={6}
    />
  );
}

describe('TargetEditor multi-selection', () => {
  it('moves all selected arrows together by dragging one marker', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<TargetEditorHarness />));
    const svg = container.querySelector('svg');
    const groups = container.querySelectorAll<SVGGElement>('g.arrow');
    expect(svg).not.toBeNull();
    expect(groups).toHaveLength(2);
    if (!svg || !groups[0]) throw new Error('Target editor did not render.');

    Object.defineProperty(svg, 'getBoundingClientRect', {
      value: () => ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 300,
        bottom: 300,
        width: 300,
        height: 300,
        toJSON: () => ({}),
      }),
    });

    act(() => {
      container.querySelector<HTMLButtonElement>('button')?.click();
    });
    act(() => {
      groups[0].dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        clientX: 150,
        clientY: 150,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 180,
        clientY: 150,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    const movedGroups = container.querySelectorAll<SVGGElement>('g.arrow');
    const firstX = Number(movedGroups[0]?.getAttribute('transform')?.match(/translate\(([^,]+)/)?.[1]);
    const secondX = Number(movedGroups[1]?.getAttribute('transform')?.match(/translate\(([^,]+)/)?.[1]);
    expect(firstX).toBeCloseTo(180);
    expect(secondX).toBeCloseTo(208);

    act(() => root.unmount());
    container.remove();
  });

  it('deletes the full selection from the touch-friendly delete button', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<TargetEditorHarness />));
    const buttons = container.querySelectorAll<HTMLButtonElement>('button');
    const selectAll = [...buttons].find((button) => button.textContent === 'Select all');
    const deleteSelected = [...buttons].find((button) => button.textContent === 'Delete selected');
    expect(selectAll).toBeDefined();
    expect(deleteSelected).toBeDefined();
    if (!selectAll || !deleteSelected) throw new Error('Selection controls did not render.');

    act(() => selectAll.click());
    expect(deleteSelected.textContent).toBe('Delete selected (2)');
    act(() => deleteSelected.click());
    expect(container.querySelectorAll('g.arrow')).toHaveLength(0);

    act(() => root.unmount());
    container.remove();
  });
});
