import { useEffect, useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react';
import type { ArrowRecord } from '../lib/types';
import {
  clampArrowGroupDelta,
  clampNormalized,
  isArrowLimitReached,
  normalizePointFromPixels,
  scoreArrow,
  TARGET_FACE_RADIUS,
  TARGET_RING_RADII,
} from '../lib/target';

type TargetEditorProps = {
  arrows: ArrowRecord[];
  previewArrows?: ArrowRecord[];
  onPreviewArrowsChange?: (arrows: ArrowRecord[]) => void;
  setArrows: Dispatch<SetStateAction<ArrowRecord[]>>;
  selectedArrowIds: string[];
  setSelectedArrowIds: Dispatch<SetStateAction<string[]>>;
  arrowsPerEnd: number;
};

type DragSnapshot = {
  pointer: { x: number; y: number };
  positions: Map<string, { x: number; y: number }>;
};

export default function TargetEditor({
  arrows,
  previewArrows = [],
  onPreviewArrowsChange,
  setArrows,
  selectedArrowIds,
  setSelectedArrowIds,
  arrowsPerEnd,
}: TargetEditorProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragSnapshot | null>(null);
  const [isPlacingMiss, setIsPlacingMiss] = useState(false);
  const allArrows = [...arrows, ...previewArrows];
  const limitReached = isArrowLimitReached(allArrows.length, arrowsPerEnd);

  useEffect(() => {
    const arrowIds = new Set(allArrows.map((arrow) => arrow.id));
    setSelectedArrowIds((current) => {
      const next = current.filter((id) => arrowIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [arrows, previewArrows, setSelectedArrowIds]);

  const handleTargetClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (dragRef.current || limitReached) return;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const normalized = normalizePointFromPixels(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
    );
    const missDistance = Math.hypot(normalized.x, normalized.y);
    const missCoordinates = missDistance > 0
      ? { x: normalized.x / missDistance * 1.03, y: normalized.y / missDistance * 1.03 }
      : { x: 0, y: 1.03 };
    const nextArrow: ArrowRecord = {
      id: crypto.randomUUID(),
      arrowNumber: allArrows.length + 1,
      x: isPlacingMiss ? missCoordinates.x : clampNormalized(normalized.x),
      y: isPlacingMiss ? missCoordinates.y : clampNormalized(normalized.y),
      score: isPlacingMiss ? 0 : scoreArrow(normalized.x, normalized.y),
      detectionMethod: 'manual',
    };

    setArrows((current) => (
      current.length + previewArrows.length >= arrowsPerEnd
        ? current
        : [...current, nextArrow]
    ));
    setSelectedArrowIds([nextArrow.id]);
    if (isPlacingMiss) setIsPlacingMiss(false);
  };

  const handleArrowPointerDown = (
    event: PointerEvent<SVGGElement>,
    arrowId: string,
  ) => {
    event.stopPropagation();
    const nextSelection = [arrowId];
    setSelectedArrowIds(nextSelection);

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const pointer = normalizePointFromPixels(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
    );
    const positions = new Map(
      allArrows
        .filter((arrow) => arrow.id === arrowId)
        .map((arrow) => [arrow.id, { x: arrow.x, y: arrow.y }]),
    );
    dragRef.current = { pointer, positions };
  };

  const handleArrowKeyDown = (
    event: React.KeyboardEvent<SVGGElement>,
    arrowId: string,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedArrowIds([arrowId]);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      setArrows((current) => current.filter((arrow) => arrow.id !== arrowId));
      onPreviewArrowsChange?.(previewArrows.filter((arrow) => arrow.id !== arrowId));
      setSelectedArrowIds([]);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;

    const pointer = normalizePointFromPixels(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
    );
    const delta = clampArrowGroupDelta(
      [...drag.positions.values()],
      pointer.x - drag.pointer.x,
      pointer.y - drag.pointer.y,
    );

    setArrows((current) => current.map((arrow) => {
      const start = drag.positions.get(arrow.id);
      if (!start) return arrow;

      const x = clampNormalized(start.x + delta.x);
      const y = clampNormalized(start.y + delta.y);
      return {
        ...arrow,
        x,
        y,
        score: arrow.score === 0 && arrow.detectionMethod === 'manual'
          ? 0
          : scoreArrow(x, y),
      };
    }));
    onPreviewArrowsChange?.(previewArrows.map((arrow) => {
      const start = drag.positions.get(arrow.id);
      if (!start) return arrow;

      const x = clampNormalized(start.x + delta.x);
      const y = clampNormalized(start.y + delta.y);
      return { ...arrow, x, y, score: scoreArrow(x, y) };
    }));
  };

  const deleteSelectedArrows = () => {
    const selectedIds = new Set(selectedArrowIds);
    setArrows((current) => current.filter((arrow) => !selectedIds.has(arrow.id)));
    onPreviewArrowsChange?.(previewArrows.filter((arrow) => !selectedIds.has(arrow.id)));
    setSelectedArrowIds([]);
  };

  const targetRingPalette = [
    { radius: TARGET_RING_RADII.one, color: '#ffffff', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.two, color: '#ffffff', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.three, color: '#111111', stroke: '#111111' },
    { radius: TARGET_RING_RADII.four, color: '#111111', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.five, color: '#1f5bc3', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.six, color: '#1f5bc3', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.seven, color: '#d94848', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.eight, color: '#d94848', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.nine, color: '#f0c94b', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.ten, color: '#f0c94b', stroke: '#dfeaf7' },
    { radius: TARGET_RING_RADII.x, color: '#f3d66a', stroke: '#dfeaf7' },
  ];

  const selectedArrow = allArrows.find((arrow) => arrow.id === selectedArrowIds[0]);

  return (
    <div className="target-editor">
      <svg
        ref={svgRef}
        viewBox="0 0 300 300"
        className={`target-svg ${limitReached ? 'at-arrow-limit' : ''}`}
        onClick={handleTargetClick}
        onPointerMove={handlePointerMove}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerLeave={() => { dragRef.current = null; }}
      >
        {targetRingPalette.map((ring) => (
          <circle key={ring.radius} cx="150" cy="150" r={ring.radius} className="target-ring" fill={ring.color} stroke={ring.stroke} strokeWidth={1.5} />
        ))}
        <text x="150" y="152" textAnchor="middle" className="target-x-ring-label">X</text>
        {previewArrows.map((arrow) => (
          <g
            key={arrow.id}
            transform={`translate(${150 + arrow.x * TARGET_FACE_RADIUS}, ${150 - arrow.y * TARGET_FACE_RADIUS})`}
            className={`arrow ai-preview ${selectedArrowIds.includes(arrow.id) ? 'selected' : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={selectedArrowIds.includes(arrow.id)}
            aria-label={`Arrow ${arrow.arrowNumber}${arrow.score === 0 ? ', miss' : ''}. Tap to select and drag to move.`}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => handleArrowPointerDown(event, arrow.id)}
            onKeyDown={(event) => handleArrowKeyDown(event, arrow.id)}
          >
            {arrow.score === 0 ? (
              <text className="arrow-miss-marker" textAnchor="middle" dominantBaseline="central">*</text>
            ) : (
              <g className="arrow-marker-x" transform="scale(1.05)">
                <line x1="-7" y1="-7" x2="7" y2="7" />
                <line x1="-7" y1="7" x2="7" y2="-7" />
              </g>
            )}
            <text y={-14} textAnchor="middle" className="arrow-number">{arrow.arrowNumber}</text>
          </g>
        ))}
        {arrows.map((arrow, index) => (
          <g
            key={arrow.id}
            transform={`translate(${150 + arrow.x * TARGET_FACE_RADIUS}, ${150 - arrow.y * TARGET_FACE_RADIUS})`}
            className={`arrow ${selectedArrowIds.includes(arrow.id) ? 'selected' : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={selectedArrowIds.includes(arrow.id)}
            aria-label={`Arrow ${arrow.arrowNumber || index + 1}${arrow.score === 0 ? ', miss' : ''}. Tap to select and drag to move.`}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => handleArrowPointerDown(event, arrow.id)}
            onKeyDown={(event) => handleArrowKeyDown(event, arrow.id)}
          >
            {arrow.score === 0 ? (
              <text className="arrow-miss-marker" textAnchor="middle" dominantBaseline="central">*</text>
            ) : (
              <g className="arrow-marker-x" transform="scale(1.05)">
                <line x1="-7" y1="-7" x2="7" y2="7" />
                <line x1="-7" y1="7" x2="7" y2="-7" />
              </g>
            )}
            <text y={-14} textAnchor="middle" className="arrow-number">{arrow.arrowNumber || index + 1}</text>
          </g>
        ))}
      </svg>
      <div className="target-controls">
        <span className="arrow-limit-status" role="status">
          {allArrows.length}/{arrowsPerEnd} arrows
          {limitReached ? ' · End complete. Save it to continue.' : ''}
        </span>
        <span className="target-selection-hint">
          {isPlacingMiss
            ? 'Tap the approximate direction of the miss to place * just outside the target.'
            : 'Tap an arrow to select it, then drag to move it.'}
        </span>
        <button
          type="button"
          className={`miss-arrow-button ${isPlacingMiss ? 'active' : ''}`}
          aria-pressed={isPlacingMiss}
          disabled={limitReached}
          onClick={() => setIsPlacingMiss((placing) => !placing)}
        >
          {isPlacingMiss ? 'Cancel miss' : 'Add a miss (*)'}
        </button>
        {selectedArrow ? (
          <div className="target-arrow-context-menu" role="group" aria-label={`Arrow ${selectedArrow.arrowNumber} actions`}>
            <span>Arrow {selectedArrow.arrowNumber} selected</span>
            <button
              type="button"
              className="target-delete-button"
              aria-label={`Delete arrow ${selectedArrow.arrowNumber}`}
              onClick={deleteSelectedArrows}
            >
              Delete
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
