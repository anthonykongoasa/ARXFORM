import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import type { TargetGeometry, VisionDetection } from '../lib/ai';
import type { ArrowRecord, SessionRecord } from '../lib/types';
import TargetCircleEditor from './TargetCircleEditor';
import TargetEditor from './TargetEditor';
import { QuickStats, StatCard } from './WorkspaceWidgets';

type ActiveTrainingSessionScreenProps = {
  session: SessionRecord;
  sessions: SessionRecord[];
  statsCollapsed: boolean;
  onToggleStats: () => void;
  arrows: ArrowRecord[];
  setArrows: Dispatch<SetStateAction<ArrowRecord[]>>;
  selectedArrowIds: string[];
  setSelectedArrowIds: Dispatch<SetStateAction<string[]>>;
  arrowsPerEnd: number;
  visionLoading: boolean;
  currentEndNumber: number;
  totalSessionScore: number;
  runningScore: number;
  totalPossibleScore: number;
  runningAverage: number;
  visionPreview: ArrowRecord[] | null;
  visionPhotoUrl: string | null;
  visionDetection: VisionDetection | null;
  visionError: string;
  onVisionAnalysis: (event: ChangeEvent<HTMLInputElement>) => void;
  onVisionTargetChange: (target: TargetGeometry) => void;
  onApplyVisionDetections: () => void;
  onSaveEnd: () => void;
};

export default function ActiveTrainingSessionScreen({
  session,
  sessions,
  statsCollapsed,
  onToggleStats,
  arrows,
  setArrows,
  selectedArrowIds,
  setSelectedArrowIds,
  arrowsPerEnd,
  visionLoading,
  currentEndNumber,
  totalSessionScore,
  runningScore,
  totalPossibleScore,
  runningAverage,
  visionPreview,
  visionPhotoUrl,
  visionDetection,
  visionError,
  onVisionAnalysis,
  onVisionTargetChange,
  onApplyVisionDetections,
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
              previewArrows={visionPreview ?? undefined}
              setArrows={setArrows}
              selectedArrowIds={selectedArrowIds}
              setSelectedArrowIds={setSelectedArrowIds}
              arrowsPerEnd={arrowsPerEnd}
            />
          </div>
          <div className="entry-card">
            <h4>Photo analysis</h4>
            <input type="file" accept="image/*" capture="environment" onChange={onVisionAnalysis} disabled={visionLoading} />
            {visionLoading ? <p className="muted" role="status">Analyzing target photo…</p> : null}
            {visionPhotoUrl && visionDetection ? (
              <TargetCircleEditor
                key={visionPhotoUrl}
                imageSrc={visionPhotoUrl}
                target={visionDetection.target}
                arrows={visionDetection.arrows}
                onTargetChange={onVisionTargetChange}
              />
            ) : null}
            {visionPreview ? (
              <div className="vision-preview">
                <h5>{visionPreview.length} impact{visionPreview.length === 1 ? '' : 's'} detected</h5>
                {visionPreview.length ? (
                  <>
                    <p className="muted">Previewed on the target. Review before adding these arrows to the end.</p>
                    <ul className="vision-confidence-list">
                      {visionPreview.map((arrow) => (
                        <li key={arrow.id}>
                          Arrow {arrow.arrowNumber} · {arrow.score} pts · {Math.round((arrow.confidence ?? 0) * 100)}% detection confidence
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="primary"
                      onClick={onApplyVisionDetections}
                      disabled={arrows.length + visionPreview.length > arrowsPerEnd}
                    >
                      {arrows.length + visionPreview.length > arrowsPerEnd
                        ? `Need room for ${visionPreview.length} arrows`
                        : 'Add detected arrows'}
                    </button>
                    {arrows.length + visionPreview.length > arrowsPerEnd ? (
                      <p className="muted">Clear some current arrows before adding all detections.</p>
                    ) : null}
                  </>
                ) : <p className="muted">No arrows were identified in this photo.</p>}
              </div>
            ) : <p className="muted">Upload a target photo to review AI-detected impacts.</p>}
            {visionError ? <p className="alert" role="alert">{visionError}</p> : null}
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
