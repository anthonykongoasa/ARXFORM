import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import type { ArrowRecord, SessionRecord } from '../lib/types';
import TargetEditor from './TargetEditor';
import { QuickStats, StatCard } from './WorkspaceWidgets';

type ActiveTrainingSessionScreenProps = {
  session: SessionRecord;
  sessions: SessionRecord[];
  statsCollapsed: boolean;
  onToggleStats: () => void;
  arrows: ArrowRecord[];
  setArrows: Dispatch<SetStateAction<ArrowRecord[]>>;
  selectedArrowId: string | null;
  setSelectedArrowId: Dispatch<SetStateAction<string | null>>;
  arrowsPerEnd: number;
  currentEndNumber: number;
  totalSessionScore: number;
  runningScore: number;
  totalPossibleScore: number;
  runningAverage: number;
  visionPreview: unknown;
  onVisionAnalysis: (event: ChangeEvent<HTMLInputElement>) => void;
  onSaveEnd: () => void;
};

export default function ActiveTrainingSessionScreen({
  session,
  sessions,
  statsCollapsed,
  onToggleStats,
  arrows,
  setArrows,
  selectedArrowId,
  setSelectedArrowId,
  arrowsPerEnd,
  currentEndNumber,
  totalSessionScore,
  runningScore,
  totalPossibleScore,
  runningAverage,
  visionPreview,
  onVisionAnalysis,
  onSaveEnd,
}: ActiveTrainingSessionScreenProps) {
  const sessionComplete = session.ends.length >= session.plannedEnds;

  return (
    <main className={`main-grid ${statsCollapsed ? 'stats-panel-collapsed' : ''}`}>
      <section className="panel primary-panel">
        <div className="section-header">
          <h2>{session.targetType} • {session.distance}m · {session.targetSize}</h2>
          <span>{session.sessionType}</span>
        </div>
        <div className="stats-grid compact-grid">
          <StatCard label="Total score" value={`${totalSessionScore}`} />
          <StatCard label="Running score" value={`${runningScore}`+ ` / ${10*currentEndNumber*arrowsPerEnd}`} />
          <StatCard label="Max score" value={`${totalPossibleScore}`} />
          <StatCard label="Running average" value={runningAverage.toFixed(3)} />
        </div>
        <div className="entry-methods session-layout">
          <div className="entry-card">
            <h4>Manual entry</h4>
            <TargetEditor
              arrows={arrows}
              setArrows={setArrows}
              selectedArrowId={selectedArrowId}
              setSelectedArrowId={setSelectedArrowId}
              arrowsPerEnd={arrowsPerEnd}
            />
          </div>
          <div className="entry-card">
            <h4>Photo analysis</h4>
            <input type="file" accept="image/*" capture="environment" onChange={onVisionAnalysis} />
            {visionPreview ? (
              <div className="vision-preview">
                <h5>Detected target</h5>
                <pre>{JSON.stringify(visionPreview, null, 2)}</pre>
              </div>
            ) : <p className="muted">Upload a target photo to review AI-detected impacts.</p>}
          </div>
        </div>
        <div className="meta-block">
          <div><strong>Distance:</strong> {session.distance}m</div>
          <div><strong>Target size:</strong> {session.targetSize}</div>
          <div><strong>Bow division:</strong> {session.bowDivision}</div>
          <div><strong>Arrows per end:</strong> {arrowsPerEnd}</div>
          <div><strong>Weather:</strong> {session.weatherInfo || '—'}</div>
          <div><strong>Equipment:</strong> {session.equipmentConfig || '—'}</div>
          <div><strong>Notes:</strong> {session.notes || '—'}</div>
        </div>
        <div className="end-actions">
          <button className="primary" onClick={onSaveEnd} disabled={sessionComplete}>
            {sessionComplete ? 'Session complete' : 'Save end'}
          </button>
          <button onClick={() => setArrows([])}>Clear arrows</button>
        </div>
      </section>

      <aside className={`panel side-panel ${statsCollapsed ? 'side-panel-collapsed' : ''}`}>
        <QuickStats sessions={sessions} collapsed={statsCollapsed} onToggleCollapse={onToggleStats} />
      </aside>
    </main>
  );
}
