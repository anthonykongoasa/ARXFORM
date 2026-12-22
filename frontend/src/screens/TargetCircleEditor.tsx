import { useRef, useState, type PointerEvent } from 'react';
import type { TargetGeometry, VisionDetection } from '../lib/ai';

type TargetCircleEditorProps = {
  imageSrc: string;
  target: TargetGeometry;
  arrows: VisionDetection['arrows'];
  onTargetChange: (target: TargetGeometry) => void;
};

type ImageDimensions = {
  width: number;
  height: number;
};

type CircleDrag = {
  mode: 'move' | 'resize' | 'draw';
  pointer: { x: number; y: number };
  initialTarget: TargetGeometry;
};

export default function TargetCircleEditor({
  imageSrc,
  target,
  arrows,
  onTargetChange,
}: TargetCircleEditorProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<CircleDrag | null>(null);
  const [imageDimensions, setImageDimensions] = useState<ImageDimensions | null>(null);
  const [isDrawingCircle, setIsDrawingCircle] = useState(false);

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
    const action = targetElement
      ?.closest<SVGElement>('[data-circle-action]')
      ?.dataset.circleAction;
    const pointerInsideCircle = Math.hypot(
      pointer.x - target.center.x,
      pointer.y - target.center.y,
    ) <= target.radius;
    const mode = isDrawingCircle
      ? 'draw'
      : action === 'radius'
        ? 'resize'
        : action === 'center' || pointerInsideCircle
          ? 'move'
          : 'draw';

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
    if (!drag || !pointer) return;

    const center = drag.mode === 'draw'
      ? drag.pointer
      : drag.mode === 'move'
        ? {
            x: drag.initialTarget.center.x + pointer.x - drag.pointer.x,
            y: drag.initialTarget.center.y + pointer.y - drag.pointer.y,
          }
        : drag.initialTarget.center;
    const radius = drag.mode === 'move'
      ? drag.initialTarget.radius
      : Math.hypot(pointer.x - center.x, pointer.y - center.y);

    if (radius > 0) onTargetChange({ center, radius });
  };

  const finishPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.mode === 'draw') setIsDrawingCircle(false);
    dragRef.current = null;
    if (
      typeof event.currentTarget.hasPointerCapture === 'function' &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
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
            {arrows.map((arrow, index) => (
              <g key={index} className="target-photo-impact" aria-hidden="true">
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
            ))}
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
          </svg>
        ) : null}
      </div>
    </div>
  );
}
