import { useLayoutEffect, useRef, useState } from 'react';
import type { SessionRecord } from '../lib/types';
import { getQuickStats } from '../lib/statistics';

export function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function QuickStats({
  sessions,
  collapsed,
  onToggleCollapse,
}: {
  sessions: SessionRecord[];
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const stats = getQuickStats(sessions);

  const renderBest = (record: { score: number; maximum: number; detail: string } | null, maximum: number, emptyText: string) => (
    <>
      <strong>{record ? `${record.score} / ${record.maximum}` : `— / ${maximum}`}</strong>
      <small>{record?.detail ?? emptyText}</small>
    </>
  );
  const roundLabel = (maximum: number) => `Best ${maximum} round`;

  return (
    <div className={`quick-stats ${collapsed ? 'quick-stats-collapsed' : ''}`}>
      {collapsed ? (
        <button
          type="button"
          className="quick-stats-vertical-toggle"
          onClick={onToggleCollapse}
          aria-expanded={false}
          aria-label="Expand quick stats panel"
          title="Expand quick stats panel"
        >
          <strong>‹</strong>
          <span>Quick stats</span>
        </button>
      ) : (
        <div className="quick-stats-heading">
          <div>
            <span className="quick-stats-eyebrow">YOUR PERFORMANCE</span>
            <h3>Quick stats</h3>
            <p>Every end adds up. Here are your milestones.</p>
          </div>
          <div className="quick-stats-heading-actions">
            <span className="quick-stats-target" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <button
              type="button"
              className="quick-stats-toggle"
              onClick={onToggleCollapse}
              aria-expanded
              aria-label="Collapse quick stats panel"
              title="Collapse quick stats panel"
            >
              ›
            </button>
          </div>
        </div>
      )}
      {!collapsed ? (
        <div className="quick-stats-content">
          <div className="career-points-card">
            <span>Career points</span>
            <strong>{stats.careerPoints.toLocaleString()}</strong>
            <small>Lifetime score · all sessions</small>
          </div>
          <div className="quick-stat-card">
            <span className="quick-stat-icon" aria-hidden="true">➶</span>
            <div>
              <span>Career arrows</span>
              <strong>{stats.careerArrows.toLocaleString()}</strong>
              <small>Arrows scored · all sessions</small>
            </div>
          </div>
          <div className="quick-stat-card">
            <span className="quick-stat-icon" aria-hidden="true">◎</span>
            <div>
              <span>Total bullseyes</span>
              <strong>{stats.totalBullseyes.toLocaleString()}</strong>
              <small>9s + 10s · all sessions</small>
            </div>
          </div>
          {stats.distanceCategories.map((category) => (
            <div
              className="quick-stats-group distance-category"
              key={`${category.distance}m-${category.targetSize.toLowerCase()}`}
            >
              <h4>
                <span className="quick-stats-category-dot distance-category-dot" />
                {category.distance}m
                <small>{category.targetSize} face</small>
              </h4>
              <div className="quick-stat-card">
                <span>{roundLabel(category.roundMaximum)}</span>
                {renderBest(category.bestRound, category.roundMaximum, 'Complete a full round to set a PB')}
              </div>
              <div className="quick-stat-card">
                <span>{roundLabel(category.twoRoundMaximum)}</span>
                {renderBest(category.bestTwoRound, category.twoRoundMaximum, 'Complete two rounds to set a PB')}
              </div>
              <div className="quick-stat-card">
                <span>Best individual end</span>
                {renderBest(category.bestEnd, category.endMaximum, 'Complete an end to set a PB')}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ScoreChart({ sessions }: { sessions: SessionRecord[] }) {
  const orderedSessions = [...sessions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const entries = orderedSessions.flatMap((session) => {
    const endsPerRound = session.arrowsPerEnd === 3 ? 10 : 6;
    const getRoundNumber = (end: SessionRecord['ends'][number]) => (
      end.roundNumber ?? Math.floor((end.endNumber - 1) / endsPerRound) + 1
    );
    const rounds = session.ends.map(getRoundNumber);
    const hasTwoDays = Math.max(0, ...rounds) >= 4;
    const tournamentName = session.targetType.replace(/\s*[·-]\s*\d+\s?cm/i, '');
    const roundNumbers = [...new Set(rounds)].sort((a, b) => a - b);
    return roundNumbers.map((roundNumber) => {
      const roundEnds = [...session.ends]
        .filter((end) => getRoundNumber(end) === roundNumber)
        .sort((a, b) => a.endNumber - b.endNumber);
      const dayNumber = roundEnds.find((end) => end.dayNumber)?.dayNumber
        ?? (hasTwoDays ? roundNumber <= 2 ? 1 : 2 : undefined);
      return {
        id: `${session.id}-round-${roundNumber}`,
        roundNumber,
        endCount: roundEnds.length,
        score: roundEnds.reduce((total, end) => total + end.totalScore, 0),
        session,
        dayNumber,
        groupKey: `${session.id}:${dayNumber ?? 'session'}`,
        groupLabel: dayNumber ? `Day ${dayNumber} · ${tournamentName}` : `${tournamentName} · ${new Date(session.date).toLocaleDateString()}`,
      };
    });
  });

  if (!entries.length) {
    return <p className="muted">No rounds have been saved for this setup yet.</p>;
  }

  const width = Math.max(900, entries.length * 110 + 100);
  const height = 560;
  const padding = { top: 32, right: 36, bottom: 82, left: 68 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const pointSpacing = entries.length > 1 ? plotWidth / (entries.length - 1) : 110;
  const scores = entries.map(({ score }) => score);
  const observedMin = Math.min(...scores);
  const observedMax = Math.max(...scores);
  const axisPadding = Math.max(10, (observedMax - observedMin) * 0.2);
  const scoreStep = Math.max(10, Math.ceil((observedMax - observedMin + axisPadding * 2) / 4 / 10) * 10);
  const minScore = Math.max(0, Math.floor((observedMin - axisPadding) / scoreStep) * scoreStep);
  const maxScore = Math.ceil((observedMax + axisPadding) / scoreStep) * scoreStep;
  const scoreRange = Math.max(scoreStep, maxScore - minScore);
  const points = entries.map((entry, index) => ({
    ...entry,
    x: padding.left + (entries.length === 1 ? plotWidth / 2 : (index / (entries.length - 1)) * plotWidth),
    y: padding.top + plotHeight - ((entry.score - minScore) / scoreRange) * plotHeight,
  }));
  const gridValues = Array.from({ length: 5 }, (_, index) => minScore + (scoreRange * index) / 4);
  const groups = points.reduce<Array<{ key: string; label: string; firstX: number; lastX: number }>>((result, point) => {
    const current = result[result.length - 1];
    if (current?.key === point.groupKey) {
      current.lastX = point.x;
    } else {
      result.push({ key: point.groupKey, label: point.groupLabel, firstX: point.x, lastX: point.x });
    }
    return result;
  }, []);

  return (
    <div className="line-chart-scroll">
      <svg
        className="line-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Chronological score per round line chart. ${entries.map(({ roundNumber, session, dayNumber, score, endCount }) => `${dayNumber ? `Day ${dayNumber}, ` : ''}${session.targetType}, ${new Date(session.date).toLocaleDateString()}, Round ${roundNumber}: ${score} points across ${endCount} ends`).join('; ')}`}
      >
        {gridValues.map((value) => {
          const y = padding.top + plotHeight - ((value - minScore) / scoreRange) * plotHeight;
          return (
            <g key={value}>
              <line className="chart-gridline" x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
              <text className="chart-axis-label" x={padding.left - 8} y={y + 4} textAnchor="end">{Math.round(value)}</text>
            </g>
          );
        })}
        <text className="chart-axis-title" transform={`translate(18 ${padding.top + plotHeight / 2}) rotate(-90)`} textAnchor="middle">
          Round score
        </text>
        <polyline className="chart-line" points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
        {groups.map((group, index) => (
          <g key={group.key}>
            {index ? <line className="chart-group-divider" x1={group.firstX - pointSpacing / 2} x2={group.firstX - pointSpacing / 2} y1={padding.top} y2={height - padding.bottom + 5} /> : null}
            <text className="chart-group-label" x={(group.firstX + group.lastX) / 2} y={height - 5} textAnchor="middle">{group.label}</text>
          </g>
        ))}
        {points.map(({ x, y, id, roundNumber, endCount, score, session, dayNumber }) => (
          <g key={id}>
            <circle className="chart-point" cx={x} cy={y} r={7}>
              <title>{`${dayNumber ? `Day ${dayNumber} · ` : ''}${session.targetType} · ${new Date(session.date).toLocaleDateString()} · Round ${roundNumber}: ${score} points across ${endCount} ends`}</title>
            </circle>
            <text className="chart-round-label" x={x} y={height - 52} textAnchor="middle">Round {roundNumber}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function SessionEndChart({ ends, arrowsPerEnd }: { ends: SessionRecord['ends']; arrowsPerEnd: number }) {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState(720);
  const endsPerRound = arrowsPerEnd === 3 ? 10 : 6;
  const roundNumberForEnd = (end: SessionRecord['ends'][number]) => (
    end.roundNumber ?? Math.floor((end.endNumber - 1) / endsPerRound) + 1
  );
  const orderedEnds = [...ends].sort((a, b) => (
    roundNumberForEnd(a) - roundNumberForEnd(b) || a.endNumber - b.endNumber
  ));

  useLayoutEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(([entry]) => {
      setChartWidth(Math.max(320, entry.contentRect.width));
    });
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  if (!orderedEnds.length) return <p className="muted">No ends have been saved for this session.</p>;

  const width = chartWidth;
  const height = 560;
  const padding = { top: 24, right: 24, bottom: 62, left: 58 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maxScore = Math.max(1, arrowsPerEnd * 10, ...orderedEnds.map((end) => end.totalScore));
  const points = orderedEnds.map((end, index) => ({
    end,
    x: padding.left + (orderedEnds.length === 1 ? plotWidth / 2 : index / (orderedEnds.length - 1) * plotWidth),
    y: padding.top + plotHeight - end.totalScore / maxScore * plotHeight,
  }));
  const gridValues = Array.from({ length: 5 }, (_, index) => maxScore * index / 4);
  const labelInterval = Math.max(1, Math.ceil(orderedEnds.length / 14));

  return (
    <div className="session-end-chart-container" ref={chartContainerRef}>
      <svg
        className="round-end-chart"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Session end score line chart. ${orderedEnds.map((end) => `Round ${roundNumberForEnd(end)}, End ${end.endNumber}: ${end.totalScore} points`).join('; ')}`}
      >
        {gridValues.map((value) => {
          const y = padding.top + plotHeight - value / maxScore * plotHeight;
          return (
            <g key={value}>
              <line className="chart-gridline" x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
              <text className="chart-axis-label" x={padding.left - 8} y={y + 4} textAnchor="end">{Math.round(value)}</text>
            </g>
          );
        })}
        <text className="chart-axis-title" transform={`translate(16 ${padding.top + plotHeight / 2}) rotate(-90)`} textAnchor="middle">
          End score
        </text>
        <polyline className="chart-line" points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
        {points.map(({ end, x, y }, index) => (
          <g key={end.id}>
            <circle className="chart-point" cx={x} cy={y} r={orderedEnds.length > 24 ? 4 : 7}>
              <title>{`Round ${roundNumberForEnd(end)}, End ${end.endNumber}: ${end.totalScore} points · Arrows: ${end.arrows.map((arrow) => arrow.score).join(', ')}`}</title>
            </circle>
            {index % labelInterval === 0 || index === orderedEnds.length - 1 ? (
              <text className="chart-round-label" x={x} y={height - 22} textAnchor="middle">
                R{roundNumberForEnd(end)} · E{end.endNumber}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}
