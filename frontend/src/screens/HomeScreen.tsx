import type { SessionRecord } from '../lib/types';
import { getQuickStats, summarizeSession } from '../lib/statistics';

type HomeScreenProps = {
  sessions: SessionRecord[];
  onStartSession: () => void;
  onContinueSession: (sessionId: string) => void;
  onViewHistory: () => void;
  onAnalyzeSession: (sessionId: string) => void;
};

export default function HomeScreen({
  sessions,
  onStartSession,
  onContinueSession,
  onViewHistory,
  onAnalyzeSession,
}: HomeScreenProps) {
  const recentSessions = [...sessions].sort(
    (first, second) => new Date(second.date).getTime() - new Date(first.date).getTime(),
  );
  const activeSession = recentSessions.find((session) => session.ends.length < session.plannedEnds) ?? null;
  const stats = getQuickStats(sessions);
  const completedEnds = sessions.reduce((total, session) => total + session.ends.length, 0);

  return (
    <section className="home-dashboard" aria-label="Training home">
      <div className="home-hero">
        <div className="home-hero-copy">
          <p className="eyebrow">YOUR TRAINING, AT A GLANCE</p>
          <h2>{activeSession ? 'Ready to pick up where you left off?' : 'Make every end count.'}</h2>
          <p>
            Set up a round, keep your training moving, and see how your scores are adding up.
          </p>
          <div className="home-hero-actions">
            {activeSession ? (
              <button
                type="button"
                className="primary"
                onClick={() => onContinueSession(activeSession.id)}
              >
                Continue session <span aria-hidden="true">→</span>
              </button>
            ) : (
              <button type="button" className="primary" onClick={onStartSession}>
                Start a training session <span aria-hidden="true">→</span>
              </button>
            )}
            <button type="button" onClick={onViewHistory}>View past sessions</button>
          </div>
        </div>
        <div className="home-target-art" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <i />
        </div>
      </div>

      <div className="home-stat-grid" aria-label="Training summary">
        <div className="home-stat-card">
          <span>Sessions recorded</span>
          <strong>{sessions.length.toLocaleString()}</strong>
        </div>
        <div className="home-stat-card">
          <span>Ends completed</span>
          <strong>{completedEnds.toLocaleString()}</strong>
        </div>
        <div className="home-stat-card">
          <span>Arrows scored</span>
          <strong>{stats.careerArrows.toLocaleString()}</strong>
        </div>
        <div className="home-stat-card home-stat-highlight">
          <span>Career points</span>
          <strong>{stats.careerPoints.toLocaleString()}</strong>
        </div>
      </div>

      <div className="home-section-heading">
        <div>
          <p className="eyebrow">YOUR RANGE LOG</p>
          <h2>Recent sessions</h2>
        </div>
        {sessions.length > 0 ? (
          <button type="button" className="home-text-button" onClick={onViewHistory}>
            View all <span aria-hidden="true">→</span>
          </button>
        ) : null}
      </div>

      {recentSessions.length ? (
        <div className="home-session-list">
          {recentSessions.slice(0, 4).map((session) => {
            const summary = summarizeSession(session);
            const arrows = session.ends.reduce((total, end) => total + end.arrows.length, 0);
            const complete = session.ends.length >= session.plannedEnds;
            const arrowsPerEnd = session.arrowsPerEnd ?? 6;
            const maxScore = session.plannedEnds * arrowsPerEnd * 10;
            const progress = Math.min(100, (session.ends.length / session.plannedEnds) * 100);

            return (
              <article className="home-session-card" key={session.id}>
                <div className="home-session-main">
                  <div className="home-session-topline">
                    <span className={`home-session-status ${complete ? 'complete' : 'in-progress'}`}>
                      <span aria-hidden="true" />
                      {complete ? 'Complete' : 'In progress'}
                    </span>
                    <time dateTime={session.date}>
                      {new Date(session.date).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </time>
                  </div>
                  <h3>{session.targetType}</h3>
                  <p className="home-session-subtitle">
                    {session.distance} m <span aria-hidden="true">·</span> {session.bowDivision} <span aria-hidden="true">·</span> {session.sessionType}
                  </p>
                  <div
                    className="home-progress-track"
                    role="progressbar"
                    aria-label={`${session.ends.length} of ${session.plannedEnds} ends completed`}
                    aria-valuemin={0}
                    aria-valuemax={session.plannedEnds}
                    aria-valuenow={session.ends.length}
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <p className="home-session-progress">
                    {session.ends.length} of {session.plannedEnds} ends <span aria-hidden="true">·</span> {arrows} arrows
                  </p>
                </div>
                <div className="home-session-score">
                  <span>Score</span>
                  <strong>{summary.totalScore}<small> / {maxScore}</small></strong>
                  <button
                    type="button"
                    onClick={() => complete
                      ? onAnalyzeSession(session.id)
                      : onContinueSession(session.id)}
                  >
                    {complete ? 'Review analysis' : 'Continue'} <span aria-hidden="true">→</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="home-empty-state">
          <span className="home-empty-icon" aria-hidden="true">◎</span>
          <div>
            <h3>Your training history starts here</h3>
            <p>Create your first session to start tracking ends, arrows, and scores.</p>
          </div>
          <button type="button" className="primary" onClick={onStartSession}>Set up a session</button>
        </div>
      )}
    </section>
  );
}
