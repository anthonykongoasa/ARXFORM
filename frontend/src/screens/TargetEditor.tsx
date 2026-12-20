import { useRef } from 'react';
import type { ArrowRecord } from '../lib/types';
import { isArrowLimitReached, normalizePointFromPixels, scoreArrow, clampNormalized, TARGET_FACE_RADIUS, TARGET_RING_RADII } from '../lib/target';

type TargetEditorProps = {
  arrows: ArrowRecord[];
  previewArrows?: ArrowRecord[];
  setArrows: React.Dispatch<React.SetStateAction<ArrowRecord[]>>;
  selectedArrowId: string | null;
  setSelectedArrowId: React.Dispatch<React.SetStateAction<string | null>>;
  arrowsPerEnd: number;
};

export default function TargetEditor({ arrows, previewArrows = [], setArrows, selectedArrowId, setSelectedArrowId, arrowsPerEnd }: TargetEditorProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const limitReached = isArrowLimitReached(arrows.length, arrowsPerEnd);

  const handleTargetClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (dragIdRef.current || limitReached) return;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;

    const normalized = normalizePointFromPixels(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    const nextArrow: ArrowRecord = {
      id: crypto.randomUUID(),
      arrowNumber: arrows.length + 1,
      x: clampNormalized(normalized.x),
      y: clampNormalized(normalized.y),
      score: scoreArrow(normalized.x, normalized.y),
      detectionMethod: 'manual',
    };

    setArrows((current) => current.length >= arrowsPerEnd ? current : [...current, nextArrow]);
    setSelectedArrowId(nextArrow.id);
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!dragIdRef.current || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();
    const normalized = normalizePointFromPixels(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);

    setArrows((current) => current.map((arrow) => {
      if (arrow.id !== dragIdRef.current) return arrow;
      return { ...arrow, x: clampNormalized(normalized.x), y: clampNormalized(normalized.y), score: scoreArrow(normalized.x, normalized.y) };
    }));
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

  return (
    <div className="target-editor">
      <svg ref={svgRef} viewBox="0 0 300 300" className={`target-svg ${limitReached ? 'at-arrow-limit' : ''}`} onClick={handleTargetClick} onPointerMove={handlePointerMove} onPointerUp={() => { dragIdRef.current = null; }} onPointerLeave={() => { dragIdRef.current = null; }}>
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
            className={selectedArrowId === arrow.id ? 'arrow selected' : 'arrow'}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedArrowId(arrow.id);
            }}
            onPointerDown={(event) => {
              event.stopPropagation();
              dragIdRef.current = arrow.id;
              setSelectedArrowId(arrow.id);
            }}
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
        {selectedArrowId ? (
          <>
            <button onClick={() => {
              setArrows((current) => current.filter((arrow) => arrow.id !== selectedArrowId));
              setSelectedArrowId(null);
            }}>Delete selected</button>
            <button onClick={() => {
              const arrow = arrows.find((item) => item.id === selectedArrowId);
              if (!arrow) return;
              setArrows((current) => current.map((item) => item.id === arrow.id ? { ...item, score: scoreArrow(item.x, item.y) } : item));
            }}>Re-score</button>
          </>
        ) : null}
      </div>
    </div>
  );
}
