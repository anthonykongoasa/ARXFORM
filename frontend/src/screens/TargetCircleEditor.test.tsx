import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { TargetGeometry, VisionArrow } from '../lib/ai';
import TargetCircleEditor from './TargetCircleEditor';

const initialTarget: TargetGeometry = {
  center: { x: 100, y: 100 },
  radius: 50,
};

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

function renderEditor(
  onTargetChange: (target: TargetGeometry) => void,
  onArrowsChange: (arrows: VisionArrow[]) => void = () => {},
) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(
      <TargetCircleEditor
        imageSrc="/target.jpg"
        target={initialTarget}
        arrows={[{ id: 'impact-1', x: 110, y: 120, confidence: 0.8 }]}
        onTargetChange={onTargetChange}
        onArrowsChange={onArrowsChange}
      />,
    );
  });

  const image = container.querySelector('img');
  if (!image) throw new Error('Target circle editor image did not render.');

  Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 400 });
  Object.defineProperty(image, 'naturalHeight', { configurable: true, value: 300 });
  act(() => image.dispatchEvent(new Event('load')));

  const svg = container.querySelector('svg');
  if (!svg) throw new Error('Target circle overlay did not render.');
  Object.defineProperty(svg, 'getBoundingClientRect', {
    value: () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 400,
      bottom: 300,
      width: 400,
      height: 300,
      toJSON: () => ({}),
    }),
  });

  return { container, root, svg };
}

describe('TargetCircleEditor', () => {
  it('moves the automatic circle when dragged inside it', () => {
    const onTargetChange = vi.fn();
    const { container, root, svg } = renderEditor(onTargetChange);
    const centerHandle = container.querySelector('[data-circle-action="center"]');
    expect(centerHandle).not.toBeNull();
    if (!centerHandle) throw new Error('Circle center handle did not render.');

    act(() => {
      centerHandle.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 100,
        clientY: 100,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 120,
        clientY: 130,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    expect(onTargetChange).toHaveBeenLastCalledWith({
      center: { x: 120, y: 130 },
      radius: 50,
    });
    act(() => root.unmount());
    container.remove();
  });

  it('resizes the circle by dragging its edge handle', () => {
    const onTargetChange = vi.fn();
    const { container, root, svg } = renderEditor(onTargetChange);
    const radiusHandle = container.querySelector('[data-circle-action="radius"]');
    expect(radiusHandle).not.toBeNull();
    if (!radiusHandle) throw new Error('Circle radius handle did not render.');

    act(() => {
      radiusHandle.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 150,
        clientY: 100,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 180,
        clientY: 100,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    expect(onTargetChange).toHaveBeenLastCalledWith({
      center: { x: 100, y: 100 },
      radius: 80,
    });
    act(() => root.unmount());
    container.remove();
  });

  it('draws a replacement circle by dragging outside the current circle', () => {
    const onTargetChange = vi.fn();
    const { container, root, svg } = renderEditor(onTargetChange);

    act(() => {
      svg.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 300,
        clientY: 200,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 330,
        clientY: 240,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    expect(onTargetChange).toHaveBeenLastCalledWith({
      center: { x: 300, y: 200 },
      radius: 50,
    });
    act(() => root.unmount());
    container.remove();
  });

  it('lets the user redraw inside the current automatic circle', () => {
    const onTargetChange = vi.fn();
    const { container, root, svg } = renderEditor(onTargetChange);
    const drawButton = [...container.querySelectorAll('button')]
      .find((button) => button.textContent === 'Draw new circle');
    expect(drawButton).toBeDefined();
    if (!drawButton) throw new Error('Draw circle button did not render.');

    act(() => drawButton.click());
    act(() => {
      svg.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 110,
        clientY: 110,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 140,
        clientY: 110,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    const updatedTarget = onTargetChange.mock.lastCall?.[0];
    expect(updatedTarget?.center.x).toBeCloseTo(110);
    expect(updatedTarget?.center.y).toBeCloseTo(110);
    expect(updatedTarget?.radius).toBeCloseTo(30);
    expect(drawButton.textContent).toBe('Draw new circle');
    act(() => root.unmount());
    container.remove();
  });

  it('moves an impact point on the source photo and reports its image-pixel position', () => {
    const onArrowsChange = vi.fn();
    const { container, root, svg } = renderEditor(vi.fn(), onArrowsChange);
    const impact = container.querySelector('[data-arrow-id="impact-1"]');
    expect(impact).not.toBeNull();
    if (!impact) throw new Error('Detected impact marker did not render.');

    act(() => {
      impact.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 110,
        clientY: 120,
      }));
      svg.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true,
        clientX: 130,
        clientY: 140,
      }));
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });

    const updatedArrow = onArrowsChange.mock.lastCall?.[0][0];
    expect(updatedArrow?.x).toBeCloseTo(130);
    expect(updatedArrow?.y).toBeCloseTo(140);
    act(() => root.unmount());
    container.remove();
  });

  it('shows a delete action for the tapped impact and deletes only that point', () => {
    const onArrowsChange = vi.fn();
    const { container, root } = renderEditor(vi.fn(), onArrowsChange);
    const impact = container.querySelector<SVGGElement>('[data-arrow-id="impact-1"]');
    expect(impact).not.toBeNull();
    if (!impact) throw new Error('Detected impact marker did not render.');

    act(() => {
      impact.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 110,
        clientY: 120,
      }));
    });
    expect(impact.classList.contains('selected')).toBe(true);
    const deleteButton = container.querySelector<HTMLButtonElement>('.target-arrow-context-menu .target-delete-button');
    expect(deleteButton?.textContent).toBe('Delete');

    if (!deleteButton) throw new Error('Delete action did not appear for the selected arrow.');
    act(() => deleteButton.click());
    expect(onArrowsChange).toHaveBeenLastCalledWith([]);
    act(() => root.unmount());
    container.remove();
  });
});
