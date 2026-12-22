
import {
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import type { ScorecardExtraction, TargetGeometry, VisionArrow } from '../lib/ai';
import { getEndArrowCountWarning } from '../lib/sessionProgress';
import type { ArrowRecord, SessionRecord } from '../lib/types';
import TargetCircleEditor from './TargetCircleEditor';
import TargetEditor from './TargetEditor';
import TargetPhotoUpload from './TargetPhotoUpload';
import type { SessionForm } from './types';

const targetOptions = ['WA 122 cm', 'WA 100 cm', 'WA 80 cm', 'WA 60 cm', 'WA 40 cm'];

type NewSessionScreenProps = {
  form: SessionForm;
  setForm: Dispatch<SetStateAction<SessionForm>>;
  currentSession: SessionRecord | null;
  arrows: ArrowRecord[];
  setArrows: Dispatch<SetStateAction<ArrowRecord[]>>;
  selectedArrowIds: string[];
  setSelectedArrowIds: Dispatch<SetStateAction<string[]>>;
  arrowsPerEnd: number;
  loading: boolean;
  visionLoading: boolean;
  visionPreview: ArrowRecord[] | null;
  visionPhotoUrl: string | null;
  visionTarget: TargetGeometry | null;
  visionArrows: VisionArrow[];
  scorecardImport: ScorecardExtraction | null;
  scorecardLoading: boolean;
  scorecardError: string;
  scorecardDate: string;
  onScorecardDateChange: (date: string) => void;
  onScorecardImage: (event: ChangeEvent<HTMLInputElement>) => void;
  onScorecardScoreChange: (endIndex: number, arrowIndex: number, score: number | null) => void;
  onDiscardScorecardImport: () => void;
  onCreateSession: () => void;
  onVisionAnalysis: (event: ChangeEvent<HTMLInputElement>) => void;
  onVisionTargetChange: (target: TargetGeometry) => void;
  onVisionArrowsChange: (arrows: VisionArrow[]) => void;
  onVisionPreviewChange: (arrows: ArrowRecord[]) => void;
  onSaveEnd: () => void;
};

export default function NewSessionScreen({
  form,
  setForm,
  currentSession,
  arrows,
  setArrows,
  selectedArrowIds,
  setSelectedArrowIds,
  arrowsPerEnd,
  loading,
  visionLoading,
  visionPreview,
  visionPhotoUrl,
  visionTarget,
  visionArrows,
  scorecardImport,
  scorecardLoading,
  scorecardError,
  scorecardDate,
  onScorecardDateChange,
  onScorecardImage,
  onScorecardScoreChange,
  onDiscardScorecardImport,
  onCreateSession,
  onVisionAnalysis,
  onVisionTargetChange,
  onVisionArrowsChange,
  onVisionPreviewChange,
  onSaveEnd,
}: NewSessionScreenProps) {
  const scorecardInputRef = useRef<HTMLInputElement>(null);
  const [isScorecardDragging, setIsScorecardDragging] = useState(false);

  const handleScorecardDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsScorecardDragging(false);

    const file = event.dataTransfer.files[0];
    const input = scorecardInputRef.current;

    if (!file || !input || scorecardLoading) return;

    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;

    onScorecardImage({
      target: input,
      currentTarget: input,
    } as ChangeEvent<HTMLInputElement>);
  };

  const handleDropzoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      scorecardInputRef.current?.click();
    }
  };

  const scorecardImportReady = !scorecardImport || (
    scorecardImport.ends.length > 0
    && scorecardImport.ends.length <= form.ends
    && scorecardImport.ends.every((end) => (
      end.arrows.length > 0
      && end.arrows.length <= form.arrowsPerEnd
      && end.arrows.every((arrow) => (
        arrow.score !== null
        && Number.isInteger(arrow.score)
        && arrow.score >= 0
        && arrow.score <= 10
      ))
    ))
  );

  const hasInvalidImportedScore = scorecardImport?.ends.some((end) => end.arrows.some((arrow) => (
    arrow.score === null
    || !Number.isInteger(arrow.score)
    || arrow.score < 0
    || arrow.score > 10
  )));

  const arrowsPerEndOptions = [...new Set([3, 6, form.arrowsPerEnd])].sort((a, b) => a - b);
  const availableTargetOptions = [...new Set([form.targetType, ...targetOptions])];
  const availableTargetSizes = [...new Set([form.targetSize, '122 cm', '100 cm', '80 cm', '60 cm', '40 cm'])];
  const draftArrowCount = arrows.length + (visionPreview?.length ?? 0);
  const draftOverCapacity = draftArrowCount > arrowsPerEnd;
  const draftUnderCapacity = draftArrowCount < arrowsPerEnd;
  const draftArrowWarning = getEndArrowCountWarning(
    visionPreview?.length ?? null,
    draftArrowCount,
    arrowsPerEnd,
  );

  return (
    <>
      <div className="section-header">
        <h2>Session setup</h2>
      </div>

          <section className="scorecard-import-card" aria-labelledby="scorecard-import-title">
      <div className="scorecard-import-intro">
        <h3 id="scorecard-import-title">
          Import a scorecard
          <span className="beta-badge">BETA</span>
        </h3>

        <p className="section-description">
          Upload a scorecard PDF or image. ARXFORM will extract your scores
          for you to review before saving.
        </p>

        <p className="scorecard-ai-disclaimer">
          AI scorecard reading may be inaccurate. Please double-check all
          extracted information and scores before saving your session.
        </p>
      </div>

        <div
          className={`scorecard-dropzone ${isScorecardDragging ? 'is-dragging' : ''} ${scorecardLoading ? 'is-uploading' : ''}`}
          role="button"
          tabIndex={scorecardLoading ? -1 : 0}
          aria-label="Choose or drop a scorecard file"
          aria-disabled={scorecardLoading}
          onClick={() => {
            if (!scorecardLoading) scorecardInputRef.current?.click();
          }}
          onKeyDown={handleDropzoneKeyDown}
          onDragEnter={(event) => {
            event.preventDefault();
            if (!scorecardLoading) setIsScorecardDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!scorecardLoading) setIsScorecardDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              setIsScorecardDragging(false);
            }
          }}
          onDrop={handleScorecardDrop}
        >
          <input
            ref={scorecardInputRef}
            className="scorecard-file-input"
            type="file"
            accept="application/pdf,.pdf,image/*,.heic,.heif"
            onChange={onScorecardImage}
            disabled={scorecardLoading}
          />

          {scorecardLoading ? (
            <div className="scorecard-upload-loading" role="status" aria-live="polite">
              <div className="scorecard-loading-spinner" />
              <div className="scorecard-loading-copy">
                <strong>Reading your scorecard</strong>
                <span>Extracting arrows and scores. This may take a moment.</span>
              </div>
              <div className="scorecard-loading-track">
                <div className="scorecard-loading-bar" />
              </div>
            </div>
          ) : (
            <>
              <div className="scorecard-upload-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 16V4" />
                  <path d="m7 9 5-5 5 5" />
                  <path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2" />
                </svg>
              </div>

              <div className="scorecard-dropzone-copy">
                <strong>
                  {isScorecardDragging
                    ? 'Drop your scorecard here'
                    : 'Drag and drop your scorecard'}
                </strong>
                <span>or click to browse your files</span>
              </div>

              <div className="scorecard-file-formats">
                <span>PDF</span>
                <span>PNG</span>
                <span>JPG</span>
                <span>WEBP</span>
                <span>HEIC</span>
              </div>
            </>
          )}
        </div>

        {scorecardError ? (
          <p className="alert" role="alert">{scorecardError}</p>
        ) : null}

        {scorecardImport ? (
          <div className="scorecard-import-review">
            <div className="scorecard-import-heading">
              <h4>Review extracted scores</h4>
              <button type="button" onClick={onDiscardScorecardImport}>
                Discard import
              </button>
            </div>

            <label>
              Session date (optional)
              <input
                type="date"
                value={scorecardDate}
                onChange={(event) => onScorecardDateChange(event.target.value)}
              />
            </label>

            <p className="muted">
              Verify the session details below. Check each extracted score;
              unreadable entries are left blank and must be corrected before saving.
            </p>

            {hasInvalidImportedScore ? (
              <p className="alert" role="status">
                Complete every arrow score and make sure each value is a whole number from 0 to 10.
              </p>
            ) : null}

            {scorecardImport.ends.map((end, endIndex) => {
              const extractedTotal = end.arrows.reduce(
                (total, arrow) => total + (arrow.score ?? 0),
                0,
              );

              return (
                <fieldset className="scorecard-import-end" key={`${end.endNumber}-${endIndex}`}>
                  <legend>
                    End {end.endNumber}
                    {end.arrows.every((arrow) => arrow.score !== null)
                      ? ` · ARXFORM sum ${extractedTotal}`
                      : ''}
                  </legend>

                  {end.arrows.length ? (
                    <div className="scorecard-import-arrows">
                      {end.arrows.map((arrow, arrowIndex) => (
                        <label key={arrowIndex}>
                          Arrow {arrowIndex + 1}
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={1}
                            value={arrow.score ?? ''}
                            aria-label={`End ${end.endNumber}, arrow ${arrowIndex + 1} score`}
                            onChange={(event) => {
                              const value = event.target.value === ''
                                ? null
                                : Number(event.target.value);

                              onScorecardScoreChange(endIndex, arrowIndex, value);
                            }}
                          />
                          {arrow.isX ? <small>X</small> : null}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No arrow scores were read for this end.</p>
                  )}
                </fieldset>
              );
            })}

            {!scorecardImport.ends.length ? (
              <p className="alert">No ends were recognized. Try a clearer scorecard image.</p>
            ) : null}

            {scorecardImport.ends.some((end) => end.arrows.length > form.arrowsPerEnd) ? (
              <p className="alert">
                Increase “Arrows per end” below to fit all extracted arrows.
              </p>
            ) : null}

            {scorecardImport.ends.length > form.ends ? (
              <p className="alert">
                Increase “Number of ends” below to include every extracted end.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="session-form">
        <label>
          Distance (m)
          <input
            type="number"
            value={form.distance}
            onChange={(event) => setForm({ ...form, distance: Number(event.target.value) })}
          />
        </label>

        <label>
          Target type
          <select
            value={form.targetType}
            onChange={(event) => {
              const targetType = event.target.value;
              const targetSize = targetType.match(/\d+\s?cm/i)?.[0] ?? form.targetSize;
              setForm({ ...form, targetType, targetSize });
            }}
          >
            {availableTargetOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>

        <label>
          Target size
          <select
            value={form.targetSize}
            onChange={(event) => {
              const targetSize = event.target.value;
              setForm({ ...form, targetSize, targetType: `WA ${targetSize}` });
            }}
          >
            {availableTargetSizes.map((targetSize) => (
              <option key={targetSize} value={targetSize}>{targetSize}</option>
            ))}
          </select>
        </label>

        <label>
          Bow division
          <input
            value={form.bowDivision}
            onChange={(event) => setForm({ ...form, bowDivision: event.target.value })}
          />
        </label>

        <label>
          Number of ends
          <input
            type="number"
            min={1}
            step={1}
            value={form.ends}
            onChange={(event) => setForm({ ...form, ends: Number(event.target.value) })}
          />
        </label>

        <label>
          Arrows per end
          <select
            value={form.arrowsPerEnd}
            onChange={(event) => setForm({ ...form, arrowsPerEnd: Number(event.target.value) })}
          >
            {arrowsPerEndOptions.map((count) => (
              <option key={count} value={count}>{count}</option>
            ))}
          </select>
        </label>

        <label>
          Session type
          <select
            value={form.sessionType}
            onChange={(event) => setForm({ ...form, sessionType: event.target.value })}
          >
            <option value="Practice">Practice</option>
            <option value="Competition">Competition</option>
            <option value="Warmup">Warmup</option>
          </select>
        </label>

        <label>
          Notes
          <textarea
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
        </label>

        <label>
          Weather
          <input
            value={form.weatherInfo}
            onChange={(event) => setForm({ ...form, weatherInfo: event.target.value })}
          />
        </label>

        <label>
          Equipment
          <input
            value={form.equipmentConfig}
            onChange={(event) => setForm({ ...form, equipmentConfig: event.target.value })}
          />
        </label>

        <button
          className="primary"
          onClick={onCreateSession}
          disabled={loading || !scorecardImportReady}
        >
          {loading
            ? 'Creating…'
            : scorecardImport
              ? 'Create session from scorecard'
              : 'Create session'}
        </button>
      </div>

      {currentSession ? (
        <>
          <div className="section-header compact-header">
            <h3>Current session</h3>
            <span>
              {currentSession.targetType} • {currentSession.distance}m · {currentSession.targetSize}
            </span>
          </div>

          <div className="entry-methods">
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
                id="session-target-photo-upload"
                imageUploaded={Boolean(visionPhotoUrl)}
                analyzing={visionLoading}
                onChange={onVisionAnalysis}
              />

              {visionLoading ? (
                <p className="muted" role="status">Analyzing target photo…</p>
              ) : null}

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
                  <h5>
                    {visionPreview.length} impact{visionPreview.length === 1 ? '' : 's'} detected
                  </h5>

                  {visionPreview.length ? (
                    <p className="muted">
                      {visionPreview.reduce((total, arrow) => total + arrow.score, 0)} points · Detected arrows are included when you save this end. Scores update from the circle.
                    </p>
                  ) : (
                    <p className="muted">No arrows were identified in this photo.</p>
                  )}
                </div>
              ) : (
                <p className="muted">
                  Upload a target photo to review AI-detected impacts.
                </p>
              )}
              {draftArrowWarning ? (
                <p className="alert" role="alert">{draftArrowWarning}</p>
              ) : null}
            </div>
          </div>

          {draftArrowWarning ? (
            <p className="alert" role="alert">{draftArrowWarning}</p>
          ) : null}
          <div className="end-actions">
            <button
              className="primary"
              onClick={onSaveEnd}
              disabled={draftArrowCount !== arrowsPerEnd || currentSession.ends.length >= currentSession.plannedEnds}
            >
              {currentSession.ends.length >= currentSession.plannedEnds
                ? 'Session complete'
                : draftOverCapacity
                  ? 'Delete extra arrows to save'
                  : draftUnderCapacity
                    ? `Add ${arrowsPerEnd - draftArrowCount} ${arrowsPerEnd - draftArrowCount === 1 ? 'arrow' : 'arrows'} to continue`
                : currentSession.ends.length + 1 === currentSession.plannedEnds
                  ? 'Save final end'
                  : 'Save end & next'}
            </button>
            <button onClick={() => setArrows([])}>Clear arrows</button>
          </div>
        </>
      ) : null}
    </>
  );
}
