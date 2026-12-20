import { useState } from 'react';
import type { SessionRecord } from '../lib/types';
import { isIndoorSession, sortSessionsByDate, summarizeSession } from '../lib/statistics';
import { ScoreChart, SessionEndChart, StatCard } from './WorkspaceWidgets';
import type { AIInsight } from '../lib/ai';

type ShotAnalysisScreenProps = {
  sessions: SessionRecord[];
  analysis: AIInsight | null;
  onReview: () => void;
  initialSessionId?: string | null;
};

export default function ShotAnalysisScreen({ sessions, analysis, onReview, initialSessionId }: ShotAnalysisScreenProps) {
  const initialSession = sessions.find((entry) => entry.id === initialSessionId) ?? null;
  const initialSetup = initialSession ? `${initialSession.distance}m · ${initialSession.targetSize}` : null;
  const [environment, setEnvironment] = useState<'outdoor' | 'indoor'>(
    initialSession && isIndoorSession(initialSession) ? 'indoor' : 'outdoor',
  );
  const [selectedSetup, setSelectedSetup] = useState<string | null>(initialSetup);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(initialSession?.id ?? null);

  if (!sessions.length) return <p className="muted">Create a session to view analytics.</p>;

  const insightGroups = analysis ? Object.entries(analysis) : [];
  const environmentSessions = sessions.filter((entry) => (isIndoorSession(entry) ? 'indoor' : 'outdoor') === environment);
  const setups = [...new Set(environmentSessions.map((entry) => `${entry.distance}m · ${entry.targetSize}`))];
  const activeSetup = setups.includes(selectedSetup ?? '') ? selectedSetup! : setups[0] ?? null;
  const matchingSessions = sortSessionsByDate(environmentSessions.filter(
    (entry) => `${entry.distance}m · ${entry.targetSize}` === activeSetup,
  ));
  const selectableSessions = matchingSessions.filter((entry) => entry.ends.length > 0);
  const selectedSession = selectableSessions.find((entry) => entry.id === selectedSessionId)
    ?? selectableSessions[selectableSessions.length - 1]
    ?? null;
  const isFocusedSession = Boolean(initialSessionId && selectedSession?.id === initialSessionId);
  const analysisSessions = isFocusedSession && selectedSession ? [selectedSession] : matchingSessions;
  const allEnds = analysisSessions.flatMap((entry) => entry.ends);
  const totalScore = allEnds.reduce((total, end) => total + end.totalScore, 0);
  const totalArrows = allEnds.reduce((total, end) => total + end.arrows.length, 0);
  const averageArrowScore = totalArrows ? totalScore / totalArrows : 0;
  const averageEndScore = allEnds.length ? totalScore / allEnds.length : 0;

  return (
    <>
      <div className="section-header"><h2>Shot analysis</h2></div>
      <div className="analysis-filters">
        <div className="environment-switch" role="group" aria-label="Filter by environment">
          <button
            type="button"
            className={environment === 'indoor' ? 'selected indoor' : ''}
            aria-pressed={environment === 'indoor'}
            onClick={() => {
              setEnvironment('indoor');
              setSelectedSetup(null);
              setSelectedSessionId(null);
            }}
          >
            Indoor
          </button>
          <button
            type="button"
            className={environment === 'outdoor' ? 'selected outdoor' : ''}
            aria-pressed={environment === 'outdoor'}
            onClick={() => {
              setEnvironment('outdoor');
              setSelectedSetup(null);
              setSelectedSessionId(null);
            }}
          >
            Outdoor
          </button>
        </div>
        {setups.length > 1 ? (
          <label className="analysis-setup-filter">
            Distance · target size
            <select value={activeSetup ?? ''} onChange={(event) => {
              setSelectedSetup(event.target.value);
              setSelectedSessionId(null);
            }}>
              {setups.map((setup) => <option key={setup} value={setup}>{setup}</option>)}
            </select>
          </label>
        ) : activeSetup ? <span className="analysis-setup-label">{activeSetup}</span> : null}
      </div>
      <div className="stats-grid">
        <StatCard label="Sessions" value={`${analysisSessions.length}`} />
        <StatCard label="Ends scored" value={`${allEnds.length}`} />
        <StatCard label="Total score" value={`${totalScore}`} />
        <StatCard label="Average arrow" value={averageArrowScore.toFixed(3)} />
        <StatCard label="Average end" value={averageEndScore.toFixed(1)} />
      </div>
      <div className="chart-card">
        <h3>{environment === 'indoor' ? 'Indoor' : 'Outdoor'} scores by round</h3>
        <p className="section-description">
          {isFocusedSession
            ? `Showing this session’s round scores at ${activeSetup ?? 'this setup'}.`
            : `One point per round, summing all ends, across ${matchingSessions.length} matching sessions at ${activeSetup ?? 'this setup'}.`
          } The score axis is zoomed to make round-to-round changes easier to see.
        </p>
        <ScoreChart sessions={analysisSessions} />
      </div>
      <div className="round-history">
        <div className="section-header">
          <div>
            <h3>Choose a session</h3>
            <p className="section-description">Select a session to see its end-by-end score trend.</p>
          </div>
        </div>
        {selectableSessions.length ? (
          <>
            <div className="round-session-picker">
              {selectableSessions.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`round-session-option ${selectedSession?.id === entry.id ? 'selected' : ''}`}
                  aria-pressed={selectedSession?.id === entry.id}
                  onClick={() => {
                    setSelectedSessionId(entry.id);
                  }}
                >
                  <span>
                    <strong>{entry.targetType}</strong>
                    <small>{new Date(entry.date).toLocaleDateString()} · {entry.distance}m · {entry.ends.length} ends</small>
                  </span>
                  <strong>{summarizeSession(entry).totalScore} pts</strong>
                </button>
              ))}
            </div>
            {selectedSession ? (
              <div className="session-end-trend">
                <div className="section-header">
                  <div>
                    <h4>{selectedSession.targetType} · {new Date(selectedSession.date).toLocaleDateString()}</h4>
                    <p className="section-description">{selectedSession.ends.length} ends · {summarizeSession(selectedSession).totalScore} total points</p>
                  </div>
                </div>
                <SessionEndChart ends={selectedSession.ends} arrowsPerEnd={selectedSession.arrowsPerEnd ?? 6} />
              </div>
            ) : null}
          </>
        ) : <p className="muted">No sessions are available for this setup yet.</p>}
      </div>
      
      <div className = "arrow-distribution">
        <h4>Arrow Distribution</h4>

      </div>  
        
      <div className="ai-panel">
        <button className="primary" onClick={onReview}>Ask AI for pattern review</button>
        {analysis ? (
          <div className="insight-box">
            {insightGroups.map(([key, value]) => (
              <div key={key}>
                <h5>{key}</h5>
                <ul>{value.map((entry) => <li key={entry}>{entry}</li>)}</ul>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
