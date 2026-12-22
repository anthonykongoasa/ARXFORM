import { useEffect, useRef, type Dispatch, type PointerEvent, type SetStateAction } from 'react';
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
  setArrows,
  selectedArrowIds,
  setSelectedArrowIds,
  arrowsPerEnd,
}: TargetEditorProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragSnapshot | null>(null);
  const limitReached = isArrowLimitReached(arrows.length, arrowsPerEnd);

  useEffect(() => {
    const arrowIds = new Set(arrows.map((arrow) => arrow.id));
    setSelectedArrowIds((current) => {
      const next = current.filter((id) => arrowIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [arrows, setSelectedArrowIds]);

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
    const nextArrow: ArrowRecord = {
      id: crypto.randomUUID(),
      arrowNumber: arrows.length + 1,
      x: clampNormalized(normalized.x),
      y: clampNormalized(normalized.y),
      score: scoreArrow(normalized.x, normalized.y),
      detectionMethod: 'manual',
    };

    setArrows((current) => current.length >= arrowsPerEnd ? current : [...current, nextArrow]);
    setSelectedArrowIds([nextArrow.id]);
  };

  const handleArrowPointerDown = (
    event: PointerEvent<SVGGElement>,
    arrowId: string,
  ) => {
    event.stopPropagation();
    const wasSelected = selectedArrowIds.includes(arrowId);
    let nextSelection: string[];

    if (event.shiftKey) {
      nextSelection = wasSelected
        ? selectedArrowIds.filter((id) => id !== arrowId)
        : [...selectedArrowIds, arrowId];
      setSelectedArrowIds(nextSelection);
      if (wasSelected) return;
    } else {
      nextSelection = wasSelected ? selectedArrowIds : [arrowId];
      setSelectedArrowIds(nextSelection);
    }

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const pointer = normalizePointFromPixels(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
    );
    const selectedIds = new Set(nextSelection);
    const positions = new Map(
      arrows
        .filter((arrow) => selectedIds.has(arrow.id))
        .map((arrow) => [arrow.id, { x: arrow.x, y: arrow.y }]),
    );
    dragRef.current = { pointer, positions };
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
      return { ...arrow, x, y, score: scoreArrow(x, y) };
    }));
  };

  const deleteSelectedArrows = () => {
    const selectedIds = new Set(selectedArrowIds);
    setArrows((current) => current.filter((arrow) => !selectedIds.has(arrow.id)));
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

  const singleSelectedArrow = selectedArrowIds.length === 1
    ? arrows.find((arrow) => arrow.id === selectedArrowIds[0])
    : undefined;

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
            className="arrow ai-preview"
            aria-hidden="true"
          >
            <g className="arrow-marker-x" transform="scale(1.05)">
              <line x1="-7" y1="-7" x2="7" y2="7" />
              <line x1="-7" y1="7" x2="7" y2="-7" />
            </g>
            <text y={-14} textAnchor="middle" className="arrow-number">{arrow.arrowNumber}</text>
          </g>
        ))}
        {arrows.map((arrow, index) => (
          <g
            key={arrow.id}
            transform={`translate(${150 + arrow.x * TARGET_FACE_RADIUS}, ${150 - arrow.y * TARGET_FACE_RADIUS})`}
            className={`arrow ${selectedArrowIds.includes(arrow.id) ? 'selected' : ''}`}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => handleArrowPointerDown(event, arrow.id)}
          >
            <g className="arrow-marker-x" transform="scale(1.05)">
              <line x1="-7" y1="-7" x2="7" y2="7" />
              <line x1="-7" y1="7" x2="7" y2="-7" />
            </g>
            <text y={-14} textAnchor="middle" className="arrow-number">{arrow.arrowNumber || index + 1}</text>
          </g>
        ))}
      </svg>
      <div className="target-controls">
        <span className="arrow-limit-status" role="status">
          {arrows.length}/{arrowsPerEnd} arrows
          {limitReached ? ' · End complete. Save it to continue.' : ''}
        </span>
        <span className="target-selection-hint">
          {selectedArrowIds.length > 1
            ? 'Drag any selected point to move them together.'
            : 'Tap a point to select it; drag to move. Select all to edit the group.'}
        </span>
        <div className="target-selection-actions">
          <button
            type="button"
            disabled={!arrows.length}
            onClick={() => setSelectedArrowIds(arrows.map((arrow) => arrow.id))}
          >
            Select all
          </button>
          <button
            type="button"
            disabled={!selectedArrowIds.length}
            onClick={() => setSelectedArrowIds([])}
          >
            Clear selection
          </button>
          <button
            type="button"
            className="target-delete-button"
            disabled={!selectedArrowIds.length}
            onClick={deleteSelectedArrows}
          >
            Delete selected{selectedArrowIds.length ? ` (${selectedArrowIds.length})` : ''}
          </button>
          {singleSelectedArrow ? (
            <button
              type="button"
              onClick={() => {
                setArrows((current) => current.map((arrow) => (
                  arrow.id === singleSelectedArrow.id
                    ? { ...arrow, score: scoreArrow(arrow.x, arrow.y) }
                    : arrow
                )));
              }}
            >
              Re-score
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
