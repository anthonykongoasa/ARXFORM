import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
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

const initialPreviewArrows: ArrowRecord[] = [
  {
    id: 'vision-arrow-1',
    arrowNumber: 1,
    x: 0.1,
    y: 0.1,
    score: 9,
    detectionMethod: 'ai',
  },
];

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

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

function PreviewTargetEditorHarness() {
  const [arrows, setArrows] = useState<ArrowRecord[]>([]);
  const [previewArrows, setPreviewArrows] = useState(initialPreviewArrows);
  const [selectedArrowIds, setSelectedArrowIds] = useState<string[]>([]);

  return (
    <TargetEditor
      arrows={arrows}
      previewArrows={previewArrows}
      onPreviewArrowsChange={setPreviewArrows}
      setArrows={setArrows}
      selectedArrowIds={selectedArrowIds}
      setSelectedArrowIds={setSelectedArrowIds}
      arrowsPerEnd={6}
    />
  );
}

describe('TargetEditor arrow editing', () => {
  it('selects and moves only the tapped arrow', () => {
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
    expect(secondX).toBeCloseTo(178);
    expect(movedGroups[0]?.classList.contains('selected')).toBe(true);

    act(() => root.unmount());
    container.remove();
  });

  it('shows a delete action for the tapped arrow and deletes only that arrow', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<TargetEditorHarness />));
    const firstArrow = container.querySelector<SVGGElement>('g.arrow');
    expect(firstArrow).not.toBeNull();
    if (!firstArrow) throw new Error('Arrow marker did not render.');

    act(() => firstArrow.dispatchEvent(new MouseEvent('pointerdown', {
      bubbles: true,
      button: 0,
      clientX: 150,
      clientY: 150,
    })));
    const deleteButton = container.querySelector<HTMLButtonElement>('.target-arrow-context-menu .target-delete-button');
    expect(deleteButton?.textContent).toBe('Delete');
    if (!deleteButton) throw new Error('Delete action did not appear for the selected arrow.');

    act(() => deleteButton.click());
    expect(container.querySelectorAll('g.arrow')).toHaveLength(1);

    act(() => root.unmount());
    container.remove();
  });

  it('moves an AI preview point without creating another arrow', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<PreviewTargetEditorHarness />));
    const svg = container.querySelector('svg');
    const preview = container.querySelector<SVGGElement>('g.ai-preview');
    expect(svg).not.toBeNull();
    expect(preview).not.toBeNull();
    if (!svg || !preview) throw new Error('AI preview point did not render.');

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
      preview.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        clientX: 164,
        clientY: 136,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 178,
        clientY: 136,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    const movedPreview = container.querySelector<SVGGElement>('g.ai-preview');
    const position = movedPreview?.getAttribute('transform')?.match(/translate\(([^,]+), ([^)]+)\)/);
    expect(Number(position?.[1])).toBeCloseTo(178);
    expect(Number(position?.[2])).toBeCloseTo(136);
    expect(movedPreview?.classList.contains('selected')).toBe(true);
    expect(container.querySelector('.target-arrow-context-menu .target-delete-button')?.textContent)
      .toBe('Delete');
    expect(container.querySelectorAll('g.arrow')).toHaveLength(1);

    act(() => root.unmount());
    container.remove();
  });

  it('does not create a manual arrow when an AI preview point is tapped', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<PreviewTargetEditorHarness />));
    const preview = container.querySelector<SVGGElement>('g.ai-preview');
    expect(preview).not.toBeNull();
    if (!preview) throw new Error('AI preview point did not render.');

    act(() => preview.dispatchEvent(new MouseEvent('click', { bubbles: true })));

    expect(container.querySelectorAll('g.arrow')).toHaveLength(1);
    act(() => root.unmount());
    container.remove();
  });

  it('adds a zero-score asterisk just outside the target in the tapped direction', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => root.render(<TargetEditorHarness />));
    const svg = container.querySelector('svg');
    const addMissButton = container.querySelector<HTMLButtonElement>('.miss-arrow-button');
    expect(svg).not.toBeNull();
    expect(addMissButton?.textContent).toBe('Add a miss (*)');
    if (!svg || !addMissButton) throw new Error('Miss controls did not render.');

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

    act(() => addMissButton.click());
    act(() => svg.dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      clientX: 240,
      clientY: 150,
    })));

    const missArrow = container.querySelector<SVGGElement>('g.arrow.selected');
    expect(missArrow?.getAttribute('aria-label')).toContain('miss');
    expect(missArrow?.querySelector('.arrow-miss-marker')?.textContent).toBe('*');
    expect(container.querySelector('.arrow-limit-status')?.textContent).toContain('3/6 arrows');
    const missX = Number(missArrow?.getAttribute('transform')?.match(/translate\(([^,]+)/)?.[1]);
    expect(missX).toBeCloseTo(294.2);

    act(() => root.unmount());
    container.remove();
  });
});
