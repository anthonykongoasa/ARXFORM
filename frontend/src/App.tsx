import { useEffect, useMemo, useState } from 'react';
import {
  analyzeTargetImage,
  buildFallbackAiInsight,
  readScorecard,
  validateAiInsight,
  type ScorecardExtraction,
  type VisionArrow,
  type TargetGeometry,
  type VisionDetection,
} from './lib/ai';
import { sortSessionsByDate, summarizeSession } from './lib/statistics';
import { scoreImagePointAgainstTargetCircle } from './lib/target';
import { combineCurrentEndArrows, getSessionEndProgress } from './lib/sessionProgress';
import type { ArrowRecord, SessionDetailsUpdate, SessionRecord } from './lib/types';
import ActiveTrainingSessionScreen from './screens/ActiveTrainingSessionScreen';
import LoginScreen from './screens/LoginScreen';
import NewSessionScreen from './screens/NewSessionScreen';
import PastSessionsScreen from './screens/PastSessionsScreen';
import PrintableScorecard from './screens/PrintableScorecard';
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

type VisionReview = {
  imageUrl: string;
  detection: VisionDetection;
  arrowIds: string[];
};

function App() {
  const [isDemoLoggedIn, setIsDemoLoggedIn] = useState(() => sessionStorage.getItem('form-demo-session') === 'active');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionForm, setSessionForm] = useState(defaultSessionForm);
  const [arrows, setArrows] = useState<ArrowRecord[]>([]);

  const [selectedArrowIds, setSelectedArrowIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('new');
  const [viewMode, setViewMode] = useState<'setup' | 'session'>('setup');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [statsCollapsed, setStatsCollapsed] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);
  const [visionReview, setVisionReview] = useState<VisionReview | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [scorecardImport, setScorecardImport] = useState<ScorecardExtraction | null>(null);
  const [scorecardLoading, setScorecardLoading] = useState(false);
  const [scorecardError, setScorecardError] = useState('');
  const [scorecardDate, setScorecardDate] = useState('');
  const [printableSessionId, setPrintableSessionId] = useState<string | null>(null);
  const [analysisSessionId, setAnalysisSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingEnd, setSavingEnd] = useState(false);
  const [error, setError] = useState('');

  const currentSession = sessions.find((session) => session.id === currentSessionId) ?? null;
  const printableSession = sessions.find((session) => session.id === printableSessionId) ?? null;
  const arrowsPerEnd = currentSession?.arrowsPerEnd ?? sessionForm.arrowsPerEnd;
  const visionArrows = useMemo<VisionArrow[]>(() => {
    if (!visionReview) return [];

    return visionReview.detection.arrows.map((arrow, index) => ({
      ...arrow,
      id: visionReview.arrowIds[index]!,
    }));
  }, [visionReview]);
  const visionPreview = useMemo(() => {
    if (!visionReview) return null;

    return visionArrows.map((arrow, index) => {
      const point = scoreImagePointAgainstTargetCircle(
        arrow.x,
        arrow.y,
        visionReview.detection.target,
      );

      return {
        id: arrow.id,
        arrowNumber: arrows.length + index + 1,
        x: point.x,
        y: point.y,
        score: point.score,
        detectionMethod: 'ai' as const,
        coordinatesRecorded: true,
        confidence: arrow.confidence,
      };
    });
  }, [arrows.length, visionArrows, visionReview?.detection.target]);
  const currentEndArrows = combineCurrentEndArrows(arrows, visionPreview);

  useEffect(() => {
    const imageUrl = visionReview?.imageUrl;
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [visionReview?.imageUrl]);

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
    if (savingEnd) return;
    if (!currentSessionId) {
      setError('Create a session before saving an end.');
      return;
    }
    if (!currentSession) {
      setError('Unable to load the active session. Refresh and try again.');
      return;
    }
    if (currentSession.ends.length >= currentSession.plannedEnds) {
      setError(`This session is limited to ${currentSession.plannedEnds} ends.`);
      return;
    }
    if (currentEndArrows.length > arrowsPerEnd) {
      setError(`An end can contain no more than ${arrowsPerEnd} arrows.`);
      return;
    }
    setSavingEnd(true);
    setError('');
    try {
      const payload = {
        endNumber: currentSession.ends.length + 1,
        arrows: currentEndArrows.map((arrow, index) => ({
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
      setSelectedArrowIds([]);
      setVisionReview(null);
      await loadSessions();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save the end.');
    } finally {
      setSavingEnd(false);
    }
  };

  const createSession = async () => {
    if (!Number.isInteger(sessionForm.ends) || sessionForm.ends < 1) {
      setError('Enter a whole number of planned ends greater than zero.');
      return;
    }
    if (scorecardImport) {
      if (scorecardImport.ends.length === 0) {
        setError('The scorecard did not contain any readable ends.');
        return;
      }
      if (scorecardImport.ends.length > sessionForm.ends) {
        setError('Planned ends must include every end from the imported scorecard.');
        return;
      }
      if (scorecardImport.ends.some((end) => end.arrows.length > sessionForm.arrowsPerEnd)) {
        setError('Increase arrows per end to include all arrows extracted from the scorecard.');
        return;
      }
      if (scorecardImport.ends.some((end) => end.arrows.length === 0 || end.arrows.some((arrow) => arrow.score === null))) {
        setError('Review the imported scorecard and fill in every unreadable arrow score before creating the session.');
        return;
      }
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
          date: scorecardImport && scorecardDate
            ? new Date(`${scorecardDate}T12:00:00`).toISOString()
            : new Date().toISOString(),
          ends: scorecardImport?.ends.map((end, endIndex) => ({
            endNumber: endIndex + 1,
            roundNumber: end.roundNumber ?? undefined,
            arrows: end.arrows.map((arrow) => ({
              score: arrow.score,
              isX: arrow.isX,
              confidence: arrow.confidence,
            })),
          })) ?? [],
        }),
      });

      if (!response.ok) {
        const body = await response.json();
        throw new Error(typeof body.message === 'string' ? body.message : 'Create session failed.');
      }

      const created = await response.json();
      setSessions((current) => sortSessionsByDate([...current, created]));
      setCurrentSessionId(created.id);
      setSelectedArrowIds([]);
      setScorecardImport(null);
      setScorecardDate('');
      setViewMode('session');
      setActiveTab('new');
      await loadSessions();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create the training session.');
    } finally {
      setLoading(false);
    }
  };

  const runScorecardImport = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setScorecardError('');
    setScorecardImport(null);
    setScorecardLoading(true);
    try {
      const extraction = await readScorecard(file);
      setScorecardImport(extraction);
      setScorecardDate(extraction.date ?? '');

      const sizeMatch = `${extraction.targetSize ?? ''} ${extraction.targetType ?? ''}`.match(/\b(40|60|80|100|122)\s*cm\b/i);
      const maxArrowsInEnd = Math.max(0, ...extraction.ends.map((end) => end.arrows.length));
      setSessionForm((current) => ({
        ...current,
        distance: extraction.distance ?? current.distance,
        targetSize: sizeMatch ? `${sizeMatch[1]} cm` : current.targetSize,
        targetType: extraction.targetType ?? (sizeMatch ? `WA ${sizeMatch[1]} cm` : current.targetType),
        arrowsPerEnd: extraction.arrowsPerEnd ?? (maxArrowsInEnd || current.arrowsPerEnd),
        ends: Math.max(1, extraction.ends.length),
      }));
    } catch (error) {
      console.error('Scorecard reading failed:', error);
      setScorecardError(error instanceof Error
        ? error.message
        : 'Unable to read this scorecard. Check that GEMMA is available and the file is legible.');
    } finally {
      setScorecardLoading(false);
      event.target.value = '';
    }
  };

  const updateScorecardArrowScore = (
    endIndex: number,
    arrowIndex: number,
    score: number | null
  ) => {
    setScorecardImport((current) => current ? ({
      ...current,
      ends: current.ends.map((end, currentEndIndex) => currentEndIndex === endIndex
        ? {
            ...end,
            arrows: end.arrows.map((arrow, currentArrowIndex) => currentArrowIndex === arrowIndex
              ? { ...arrow, score, isX: score === 10 && arrow.isX }
              : arrow),
          }
        : end),
    }) : current);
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
        setSelectedArrowIds([]);
        setVisionReview(null);
        setViewMode('setup');
        setActiveTab('history');
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the session.');
    }
  };

  const updateSession = async (sessionId: string, updates: SessionDetailsUpdate) => {
    const response = await fetch(`/api/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });

    if (!response.ok) {
      const body = await response.json();
      throw new Error(typeof body.message === 'string' ? body.message : 'Unable to update the session.');
    }

    const updatedSession: SessionRecord = await response.json();
    setSessions((current) => sortSessionsByDate(
      current.map((session) => session.id === sessionId ? updatedSession : session)
    ));
  };

  const openSessionAnalysis = (sessionId: string) => {
    setCurrentSessionId(sessionId);
    setAnalysisSessionId(sessionId);
    setAnalysis(null);
    setViewMode('setup');
    setActiveTab('analysis');
  };

  const runVisionAnalysis = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setError('');
      setVisionReview(null);
      setVisionLoading(true);

      const { detection, image } = await analyzeTargetImage(file);
      setVisionReview({
        imageUrl: URL.createObjectURL(image),
        detection,
        arrowIds: detection.arrows.map(() => crypto.randomUUID()),
      });
    } catch (error) {
      console.error('Vision analysis failed:', error);
      setVisionReview(null);
      const detail = error instanceof Error ? error.message : 'Unknown vision analysis error.';
      setError(`Unable to analyze target image: ${detail}`);
    } finally {
      setVisionLoading(false);
      event.target.value = '';
    }
  };

  const updateVisionTarget = (target: TargetGeometry) => {
    setVisionReview((current) => current
      ? { ...current, detection: { ...current.detection, target } }
      : current);
  };

  const updateVisionArrows = (arrows: VisionArrow[]) => {
    setVisionReview((current) => current
      ? {
          ...current,
          detection: {
            ...current.detection,
            arrows: arrows.map((arrow) => ({
              x: arrow.x,
              y: arrow.y,
              confidence: arrow.confidence,
            })),
          },
          arrowIds: arrows.map((arrow) => arrow.id),
        }
      : current);
  };

  const updateVisionPreview = (previewArrows: ArrowRecord[]) => {
    setVisionReview((current) => {
      if (!current) return current;

      const previewById = new Map(previewArrows.map((arrow) => [arrow.id, arrow]));
      const target = current.detection.target;
      const arrows = current.detection.arrows.flatMap((arrow, index) => {
        const id = current.arrowIds[index];
        const preview = id ? previewById.get(id) : undefined;
        if (!id || !preview) return [];

        return [{
          id,
          confidence: arrow.confidence,
          x: target.center.x + preview.x * target.radius,
          y: target.center.y - preview.y * target.radius,
        }];
      });

      return {
        ...current,
        detection: {
          ...current.detection,
          arrows: arrows.map((arrow) => ({
            x: arrow.x,
            y: arrow.y,
            confidence: arrow.confidence,
          })),
        },
        arrowIds: arrows.map((arrow) => arrow.id),
      };
    });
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

  if (!isDemoLoggedIn) {
    return <LoginScreen onContinue={continueToDemo} />;
  }

  if (printableSession) {
    return (
      <PrintableScorecard
        session={printableSession}
        onClose={() => setPrintableSessionId(null)}
      />
    );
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
            selectedArrowIds={selectedArrowIds}
            setSelectedArrowIds={setSelectedArrowIds}
            arrowsPerEnd={arrowsPerEnd}
            progress={getSessionEndProgress(currentSession, currentEndArrows, arrowsPerEnd)}
            visionPreview={visionPreview}
            visionPhotoUrl={visionReview?.imageUrl ?? null}
            visionTarget={visionReview?.detection.target ?? null}
            visionArrows={visionArrows}
            onVisionTargetChange={updateVisionTarget}
            onVisionArrowsChange={updateVisionArrows}
            onVisionPreviewChange={updateVisionPreview}
            visionLoading={visionLoading}
            visionError={error}
            onVisionAnalysis={runVisionAnalysis}
            onSaveEnd={saveEnd}
            savingEnd={savingEnd}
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
        onSelect={(tab) => {
          setAnalysisSessionId(null);
          setActiveTab(tab);
        }}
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
              selectedArrowIds={selectedArrowIds}
              setSelectedArrowIds={setSelectedArrowIds}
              arrowsPerEnd={arrowsPerEnd}
              loading={loading}
              visionLoading={visionLoading}
              visionPreview={visionPreview}
              visionPhotoUrl={visionReview?.imageUrl ?? null}
              visionTarget={visionReview?.detection.target ?? null}
              visionArrows={visionArrows}
              onVisionTargetChange={updateVisionTarget}
              onVisionArrowsChange={updateVisionArrows}
              onVisionPreviewChange={updateVisionPreview}
              scorecardImport={scorecardImport}
              scorecardLoading={scorecardLoading}
              scorecardError={scorecardError}
              scorecardDate={scorecardDate}
              onScorecardDateChange={setScorecardDate}
              onScorecardImage={runScorecardImport}
              onScorecardScoreChange={updateScorecardArrowScore}
              onDiscardScorecardImport={() => {
                setScorecardImport(null);
                setScorecardDate('');
                setScorecardError('');
              }}
              onCreateSession={createSession}
              onVisionAnalysis={runVisionAnalysis}
              onSaveEnd={saveEnd}
            />
          ) : null}

          {activeTab === 'history' ? (
            <PastSessionsScreen
              sessions={sessions}
              recordedArrowCount={recordedArrowCount}
              bestSessionScore={bestSessionScore}
              onAnalyzeSession={openSessionAnalysis}
              onUpdateSession={updateSession}
              onPrintScorecard={(sessionId) => setPrintableSessionId(sessionId)}
              onDeleteSession={deleteSession}
            />
          ) : null}

          {activeTab === 'analysis' ? (
            <ShotAnalysisScreen
              sessions={sessions}
              analysis={analysis}
              onReview={handleAiReview}
              initialSessionId={analysisSessionId}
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
