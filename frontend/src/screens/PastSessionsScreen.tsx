import type { SessionRecord } from '../lib/types';
import { summarizeSession } from '../lib/statistics';
import { StatCard } from './WorkspaceWidgets';

type PastSessionsScreenProps = {
  sessions: SessionRecord[];
  recordedArrowCount: number;
  bestSessionScore: number;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
};

export default function PastSessionsScreen({
  sessions,
  recordedArrowCount,
  bestSessionScore,
  onSelectSession,
  onDeleteSession,
}: PastSessionsScreenProps) {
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
          <span role="columnheader">Review</span>
          <span role="columnheader">Delete</span>
        </div>
        {sessions.length ? [...sessions].reverse().map((session) => {
          const summary = summarizeSession(session);
          const arrowCount = session.ends.reduce((total, end) => total + end.arrows.length, 0);
          return (
            <div key={session.id} className="history-row" role="row">
              <strong role="cell">{new Date(session.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
              <span role="cell">{session.targetType}</span>
              <span role="cell">{session.distance} m</span>
              <span role="cell">{arrowCount}</span>
              <strong role="cell">{summary.totalScore}</strong>
              <button className="history-action history-review-button" role="cell" onClick={() => onSelectSession(session.id)}>
                View session <span aria-hidden="true">→</span>
              </button>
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
          );
        }) : <p className="empty-state">Your saved sessions will appear here.</p>}
      </div>
    </>
  );
}
