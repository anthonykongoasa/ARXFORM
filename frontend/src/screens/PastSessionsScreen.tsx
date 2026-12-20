import { Fragment, useState } from 'react';
import type { FormEvent } from 'react';
import type { SessionDetailsUpdate, SessionRecord } from '../lib/types';
import { summarizeSession } from '../lib/statistics';
import { StatCard } from './WorkspaceWidgets';

type SessionDetailsDraft = Omit<SessionDetailsUpdate, 'date'> & { date: string };

type PastSessionsScreenProps = {
  sessions: SessionRecord[];
  recordedArrowCount: number;
  bestSessionScore: number;
  onAnalyzeSession: (sessionId: string) => void;
  onUpdateSession: (sessionId: string, updates: SessionDetailsUpdate) => Promise<void>;
  onPrintScorecard: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
};

export default function PastSessionsScreen({
  sessions,
  recordedArrowCount,
  bestSessionScore,
  onAnalyzeSession,
  onUpdateSession,
  onPrintScorecard,
  onDeleteSession,
}: PastSessionsScreenProps) {
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SessionDetailsDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const startEditing = (session: SessionRecord) => {
    const date = new Date(session.date);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    setEditingSessionId(session.id);
    setDraft({
      date: date.toISOString().slice(0, 10),
      distance: session.distance,
      targetSize: session.targetSize,
      bowDivision: session.bowDivision,
    });
    setSaveError('');
  };

  const saveSessionDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingSessionId || !draft) return;

    setSaving(true);
    setSaveError('');
    try {
      await onUpdateSession(editingSessionId, {
        ...draft,
        date: new Date(`${draft.date}T12:00:00`).toISOString(),
      });
      setEditingSessionId(null);
      setDraft(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to update this session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="stats-grid history-kpis">
        <StatCard label="Sessions recorded" value={`${sessions.length}`} />
        <StatCard label="Arrows scored" value={`${recordedArrowCount}`} />
        <StatCard label="Best session score" value={`${bestSessionScore}`} />
      </div>
      <div className="section-header">
        <div>
          <h2>Past sessions</h2>
          <p className="section-description">{sessions.length} recorded session{sessions.length === 1 ? '' : 's'}</p>
        </div>
      </div>
      <div className="history-table" role="table" aria-label="Past training sessions">
        <div className="history-row history-header" role="row">
          <span role="columnheader">Date</span>
          <span role="columnheader">Round</span>
          <span role="columnheader">Distance</span>
          <span role="columnheader">Arrows</span>
          <span role="columnheader">Score</span>
          <span role="columnheader">Session</span>
          <span role="columnheader">Delete</span>
        </div>
        {sessions.length ? [...sessions].reverse().map((session) => {
          const summary = summarizeSession(session);
          const arrowCount = session.ends.reduce((total, end) => total + end.arrows.length, 0);
          return (
            <Fragment key={session.id}>
              <div className="history-row" role="row">
                <strong role="cell">{new Date(session.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                <span role="cell">{session.targetType}</span>
                <span role="cell">{session.distance} m</span>
                <span role="cell">{arrowCount}</span>
                <strong role="cell">{summary.totalScore}</strong>
                <div className="history-session-actions" role="cell">
                  <button type="button" className="history-action history-review-button" onClick={() => onAnalyzeSession(session.id)} title="Analyze session">
                    Analysis <span aria-hidden="true">→</span>
                  </button>
                  <button type="button" className="history-action history-print-button" onClick={() => onPrintScorecard(session.id)} title="Open printable scorecard">
                    Printable scorecard
                  </button>
                  <button type="button" className="history-action history-edit-button" onClick={() => startEditing(session)} title="Edit session details">
                    Edit details
                  </button>
                </div>
                <button
                  type="button"
                  className="history-delete-button"
                  role="cell"
                  aria-label={`Delete ${session.targetType} session from ${new Date(session.date).toLocaleDateString()}`}
                  onClick={() => onDeleteSession(session.id)}
                >
                  Delete
                </button>
              </div>
              {editingSessionId === session.id && draft ? (
                <form className="history-edit-form" onSubmit={saveSessionDetails}>
                  <label>
                    Date
                    <input
                      type="date"
                      required
                      value={draft.date}
                      onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                    />
                  </label>
                  <label>
                    Distance (m)
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      required
                      value={draft.distance}
                      onChange={(event) => setDraft({ ...draft, distance: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    Face size
                    <select
                      value={draft.targetSize}
                      onChange={(event) => setDraft({ ...draft, targetSize: event.target.value })}
                    >
                      {[...new Set([draft.targetSize, '122 cm', '100 cm', '80 cm', '60 cm', '40 cm'])].map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Bow division
                    <input
                      required
                      maxLength={80}
                      value={draft.bowDivision}
                      onChange={(event) => setDraft({ ...draft, bowDivision: event.target.value })}
                    />
                  </label>
                  {saveError ? <p className="alert" role="alert">{saveError}</p> : null}
                  <div className="history-edit-actions">
                    <button type="button" onClick={() => {
                      setEditingSessionId(null);
                      setDraft(null);
                      setSaveError('');
                    }} disabled={saving}>
                      Cancel
                    </button>
                    <button type="submit" className="primary" disabled={saving || !draft.date || !Number.isFinite(draft.distance) || draft.distance <= 0}>
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                </form>
              ) : null}
            </Fragment>
          );
        }) : <p className="empty-state">Your saved sessions will appear here.</p>}
      </div>
    </>
  );
}
