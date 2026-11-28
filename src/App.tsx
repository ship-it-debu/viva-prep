import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, RotateCcw, X } from 'lucide-react';
import { ReportStep } from './components/ReportStep';
import { ScanSummaryStep } from './components/ScanSummaryStep';
import { UploadStep } from './components/UploadStep';
import { VivaStep } from './components/VivaStep';
import {
  analyzeProject,
  generateNextQuestion,
  generateSessionReport,
  gradeSpokenAnswer,
  revealDontKnowAnswer,
} from './services/geminiService';
import { stopTts } from './services/speechService';
import {
  AppStep,
  ProjectAnalysis,
  UploadedProjectFile,
  VivaSessionState,
  VivaTurn,
  VoiceEngineMode,
} from './types/viva';
import {
  clearSessionState,
  createDefaultSessionState,
  loadSessionState,
  loadStoredApiKey,
  saveSessionState,
  saveStoredApiKey,
} from './utils/storage';

const STEP_LABELS: Array<{ key: AppStep; label: string; num: number }> = [
  { key: 'upload', label: 'Upload', num: 1 },
  { key: 'scanned', label: 'Project Scan', num: 2 },
  { key: 'viva', label: 'Spoken Viva', num: 3 },
  { key: 'report', label: 'Report', num: 4 },
];

function formatGeminiError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || fallback);
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return 'Gemini is experiencing temporary high demand (503) across models. Please tap again in a few seconds.';
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return 'API rate limit reached (429). Wait a few seconds and try again, or switch your Gemini key.';
  }
  if (/API_KEY_INVALID|API key not valid|401|403|PERMISSION_DENIED/i.test(raw)) {
    return 'Your Gemini API key was rejected or expired. Tap "API Key Set" at the top to check/update it.';
  }
  return raw || fallback;
}

export function App() {
  const [session, setSession] = useState<VivaSessionState>(() =>
    loadSessionState()
  );
  const [apiKey, setApiKey] = useState<string>(() => loadStoredApiKey());
  const [apiKeyDraft, setApiKeyDraft] = useState<string>(() =>
    loadStoredApiKey()
  );
  const [showKeyModal, setShowKeyModal] = useState(false);

  const [isBusy, setIsBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const prefetchRef = useRef<{
    afterTurnCount: number;
    promise: ReturnType<typeof generateNextQuestion>;
  } | null>(null);

  const startNextQuestionPrefetch = (
    analysis: ProjectAnalysis,
    files: UploadedProjectFile[],
    typedNotes: string,
    updatedTurns: VivaTurn[],
    targetCount: number
  ) => {
    if (updatedTurns.length >= targetCount) {
      prefetchRef.current = null;
      return;
    }
    const lastTurn = updatedTurns[updatedTurns.length - 1];
    const shouldForceFollowUp = Boolean(lastTurn?.feedback?.needsFollowUp);
    prefetchRef.current = {
      afterTurnCount: updatedTurns.length,
      promise: generateNextQuestion(
        apiKey,
        analysis,
        files,
        typedNotes,
        updatedTurns,
        targetCount,
        shouldForceFollowUp
      ),
    };
  };

  // Persist every session change to localStorage
  useEffect(() => {
    saveSessionState(session);
  }, [session]);

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveStoredApiKey(apiKeyDraft);
    setApiKey(apiKeyDraft.trim());
    setShowKeyModal(false);
    setErrorMessage(null);
  };

  const handleClearAllFiles = () => {
    prefetchRef.current = null;
    setErrorMessage(null);
    setSession((prev) => ({
      ...prev,
      files: [],
      typedNotes: '',
      analysis: null,
      turns: [],
      report: null,
    }));
  };

  const handleAddFiles = (newFiles: UploadedProjectFile[], replace = false) => {
    prefetchRef.current = null;
    setErrorMessage(null);
    if (replace || session.analysis !== null || session.turns.length > 0) {
      setSession((prev) => ({
        ...prev,
        files: newFiles,
        typedNotes: '',
        analysis: null,
        turns: [],
        report: null,
      }));
      return;
    }
    setSession((prev) => ({
      ...prev,
      files: [...prev.files, ...newFiles],
      analysis: null,
      turns: [],
      report: null,
    }));
  };

  const handleRemoveFile = (id: string) => {
    prefetchRef.current = null;
    setSession((prev) => ({
      ...prev,
      files: prev.files.filter((f) => f.id !== id),
      analysis: null,
      turns: [],
      report: null,
    }));
  };

  const handleScanProject = async () => {
    if (!apiKey.trim()) {
      setShowKeyModal(true);
      return;
    }
    prefetchRef.current = null;
    setErrorMessage(null);
    setIsBusy(true);
    setBusyLabel('Scanning project...');
    try {
      const analysis = await analyzeProject(
        apiKey,
        session.files,
        session.typedNotes
      );
      setSession((prev) => ({
        ...prev,
        analysis,
        step: 'scanned',
        turns: [],
        report: null,
      }));
    } catch (err) {
      setErrorMessage(formatGeminiError(err, 'Failed to scan project.'));
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleStartViva = async () => {
    if (!session.analysis) return;
    if (!apiKey.trim()) {
      setShowKeyModal(true);
      return;
    }
    setErrorMessage(null);
    setIsBusy(true);
    setBusyLabel('Preparing Question 1...');
    try {
      const firstQ = await generateNextQuestion(
        apiKey,
        session.analysis,
        session.files,
        session.typedNotes,
        [],
        session.targetQuestionCount,
        false
      );
      const firstTurn: VivaTurn = {
        id: `q-${Date.now()}`,
        questionNumber: 1,
        question: firstQ.question,
        questionType: firstQ.questionType,
        syllabusTag: firstQ.syllabusTag,
        projectAnchor: firstQ.projectAnchor,
        userTranscript: '',
        answerOutcome: 'pending',
        feedback: null,
        isFollowUp: firstQ.isFollowUp,
      };
      setSession((prev) => ({
        ...prev,
        step: 'viva',
        turns: [firstTurn],
        report: null,
      }));
    } catch (err) {
      setErrorMessage(formatGeminiError(err, 'Could not start viva.'));
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleSubmitSpokenAnswer = async (
    transcript: string,
    durationSec: number
  ) => {
    if (!session.analysis || session.turns.length === 0) return;
    const currentTurn = session.turns[session.turns.length - 1];
    const priorTurns = session.turns.slice(0, -1);

    setErrorMessage(null);
    setIsBusy(true);
    setBusyLabel('Examiner grading your answer...');
    try {
      const feedback = await gradeSpokenAnswer(
        apiKey,
        session.analysis,
        session.files,
        session.typedNotes,
        currentTurn,
        transcript,
        priorTurns
      );

      const updatedTurn: VivaTurn = {
        ...currentTurn,
        userTranscript: transcript,
        answerOutcome: 'answered',
        feedback,
        durationSeconds: durationSec,
      };

      const updatedTurns = [...session.turns.slice(0, -1), updatedTurn];
      setSession((prev) => ({
        ...prev,
        turns: updatedTurns,
      }));
      startNextQuestionPrefetch(
        session.analysis,
        session.files,
        session.typedNotes,
        updatedTurns,
        session.targetQuestionCount
      );
    } catch (err) {
      setErrorMessage(formatGeminiError(err, 'Failed to grade your answer.'));
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleDontKnow = async () => {
    if (!session.analysis || session.turns.length === 0) return;
    const currentTurn = session.turns[session.turns.length - 1];

    setErrorMessage(null);
    setIsBusy(true);
    setBusyLabel('Fetching model answer...');
    try {
      const feedback = await revealDontKnowAnswer(
        apiKey,
        session.analysis,
        session.files,
        session.typedNotes,
        currentTurn
      );
      const updatedTurn: VivaTurn = {
        ...currentTurn,
        userTranscript: '',
        answerOutcome: 'dont_know',
        feedback,
      };
      const updatedTurns = [...session.turns.slice(0, -1), updatedTurn];
      setSession((prev) => ({
        ...prev,
        turns: updatedTurns,
      }));
      startNextQuestionPrefetch(
        session.analysis,
        session.files,
        session.typedNotes,
        updatedTurns,
        session.targetQuestionCount
      );
    } catch (err) {
      setErrorMessage(formatGeminiError(err, 'Could not fetch model answer.'));
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleSkip = () => {
    if (session.turns.length === 0) return;
    const currentTurn = session.turns[session.turns.length - 1];
    const updatedTurn: VivaTurn = {
      ...currentTurn,
      userTranscript: '',
      answerOutcome: 'skipped',
      feedback: null,
    };
    const updatedTurns = [...session.turns.slice(0, -1), updatedTurn];
    setSession((prev) => ({
      ...prev,
      turns: updatedTurns,
    }));
    if (session.analysis) {
      startNextQuestionPrefetch(
        session.analysis,
        session.files,
        session.typedNotes,
        updatedTurns,
        session.targetQuestionCount
      );
    }
  };

  const handleNextQuestion = async () => {
    if (!session.analysis) return;
    const lastTurn = session.turns[session.turns.length - 1];
    const shouldForceFollowUp = Boolean(lastTurn?.feedback?.needsFollowUp);

    setErrorMessage(null);
    setIsBusy(true);
    setBusyLabel(
      shouldForceFollowUp
        ? 'Examiner preparing follow-up probe...'
        : 'Preparing next question...'
    );
    try {
      let nextQ;
      const prefetched = prefetchRef.current;
      if (prefetched && prefetched.afterTurnCount === session.turns.length) {
        prefetchRef.current = null;
        try {
          nextQ = await prefetched.promise;
        } catch {
          // If silent prefetch failed, fall through to fresh request
        }
      }
      if (!nextQ) {
        nextQ = await generateNextQuestion(
          apiKey,
          session.analysis,
          session.files,
          session.typedNotes,
          session.turns,
          session.targetQuestionCount,
          shouldForceFollowUp
        );
      }
      const nextTurn: VivaTurn = {
        id: `q-${Date.now()}`,
        questionNumber: session.turns.length + 1,
        question: nextQ.question,
        questionType: nextQ.questionType,
        syllabusTag: nextQ.syllabusTag,
        projectAnchor: nextQ.projectAnchor,
        userTranscript: '',
        answerOutcome: 'pending',
        feedback: null,
        isFollowUp: nextQ.isFollowUp,
      };
      setSession((prev) => ({
        ...prev,
        turns: [...prev.turns, nextTurn],
      }));
    } catch (err) {
      setErrorMessage(
        formatGeminiError(err, 'Could not generate next question.')
      );
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleEndSession = async () => {
    if (!session.analysis) return;
    stopTts();
    setErrorMessage(null);
    setIsBusy(true);
    setBusyLabel('Compiling ISC Viva Readiness Report...');
    try {
      const answeredOrSkipped = session.turns.filter(
        (t) => t.answerOutcome !== 'pending'
      );
      const turnsForReport =
        answeredOrSkipped.length > 0 ? answeredOrSkipped : session.turns;
      const report = await generateSessionReport(
        apiKey,
        session.analysis,
        turnsForReport
      );
      setSession((prev) => ({
        ...prev,
        turns: turnsForReport,
        report,
        step: 'report',
      }));
    } catch (err) {
      setErrorMessage(
        formatGeminiError(err, 'Failed to generate final report.')
      );
    } finally {
      setIsBusy(false);
      setBusyLabel('');
    }
  };

  const handleResetAll = () => {
    if (
      session.turns.length > 0 &&
      !window.confirm('Clear this project & viva session and start fresh?')
    ) {
      return;
    }
    stopTts();
    clearSessionState();
    setSession(createDefaultSessionState());
    setErrorMessage(null);
  };

  const currentStepIdx = STEP_LABELS.findIndex((s) => s.key === session.step);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">V</div>
            <div>
              <h1 className="brand-title">Viva Prep</h1>
              <p className="brand-sub">ISC (CISCE Class 12) Spoken Viva Examiner</p>
            </div>
          </div>

          <div className="topbar-controls">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setApiKeyDraft(apiKey);
                setShowKeyModal(true);
              }}
            >
              <KeyRound size={14} />
              {apiKey ? 'API Key Set' : 'Set Gemini Key'}
            </button>

            {(session.files.length > 0 ||
              session.typedNotes.trim() ||
              session.step !== 'upload') && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleResetAll}
              >
                <RotateCcw size={14} /> Reset
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="stepper" aria-label="Progress">
        {STEP_LABELS.map((item, idx) => {
          const isActive = item.key === session.step;
          const isDone = idx < currentStepIdx;
          return (
            <div
              key={item.key}
              className={`step-pill ${isActive ? 'active' : ''} ${
                isDone ? 'done' : ''
              }`}
            >
              <span className="step-num">
                <span>{item.num}</span>
              </span>
              <span>{item.label}</span>
            </div>
          );
        })}
      </nav>

      <main className="main-container">
        {session.step === 'upload' && (
          <UploadStep
            files={session.files}
            typedNotes={session.typedNotes}
            isScanning={isBusy}
            errorMessage={errorMessage}
            hasApiKey={Boolean(apiKey.trim())}
            hasPreviousProject={Boolean(session.analysis || session.turns.length > 0)}
            onAddFiles={handleAddFiles}
            onClearAllFiles={handleClearAllFiles}
            onRemoveFile={handleRemoveFile}
            onTypedNotesChange={(text) =>
              setSession((prev) => ({ ...prev, typedNotes: text }))
            }
            onScanProject={() => void handleScanProject()}
            onOpenApiKeyModal={() => setShowKeyModal(true)}
          />
        )}

        {session.step === 'scanned' && session.analysis && (
          <ScanSummaryStep
            analysis={session.analysis}
            targetQuestionCount={session.targetQuestionCount}
            preferredEngine={session.preferredEngine}
            isStarting={isBusy}
            onUpdateAnalysis={(updated: ProjectAnalysis) =>
              setSession((prev) => ({ ...prev, analysis: updated }))
            }
            onQuestionCountChange={(count) =>
              setSession((prev) => ({ ...prev, targetQuestionCount: count }))
            }
            onEngineChange={(engine: VoiceEngineMode) =>
              setSession((prev) => ({ ...prev, preferredEngine: engine }))
            }
            onBackToUpload={() =>
              setSession((prev) => ({ ...prev, step: 'upload' }))
            }
            onStartViva={() => void handleStartViva()}
          />
        )}

        {session.step === 'viva' && session.analysis && (
          <VivaStep
            apiKey={apiKey}
            analysis={session.analysis}
            turns={session.turns}
            targetQuestionCount={session.targetQuestionCount}
            ttsEnabled={session.ttsEnabled}
            preferredEngine={session.preferredEngine}
            isBusy={isBusy}
            busyLabel={busyLabel}
            errorMessage={errorMessage}
            onToggleTts={() =>
              setSession((prev) => ({ ...prev, ttsEnabled: !prev.ttsEnabled }))
            }
            onSubmitSpokenAnswer={(transcript, sec) =>
              void handleSubmitSpokenAnswer(transcript, sec)
            }
            onDontKnow={() => void handleDontKnow()}
            onSkip={handleSkip}
            onNextQuestion={() => void handleNextQuestion()}
            onEndSession={() => void handleEndSession()}
          />
        )}

        {session.step === 'report' && session.analysis && session.report && (
          <ReportStep
            analysis={session.analysis}
            report={session.report}
            turns={session.turns}
            onPracticeAgain={() => void handleStartViva()}
            onStartNewProject={handleResetAll}
          />
        )}
      </main>

      {showKeyModal && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(17, 24, 39, 0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
            zIndex: 50,
          }}
        >
          <form
            onSubmit={handleSaveApiKey}
            className="card"
            style={{ width: '100%', maxWidth: 440 }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 18 }}>Gemini API Key</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowKeyModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginTop: 0 }}>
              Stored locally in your browser&apos;s <code>localStorage</code> only
              and sent directly to Google&apos;s Gemini API from your browser.
            </p>
            <label className="label" htmlFor="gemini-key-input">
              API Key
            </label>
            <input
              id="gemini-key-input"
              type="password"
              className="input"
              placeholder="AIza... or AQ...."
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              autoFocus
            />
            <div
              style={{
                marginTop: 14,
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowKeyModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Key
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
