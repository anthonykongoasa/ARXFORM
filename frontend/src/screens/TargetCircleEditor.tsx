import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { TargetGeometry, VisionArrow } from '../lib/ai';

type TargetCircleEditorProps = {
  imageSrc: string;
  target: TargetGeometry;
  arrows: VisionArrow[];
  onTargetChange: (target: TargetGeometry) => void;
  onArrowsChange: (arrows: VisionArrow[]) => void;
};

type ImageDimensions = {
  width: number;
  height: number;
};

type DragSnapshot =
  | {
      mode: 'move-circle' | 'resize-circle' | 'draw-circle';
      pointer: { x: number; y: number };
      initialTarget: TargetGeometry;
    }
  | {
      mode: 'move-arrows';
      pointer: { x: number; y: number };
      positions: Map<string, { x: number; y: number }>;
    };

export default function TargetCircleEditor({
  imageSrc,
  target,
  arrows,
  onTargetChange,
  onArrowsChange,
}: TargetCircleEditorProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragSnapshot | null>(null);
  const [imageDimensions, setImageDimensions] = useState<ImageDimensions | null>(null);
  const [isDrawingCircle, setIsDrawingCircle] = useState(false);
  const [selectedArrowIds, setSelectedArrowIds] = useState<string[]>([]);

  useEffect(() => {
    const arrowIds = new Set(arrows.map((arrow) => arrow.id));
    setSelectedArrowIds((current) => {
      const next = current.filter((id) => arrowIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [arrows]);

  const getImagePoint = (event: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !imageDimensions || !rect.width || !rect.height) return null;

    return {
      x: Math.max(0, Math.min(
        imageDimensions.width,
        ((event.clientX - rect.left) / rect.width) * imageDimensions.width,
      )),
      y: Math.max(0, Math.min(
        imageDimensions.height,
        ((event.clientY - rect.top) / rect.height) * imageDimensions.height,
      )),
    };
  };

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!imageDimensions || event.button !== 0) return;

    const pointer = getImagePoint(event);
    if (!pointer) return;

    const targetElement = event.target instanceof Element ? event.target : null;
    const arrowId = !isDrawingCircle
      ? targetElement?.closest<SVGGElement>('[data-arrow-id]')?.dataset.arrowId
      : undefined;
    if (arrowId) {
      setSelectedArrowIds([arrowId]);
      const positions = new Map(
        arrows
          .filter((arrow) => arrow.id === arrowId)
          .map((arrow) => [arrow.id, { x: arrow.x, y: arrow.y }]),
      );
      dragRef.current = { mode: 'move-arrows', pointer, positions };
      if (typeof event.currentTarget.setPointerCapture === 'function') {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      event.preventDefault();
      return;
    }

    setSelectedArrowIds([]);
    const action = targetElement
      ?.closest<SVGElement>('[data-circle-action]')
      ?.dataset.circleAction;
    const pointerInsideCircle = Math.hypot(
      pointer.x - target.center.x,
      pointer.y - target.center.y,
    ) <= target.radius;
    const mode = isDrawingCircle
      ? 'draw-circle'
      : action === 'radius'
        ? 'resize-circle'
        : action === 'center' || pointerInsideCircle
          ? 'move-circle'
          : 'draw-circle';

    dragRef.current = {
      mode,
      pointer,
      initialTarget: target,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const pointer = getImagePoint(event);
    if (!drag || !pointer || !imageDimensions) return;

    if (drag.mode === 'move-arrows') {
      const positions = [...drag.positions.values()];
      if (!positions.length) return;

      const minDeltaX = Math.max(...positions.map(({ x }) => -x));
      const maxDeltaX = Math.min(...positions.map(({ x }) => imageDimensions.width - x));
      const minDeltaY = Math.max(...positions.map(({ y }) => -y));
      const maxDeltaY = Math.min(...positions.map(({ y }) => imageDimensions.height - y));
      const deltaX = Math.max(
        minDeltaX,
        Math.min(maxDeltaX, pointer.x - drag.pointer.x),
      );
      const deltaY = Math.max(
        minDeltaY,
        Math.min(maxDeltaY, pointer.y - drag.pointer.y),
      );

      onArrowsChange(arrows.map((arrow) => {
        const start = drag.positions.get(arrow.id);
        return start
          ? { ...arrow, x: start.x + deltaX, y: start.y + deltaY }
          : arrow;
      }));
      return;
    }

    const center = drag.mode === 'draw-circle'
      ? drag.pointer
      : drag.mode === 'move-circle'
        ? {
            x: drag.initialTarget.center.x + pointer.x - drag.pointer.x,
            y: drag.initialTarget.center.y + pointer.y - drag.pointer.y,
          }
        : drag.initialTarget.center;
    const radius = drag.mode === 'move-circle'
      ? drag.initialTarget.radius
      : Math.hypot(pointer.x - center.x, pointer.y - center.y);

    if (radius > 0) onTargetChange({ center, radius });
  };

  const finishPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.mode === 'draw-circle') setIsDrawingCircle(false);
    dragRef.current = null;
    if (
      typeof event.currentTarget.hasPointerCapture === 'function' &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const deleteSelectedArrows = () => {
    const selectedIds = new Set(selectedArrowIds);
    onArrowsChange(arrows.filter((arrow) => !selectedIds.has(arrow.id)));
    setSelectedArrowIds([]);
  };

  const handleArrowKeyDown = (
    event: KeyboardEvent<SVGGElement>,
    arrowId: string,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedArrowIds([arrowId]);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onArrowsChange(arrows.filter((arrow) => arrow.id !== arrowId));
      setSelectedArrowIds((current) => current.filter((id) => id !== arrowId));
    }
  };

  const handleImageLoad = (image: HTMLImageElement) => {
    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      setImageDimensions({ width: image.naturalWidth, height: image.naturalHeight });
    }
  };

  const handleRadius = imageDimensions
    ? Math.max(8, Math.min(48, Math.min(imageDimensions.width, imageDimensions.height) * 0.025))
    : 12;
  const selectedArrowId = selectedArrowIds[0];
  const selectedArrowIndex = arrows.findIndex((arrow) => arrow.id === selectedArrowId);

  return (
    <div className="target-circle-calibration">
      <p className="muted">
        Drag inside the circle to move it or use the edge handle to resize. To redraw, select the button and drag from the new center to its edge.
      </p>
      <button
        type="button"
        aria-pressed={isDrawingCircle}
        onClick={() => setIsDrawingCircle((drawing) => !drawing)}
      >
        {isDrawingCircle ? 'Cancel redraw' : 'Draw new circle'}
      </button>
      <div className="target-photo-frame">
        <img
          src={imageSrc}
          alt="Uploaded archery target with detected impact points"
          onLoad={(event) => handleImageLoad(event.currentTarget)}
        />
        {imageDimensions ? (
          <svg
            ref={svgRef}
            className="target-circle-overlay"
            viewBox={`0 0 ${imageDimensions.width} ${imageDimensions.height}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishPointer}
            onPointerCancel={finishPointer}
            aria-label="Adjust the target scoring-face circle over the photo"
          >
            <circle
              className="target-photo-circle"
              cx={target.center.x}
              cy={target.center.y}
              r={target.radius}
              data-circle-action="body"
            />
            <circle
              className="target-photo-circle-center"
              cx={target.center.x}
              cy={target.center.y}
              r={handleRadius}
              data-circle-action="center"
            />
            <circle
              className="target-photo-circle-handle"
              cx={target.center.x + target.radius}
              cy={target.center.y}
              r={handleRadius}
              data-circle-action="radius"
            />
            {arrows.map((arrow, index) => {
              const isSelected = selectedArrowIds.includes(arrow.id);
              return (
                <g
                  key={arrow.id}
                  className={`target-photo-impact ${isSelected ? 'selected' : ''}`}
                  data-arrow-id={arrow.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`Arrow ${index + 1}. Tap to select and drag to move.`}
                  onKeyDown={(event) => handleArrowKeyDown(event, arrow.id)}
                >
                  <circle
                    className="target-photo-arrow-hit"
                    cx={arrow.x}
                    cy={arrow.y}
                    r={handleRadius * 1.8}
                  />
                  <line
                    x1={arrow.x - handleRadius * 0.55}
                    y1={arrow.y - handleRadius * 0.55}
                    x2={arrow.x + handleRadius * 0.55}
                    y2={arrow.y + handleRadius * 0.55}
                  />
                  <line
                    x1={arrow.x - handleRadius * 0.55}
                    y1={arrow.y + handleRadius * 0.55}
                    x2={arrow.x + handleRadius * 0.55}
                    y2={arrow.y - handleRadius * 0.55}
                  />
                </g>
              );
            })}
          </svg>
        ) : null}
      </div>
      {selectedArrowId && selectedArrowIndex >= 0 ? (
        <div className="target-arrow-context-menu" role="group" aria-label={`Arrow ${selectedArrowIndex + 1} actions`}>
          <span>Arrow {selectedArrowIndex + 1} selected</span>
          <button
            type="button"
            className="target-delete-button"
            aria-label={`Delete arrow ${selectedArrowIndex + 1}`}
            onClick={deleteSelectedArrows}
          >
            Delete
          </button>
        </div>
      ) : arrows.length ? (
        <p className="target-selection-hint">Tap an arrow to select it, then drag to move it.</p>
      ) : (
        <p className="muted">No detected arrows to edit.</p>
      )}
    </div>
  );
}
