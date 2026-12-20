import { useEffect, useMemo, useState } from 'react';
import { detectArrows, buildFallbackAiInsight, validateAiInsight } from './lib/ai';
import { sortSessionsByDate, summarizeSession } from './lib/statistics';
import { normalizePointFromTargetImage, scoreArrowAtNormalizedDistance } from './lib/target';
import type { ArrowRecord, SessionRecord } from './lib/types';
import ActiveTrainingSessionScreen from './screens/ActiveTrainingSessionScreen';
import LoginScreen from './screens/LoginScreen';
import NewSessionScreen from './screens/NewSessionScreen';
import PastSessionsScreen from './screens/PastSessionsScreen';
import ShotAnalysisScreen from './screens/ShotAnalysisScreen';
import ScreensDirectory from './screens/ScreensDirectory';
import { QuickStats, StatCard } from './screens/WorkspaceWidgets';
import type { PreviewableScreen, SessionForm, WorkspaceTab } from './screens/types';

const defaultSessionForm: SessionForm = {
  distance: 50,
  targetSize: '122 cm',
  targetType: 'WA 122 cm',
  bowDivision: 'Olympic Recurve',
  sessionType: 'Practice',
  arrowsPerEnd: 6,
  ends: 12,
  notes: '',
  weatherInfo: '',
  equipmentConfig: '',
};

function App() {
  const [isDemoLoggedIn, setIsDemoLoggedIn] = useState(() => sessionStorage.getItem('form-demo-session') === 'active');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionForm, setSessionForm] = useState(defaultSessionForm);
  const [arrows, setArrows] = useState<ArrowRecord[]>([]);

  const [selectedArrowId, setSelectedArrowId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('new');
  const [viewMode, setViewMode] = useState<'setup' | 'session'>('setup');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [statsCollapsed, setStatsCollapsed] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);
  const [visionPreview, setVisionPreview] = useState<ArrowRecord[] | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currentSession = sessions.find((session) => session.id === currentSessionId) ?? null;
  const arrowsPerEnd = currentSession?.arrowsPerEnd ?? sessionForm.arrowsPerEnd;
  const plannedEnds = currentSession?.plannedEnds ?? sessionForm.ends;
  const currentEndNumber = (currentSession?.ends.length ?? 0) + 1;

  const continueToDemo = () => {
    sessionStorage.setItem('form-demo-session', 'active');
    setIsDemoLoggedIn(true);
  };

  const signOut = () => {
    sessionStorage.removeItem('form-demo-session');
    setIsDemoLoggedIn(false);
  };

  const loadSessions = async () => {
    try {
      const response = await fetch('/api/sessions');
      const data = await response.json();
      setSessions(sortSessionsByDate(data));
    } catch (err) {
      setError('Unable to reach the training data API.');
    }
  };

  useEffect(() => {
    if (isDemoLoggedIn) void loadSessions();
  }, [isDemoLoggedIn]);

  const saveEnd = async () => {
    if (!currentSessionId) {
      setError('Create a session before saving an end.');
      return;
    }
    if (currentSession != null && currentSession.ends.length >= currentSession.plannedEnds) {
      setError(`This session is limited to ${currentSession.plannedEnds} ends.`);
      return;
    }
    if (arrows.length > arrowsPerEnd) {
      setError(`An end can contain no more than ${arrowsPerEnd} arrows.`);
      return;
    }
    // because of the may be null error
    if (!currentSession) {
      return;
    }

    const payload = {
      endNumber: currentSession.ends.length + 1,
      arrows: arrows.map((arrow, index) => ({
        ...arrow,
        arrowNumber: index + 1,
        score: Math.max(0, Math.min(10, arrow.score)),
      })),
    };

    const response = await fetch(`/api/sessions/${currentSessionId}/ends`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.json();
      setError(typeof body.message === 'string' ? body.message : 'Unable to save the end.');
      return;
    }

    setArrows([]);
    setSelectedArrowId(null);
    setVisionPreview(null);
    await loadSessions();
  };

  const createSession = async () => {
    if (!Number.isInteger(sessionForm.ends) || sessionForm.ends < 1) {
      setError('Enter a whole number of planned ends greater than zero.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...sessionForm,
          plannedEnds: sessionForm.ends,
          date: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error('Create session failed');
      }

      const created = await response.json();
      setSessions((current) => sortSessionsByDate([...current, created]));
      setCurrentSessionId(created.id);
      setArrows([]);
      setVisionPreview(null);
      setViewMode('session');
      setActiveTab('new');
      await loadSessions();
    } catch (err) {
      setError('Unable to create the training session.');
    } finally {
      setLoading(false);
    }
  };

  const deleteSession = async (sessionId: string) => {
    const session = sessions.find((entry) => entry.id === sessionId);
    if (!session) return;
    const confirmed = window.confirm(`Delete "${session.targetType}" from ${new Date(session.date).toLocaleDateString()}? This will permanently remove the session and its scores.`);
    if (!confirmed) return;

    setError('');
    try {
      const response = await fetch(`/api/sessions/${sessionId}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(typeof body.message === 'string' ? body.message : 'Unable to delete the session.');
      }

      setSessions((current) => current.filter((entry) => entry.id !== sessionId));
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null);
        setArrows([]);
        setSelectedArrowId(null);
        setVisionPreview(null);
        setViewMode('setup');
        setActiveTab('history');
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the session.');
    }
  };

  const runVisionAnalysis = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setError('');
      setVisionPreview(null);
      setVisionLoading(true);

      const detection = await detectArrows(file);
      const detectedArrows = detection.arrows.map((arrow, index) => {
        const { radialDistance, ...point } = normalizePointFromTargetImage(
          arrow.x,
          arrow.y,
          detection.target.center.x,
          detection.target.center.y,
          detection.target.radius,
        );

        return {
          id: crypto.randomUUID(),
          arrowNumber: arrows.length + index + 1,
          ...point,
          score: scoreArrowAtNormalizedDistance(radialDistance),
          detectionMethod: 'ai' as const,
          coordinatesRecorded: true,
          confidence: arrow.confidence,
        };
      });
      setVisionPreview(detectedArrows);
    } catch (error) {
      console.error('Vision analysis failed:', error);
      setVisionPreview(null);
      setError('Unable to analyze target image. Check that GEMMA is available and the photo contains a visible target.');
    } finally {
      setVisionLoading(false);
      event.target.value = '';
    }
  };

  const applyVisionDetections = () => {
    if (!visionPreview?.length || arrows.length + visionPreview.length > arrowsPerEnd) return;

    setArrows((current) => [
      ...current,
      ...visionPreview.map((arrow, index) => ({
        ...arrow,
        arrowNumber: current.length + index + 1,
      })),
    ]);
    setSelectedArrowId(null);
    setVisionPreview(null);
    setError('');
  };

  const handleAiReview = async () => {
    const targetSession = currentSession ?? sessions[0];
    if (!targetSession) return;

    const summary = summarizeSession(targetSession);

    try {
      const response = await fetch('/api/ai/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentSession: summary,
          previousSessions: sessions.slice(-3).map((item) => summarizeSession(item)),
          notes: targetSession.notes,
        }),
      });

      const body = await response.json();
      const insight = validateAiInsight(body);
      setAnalysis(insight);
    } catch (err) {
      setAnalysis(buildFallbackAiInsight());
    }
  };

  const selectedSession = useMemo(() => sessions[sessions.length - 1] ?? null, [sessions]);

  const totalSavedScore = currentSession?.ends.reduce((sum, end) => sum + end.totalScore, 0) ?? 0;
  const runningScore = arrows.reduce((total, arrow) => total + arrow.score, 0);
  const completedArrowCount = currentSession ? currentSession.ends.reduce((total, end) => total + end.arrows.length, 0) : 0;
  const totalArrowCount = completedArrowCount + arrows.length;
  const runningAverage = totalArrowCount ? (totalSavedScore + runningScore) / totalArrowCount : 0;
  const totalSessionScore = totalSavedScore + runningScore;
  const totalPossibleScore = plannedEnds * arrowsPerEnd * 10;

  if (!isDemoLoggedIn) {
    return <LoginScreen onContinue={continueToDemo} />;
  }

  if (viewMode === 'session' && currentSession) {
    return (
      <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <WorkspaceSidebar
          activeTab="new"
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
          onSelect={(tab) => {
            setViewMode('setup');
            setActiveTab(tab);
          }}
        />
        <div className="workspace-main">
          <header className="topbar">
            <div className="breadcrumb"><span>My workspace</span><span aria-hidden="true">/</span><strong>Training session</strong></div>
            <div className="workspace-account">
              <span className="workspace-user"><span className="avatar">A</span>Athlete workspace</span>
              <button className="sign-out-button" onClick={signOut}>Exit demo</button>
            </div>
          </header>

          <div className="page-heading">
            <div>
              <p className="eyebrow">Athlete / Training workspace</p>
              <h1>Active training session</h1>
              <p className="page-description">{currentSession.targetType} · {currentSession.distance} m · {new Date(currentSession.date).toLocaleDateString()}</p>
            </div>
            <button onClick={() => {
              setViewMode('setup');
              setActiveTab('new');
            }}>Back to setup</button>
          </div>

          <ActiveTrainingSessionScreen
            session={currentSession}
            sessions={sessions}
            statsCollapsed={statsCollapsed}
            onToggleStats={() => setStatsCollapsed((collapsed) => !collapsed)}
            arrows={arrows}
            setArrows={setArrows}
            selectedArrowId={selectedArrowId}
            setSelectedArrowId={setSelectedArrowId}
            arrowsPerEnd={arrowsPerEnd}
            currentEndNumber={currentEndNumber}
            totalSessionScore={totalSessionScore}
            runningScore={runningScore}
            totalPossibleScore={totalPossibleScore}
            runningAverage={runningAverage}
            visionPreview={visionPreview}
            visionLoading={visionLoading}
            visionError={error}
            onVisionAnalysis={runVisionAnalysis}
            onApplyVisionDetections={applyVisionDetections}
            onSaveEnd={saveEnd}
          />
        </div>
      </div>
    );
  }

  const pageTitle = activeTab === 'history'
    ? 'Past sessions'
    : activeTab === 'analysis'
      ? 'Shot analysis'
      : activeTab === 'screens'
        ? 'Screens'
      : 'New session';
  const pageDescription = activeTab === 'history'
    ? 'Browse scored rounds and review your range work.'
    : activeTab === 'analysis'
      ? 'Inspect your scoring patterns and session trends.'
      : activeTab === 'screens'
        ? 'A directory of the ARXFORM workspace screens.'
      : 'Set up a round and start recording your shots.';
  const recordedArrowCount = sessions.reduce(
    (total, session) => total + session.ends.reduce((endTotal, end) => endTotal + end.arrows.length, 0),
    0,
  );
  const bestSessionScore = Math.max(0, ...sessions.map((session) => summarizeSession(session).totalScore));

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <WorkspaceSidebar
        activeTab={activeTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onSelect={setActiveTab}
      />
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb"><span>My workspace</span><span aria-hidden="true">/</span><strong>{pageTitle}</strong></div>
          <div className="workspace-account">
            <span className="workspace-user"><span className="avatar">A</span>Athlete workspace</span>
            <button className="sign-out-button" onClick={signOut}>Exit demo</button>
          </div>
        </header>

        <div className="page-heading">
          <div>
            <p className="eyebrow">{activeTab === 'analysis' ? 'Performance / Target review' : activeTab === 'screens' ? 'Workspace / Screen directory' : 'Athlete / Training workspace'}</p>
            <h1>{pageTitle}</h1>
            <p className="page-description">{pageDescription}</p>
          </div>
          {activeTab === 'new' ? (
            <span className="today-label">{new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          ) : null}
        </div>

        {error ? <div className="alert">{error}</div> : null}

      <main className={`main-grid ${activeTab === 'new' || activeTab === 'history' ? 'focus-workspace-grid' : ''} ${statsCollapsed ? 'stats-panel-collapsed' : ''}`}>
        <section className={`panel primary-panel ${activeTab === 'new' ? 'new-session-content' : ''} ${activeTab === 'history' ? 'past-sessions-content' : ''}`}>
          {activeTab === 'screens' ? (
            <ScreensDirectory onOpenScreen={(screen: PreviewableScreen) => {
              if (screen === 'login') {
                signOut();
                return;
              }
              if (screen === 'session' && currentSession) {
                setActiveTab('new');
                setViewMode('session');
                return;
              }
              if (screen === 'session' && selectedSession) {
                setCurrentSessionId(selectedSession.id);
                setActiveTab('new');
                setViewMode('session');
                return;
              }
              setActiveTab(screen === 'session' ? 'new' : screen);
              setViewMode('setup');
            }} />
          ) : null}

          {activeTab === 'new' ? (
            <NewSessionScreen
              form={sessionForm}
              setForm={setSessionForm}
              currentSession={currentSession}
              arrows={arrows}
              setArrows={setArrows}
              selectedArrowId={selectedArrowId}
              setSelectedArrowId={setSelectedArrowId}
              arrowsPerEnd={arrowsPerEnd}
              loading={loading}
              visionLoading={visionLoading}
              visionPreview={visionPreview}
              onCreateSession={createSession}
              onVisionAnalysis={runVisionAnalysis}
              onApplyVisionDetections={applyVisionDetections}
              onSaveEnd={saveEnd}
            />
          ) : null}

          {activeTab === 'history' ? (
            <PastSessionsScreen
              sessions={sessions}
              recordedArrowCount={recordedArrowCount}
              bestSessionScore={bestSessionScore}
              onSelectSession={setCurrentSessionId}
              onDeleteSession={deleteSession}
            />
          ) : null}

          {activeTab === 'analysis' ? (
            <ShotAnalysisScreen
              sessions={sessions}
              analysis={analysis}
              onReview={handleAiReview}
            />
          ) : null}
        </section>

        <aside className={`panel side-panel ${statsCollapsed ? 'side-panel-collapsed' : ''}`}>
          {activeTab === 'screens' ? (
            <div className="history-summary">
              <div className="section-header">
                <div>
                  <h3>Screen directory</h3>
                  <p className="section-description">Choose a screen to open it in the workspace.</p>
                </div>
              </div>
              <StatCard label="Available screens" value="5" />
              <p className="muted">The login screen appears before entering the demo workspace.</p>
            </div>
          ) : <QuickStats
            sessions={sessions}
            collapsed={statsCollapsed}
            onToggleCollapse={() => setStatsCollapsed((collapsed) => !collapsed)}
          />}
        </aside>
      </main>
      </div>
    </div>
  );
}

function WorkspaceSidebar({
  activeTab,
  collapsed,
  onToggleCollapse,
  onSelect,
}: {
  activeTab: WorkspaceTab;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelect: (tab: WorkspaceTab) => void;
}) {
  const navigation: { id: WorkspaceTab; label: string; icon: string }[] = [
    { id: 'new', label: 'New session', icon: '+' },
    { id: 'history', label: 'Past sessions', icon: '▤' },
    { id: 'analysis', label: 'Shot analysis', icon: '◎' },
    { id: 'screens', label: 'Screens directory', icon: '▦' },
  ];

  return (
    <aside className="workspace-sidebar">
      <div className="sidebar-brand-row">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span><strong>ARXFORM</strong><small>ARCHERY PERFORMANCE</small></span>
        </div>
        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        >
          {collapsed ? '›' : '‹'}
        </button>
      </div>
      {!collapsed ? <div className="sidebar-section-label">Athlete workspace</div> : null}
      <nav className="sidebar-nav" aria-label="Workspace navigation">
        {navigation.map((item) => (
          <button
            key={item.id}
            className={`sidebar-link ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelect(item.id)}
            aria-current={activeTab === item.id ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
          >
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            {!collapsed ? item.label : null}
          </button>
        ))}
      </nav>
      {!collapsed ? (
        <div className="sidebar-footer">
          <span className="sidebar-footer-label">Workspace</span>
          <strong>Personal training</strong>
          <span>Practice &amp; progress</span>
        </div>
      ) : null}
    </aside>
  );
}

export default App;
