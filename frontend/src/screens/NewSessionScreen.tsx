import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import type { ArrowRecord, SessionRecord } from '../lib/types';
import TargetEditor from './TargetEditor';
import type { SessionForm } from './types';

const targetOptions = ['WA 122 cm', 'WA 100 cm', 'WA 80 cm', 'WA 60 cm', 'WA 40 cm'];

type NewSessionScreenProps = {
  form: SessionForm;
  setForm: Dispatch<SetStateAction<SessionForm>>;
  currentSession: SessionRecord | null;
  arrows: ArrowRecord[];
  setArrows: Dispatch<SetStateAction<ArrowRecord[]>>;
  selectedArrowId: string | null;
  setSelectedArrowId: Dispatch<SetStateAction<string | null>>;
  arrowsPerEnd: number;
  loading: boolean;
  visionLoading: boolean;
  visionPreview: ArrowRecord[] | null;
  onCreateSession: () => void;
  onVisionAnalysis: (event: ChangeEvent<HTMLInputElement>) => void;
  onApplyVisionDetections: () => void;
  onSaveEnd: () => void;
};

export default function NewSessionScreen({
  form,
  setForm,
  currentSession,
  arrows,
  setArrows,
  selectedArrowId,
  setSelectedArrowId,
  arrowsPerEnd,
  loading,
  visionLoading,
  visionPreview,
  onCreateSession,
  onVisionAnalysis,
  onApplyVisionDetections,
  onSaveEnd,
}: NewSessionScreenProps) {
  return (
    <>
      <div className="section-header"><h2>Session setup</h2></div>
      <div className="session-form">
        <label>
          Distance (m)
          <input type="number" value={form.distance} onChange={(event) => setForm({ ...form, distance: Number(event.target.value) })} />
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
            {targetOptions.map((option) => <option key={option} value={option}>{option}</option>)}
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
            {[122, 100, 80, 60, 40].map((size) => {
              const targetSize = `${size} cm`;
              return <option key={size} value={targetSize}>{targetSize}</option>;
            })}
          </select>
        </label>
        <label>
          Bow division
          <input value={form.bowDivision} onChange={(event) => setForm({ ...form, bowDivision: event.target.value })} />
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
          <select value={form.arrowsPerEnd} onChange={(event) => setForm({ ...form, arrowsPerEnd: Number(event.target.value) })}>
            <option value={3}>3</option>
            <option value={6}>6</option>
          </select>
        </label>
        <label>
          Session type
          <select value={form.sessionType} onChange={(event) => setForm({ ...form, sessionType: event.target.value })}>
            <option value="Practice">Practice</option>
            <option value="Competition">Competition</option>
            <option value="Warmup">Warmup</option>
          </select>
        </label>
        <label>
          Notes
          <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
        </label>
        <label>
          Weather
          <input value={form.weatherInfo} onChange={(event) => setForm({ ...form, weatherInfo: event.target.value })} />
        </label>
        <label>
          Equipment
          <input value={form.equipmentConfig} onChange={(event) => setForm({ ...form, equipmentConfig: event.target.value })} />
        </label>
        <button className="primary" onClick={onCreateSession} disabled={loading}>
          {loading ? 'Creating…' : 'Create session'}
        </button>
      </div>

      {currentSession ? (
        <>
          <div className="section-header compact-header">
            <h3>Current session</h3>
            <span>{currentSession.targetType} • {currentSession.distance}m · {currentSession.targetSize}</span>
          </div>
          <div className="entry-methods">
            <div className="entry-card">
              <h4>Manual entry</h4>
              <TargetEditor
                arrows={arrows}
                previewArrows={visionPreview ?? undefined}
                setArrows={setArrows}
                selectedArrowId={selectedArrowId}
                setSelectedArrowId={setSelectedArrowId}
                arrowsPerEnd={arrowsPerEnd}
              />
            </div>
            <div className="entry-card">
              <h4>Photo analysis</h4>
              <input type="file" accept="image/*" capture="environment" onChange={onVisionAnalysis} disabled={visionLoading} />
              {visionLoading ? <p className="muted" role="status">Analyzing target photo…</p> : null}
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
            </div>
          </div>
          <div className="end-actions">
            <button className="primary" onClick={onSaveEnd}>Save end</button>
            <button onClick={() => setArrows([])}>Clear arrows</button>
          </div>
        </>
      ) : null}
    </>
  );
}
