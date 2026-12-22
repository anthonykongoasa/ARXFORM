import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import type { TargetGeometry, VisionArrow } from '../lib/ai';
import { getEndArrowCountWarning, type SessionEndProgress } from '../lib/sessionProgress';
import type { ArrowRecord, SessionRecord } from '../lib/types';
import TargetCircleEditor from './TargetCircleEditor';
import TargetEditor from './TargetEditor';
import TargetPhotoUpload from './TargetPhotoUpload';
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
  progress: SessionEndProgress;
  visionPreview: ArrowRecord[] | null;
  visionPhotoUrl: string | null;
  visionTarget: TargetGeometry | null;
  visionArrows: VisionArrow[];
  visionError: string;
  onVisionAnalysis: (event: ChangeEvent<HTMLInputElement>) => void;
  onVisionTargetChange: (target: TargetGeometry) => void;
  onVisionArrowsChange: (arrows: VisionArrow[]) => void;
  onVisionPreviewChange: (arrows: ArrowRecord[]) => void;
  onSaveEnd: () => void;
  savingEnd: boolean;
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
  progress,
  visionPreview,
  visionPhotoUrl,
  visionTarget,
  visionArrows,
  visionError,
  onVisionAnalysis,
  onVisionTargetChange,
  onVisionArrowsChange,
  onVisionPreviewChange,
  onSaveEnd,
  savingEnd,
}: ActiveTrainingSessionScreenProps) {
  const sessionComplete = progress.isComplete;
  const overCapacity = progress.currentEndArrowCount > arrowsPerEnd;
  const underCapacity = progress.currentEndArrowCount < arrowsPerEnd;
  const arrowCountIncomplete = progress.currentEndArrowCount !== arrowsPerEnd;
  const arrowCountWarning = sessionComplete
    ? null
    : getEndArrowCountWarning(
        visionPreview?.length ?? null,
        progress.currentEndArrowCount,
        arrowsPerEnd,
      );
  const displayedEndScore = sessionComplete ? progress.lastEndScore : progress.currentEndScore;
  const displayedEndArrowCount = sessionComplete
    ? progress.lastEndArrowCount
    : progress.currentEndArrowCount;

  return (
    <main className={`main-grid ${statsCollapsed ? 'stats-panel-collapsed' : ''}`}>
      <section className="panel primary-panel">
        <div className="section-header">
          <h2>{session.targetType} • {session.distance}m · {session.targetSize}</h2>
          <span>{session.sessionType}</span>
        </div>
        <div className="end-progress" role="status">
          <div className="end-progress-label">
            <strong>
              {sessionComplete
                ? `All ${session.plannedEnds} ends complete`
                : `End ${progress.currentEndNumber} of ${session.plannedEnds}`}
            </strong>
            <span>
              {progress.completedEnds} saved · {displayedEndArrowCount}/{arrowsPerEnd} arrows
              {sessionComplete ? ' in final end' : ' this end'}
            </span>
          </div>
          <progress
            value={progress.completedEnds}
            max={session.plannedEnds}
            aria-label={`${progress.completedEnds} of ${session.plannedEnds} ends saved`}
          />
        </div>
        <div className="stats-grid compact-grid">
          <StatCard label="Running total" value={`${progress.runningTotal} / ${progress.maxPossibleScore}`} />
          <StatCard
            label={sessionComplete ? 'Final end total' : 'Current end total'}
            value={`${displayedEndScore} · ${displayedEndArrowCount}/${arrowsPerEnd} arrows`}
          />
          <StatCard label="Arrows recorded" value={`${displayedEndArrowCount} / ${arrowsPerEnd}`} />
          <StatCard label="Average per arrow" value={progress.averageArrowScore.toFixed(2)} />
        </div>
        <div className="entry-methods session-layout">
          <div className="entry-card">
            <h4>Manual entry</h4>
            <TargetEditor
              arrows={arrows}
              previewArrows={visionPreview ?? undefined}
              onPreviewArrowsChange={onVisionPreviewChange}
              setArrows={setArrows}
              selectedArrowIds={selectedArrowIds}
              setSelectedArrowIds={setSelectedArrowIds}
              arrowsPerEnd={arrowsPerEnd}
            />
          </div>
          <div className="entry-card">
            <h4>Photo analysis</h4>
            <TargetPhotoUpload
              id="active-target-photo-upload"
              imageUploaded={Boolean(visionPhotoUrl)}
              analyzing={visionLoading}
              onChange={onVisionAnalysis}
            />
            {visionLoading ? <p className="muted" role="status">Analyzing target photo…</p> : null}
            {visionPhotoUrl && visionTarget ? (
              <TargetCircleEditor
                key={visionPhotoUrl}
                imageSrc={visionPhotoUrl}
                target={visionTarget}
                arrows={visionArrows}
                onTargetChange={onVisionTargetChange}
                onArrowsChange={onVisionArrowsChange}
              />
            ) : null}
            {visionPreview ? (
              <div className="vision-preview">
                <h5>{visionPreview.length} impact{visionPreview.length === 1 ? '' : 's'} detected</h5>
                {visionPreview.length ? (
                  <p className="muted">
                    {visionPreview.reduce((total, arrow) => total + arrow.score, 0)} points · Detected arrows are included when you save this end. Tap an arrow to select it, drag to move it, or use its red Delete button. Scores update from the circle.
                  </p>
                ) : <p className="muted">No arrows were identified in this photo.</p>}
              </div>
            ) : <p className="muted">Upload a target photo to review AI-detected impacts.</p>}
            {arrowCountWarning ? (
              <p className="alert" role="alert">{arrowCountWarning}</p>
            ) : null}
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
        {arrowCountWarning ? (
          <p className="alert" role="alert">{arrowCountWarning}</p>
        ) : null}
        <div className="end-actions">
          <button
            className="primary"
            onClick={onSaveEnd}
            disabled={sessionComplete || savingEnd || arrowCountIncomplete}
          >
            {savingEnd
              ? 'Saving end…'
              : sessionComplete
                ? 'Session complete'
                : overCapacity
                  ? 'Delete extra arrows to save'
                  : underCapacity
                    ? `Add ${arrowsPerEnd - progress.currentEndArrowCount} ${arrowsPerEnd - progress.currentEndArrowCount === 1 ? 'arrow' : 'arrows'} to continue`
                  : progress.currentEndNumber === session.plannedEnds
                    ? 'Save final end'
                    : 'Save end & next'}
          </button>
          {sessionComplete ? <p role="status">Your planned ends are complete.</p> : null}
          <button onClick={() => setArrows([])}>Clear arrows</button>
        </div>
      </section>

      <aside className={`panel side-panel ${statsCollapsed ? 'side-panel-collapsed' : ''}`}>
        <QuickStats sessions={sessions} collapsed={statsCollapsed} onToggleCollapse={onToggleStats} />
      </aside>
    </main>
  );
}
