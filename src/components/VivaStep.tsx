import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Flag,
  HelpCircle,
  Loader2,
  Mic,
  Radio,
  RotateCcw,
  Send,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GeminiLiveVoiceClient } from '../services/geminiLiveService';
import {
  BrowserSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakTextWithBrowserTts,
  stopTts,
} from '../services/speechService';
import {
  ProjectAnalysis,
  QuestionType,
  VivaTurn,
  VoiceEngineMode,
} from '../types/viva';

interface VivaStepProps {
  apiKey: string;
  analysis: ProjectAnalysis;
  turns: VivaTurn[];
  targetQuestionCount: number;
  ttsEnabled: boolean;
  preferredEngine: VoiceEngineMode;
  isBusy: boolean;
  busyLabel: string;
  errorMessage: string | null;
  onToggleTts: () => void;
  onSubmitSpokenAnswer: (transcript: string, durationSec: number) => void;
  onDontKnow: () => void;
  onSkip: () => void;
  onNextQuestion: () => void;
  onEndSession: () => void;
}

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  opening: 'Opening',
  choice_justification: 'Why This Choice?',
  syllabus_theory: 'ISC Syllabus Theory',
  formula_definition: 'Formula / Definition',
  what_if: 'What If?',
  errors_limitations: 'Errors & Limitations',
  code_walkthrough: 'Code Walkthrough',
  followup_probe: 'Follow-up Probe',
};

export const VivaStep: React.FC<VivaStepProps> = ({
  apiKey,
  analysis,
  turns,
  targetQuestionCount,
  ttsEnabled,
  preferredEngine,
  isBusy,
  busyLabel,
  errorMessage,
  onToggleTts,
  onSubmitSpokenAnswer,
  onDontKnow,
  onSkip,
  onNextQuestion,
  onEndSession,
}) => {
  const currentTurn = turns[turns.length - 1];
  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<
    'disconnected' | 'connecting' | 'connected' | 'fallback'
  >('disconnected');
  const [liveStatusNote, setLiveStatusNote] = useState<string>('');
  const [isExaminerSpeaking, setIsExaminerSpeaking] = useState(false);

  const recognizerRef = useRef<BrowserSpeechRecognizer | null>(null);
  const liveClientRef = useRef<GeminiLiveVoiceClient | null>(null);
  const recordStartRef = useRef<number>(0);
  const lastSpokenQuestionIdRef = useRef<string | null>(null);
  const transcriptLatestRef = useRef<string>('');

  const completedTurns = turns.filter((t) => t.answerOutcome !== 'pending');
  const runningScore = completedTurns.reduce(
    (sum, t) => sum + (t.feedback?.score ?? 0),
    0
  );
  const maxPossibleSoFar = completedTurns.filter(
    (t) => t.answerOutcome !== 'skipped'
  ).length * 5;

  // Initialize or tear down Gemini Live Audio if selected
  useEffect(() => {
    let active = true;
    if (preferredEngine !== 'gemini_live') {
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveStatus('disconnected');
      setLiveStatusNote('');
      return;
    }

    const client = new GeminiLiveVoiceClient({
      onStatusChange: (status, message) => {
        if (!active) return;
        setLiveStatus(status);
        if (message) setLiveStatusNote(message);
      },
      onUserTranscriptChunk: (text) => {
        if (!active) return;
        transcriptLatestRef.current = text;
        setLiveTranscript(text);
      },
      onExaminerAudioState: (speaking) => {
        if (!active) return;
        setIsExaminerSpeaking(speaking);
      },
    });
    liveClientRef.current = client;
    void client.connect(apiKey, analysis);

    return () => {
      active = false;
      client.disconnect();
      liveClientRef.current = null;
    };
  }, [preferredEngine, apiKey, analysis]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      recognizerRef.current?.stop();
      liveClientRef.current?.disconnect();
      stopTts();
    };
  }, []);

  const readQuestionAloud = async (text: string) => {
    if (!ttsEnabled || !text) return;
    stopTts();

    const liveClient = liveClientRef.current;
    if (
      preferredEngine === 'gemini_live' &&
      liveStatus === 'connected' &&
      liveClient?.isConnected()
    ) {
      const ok = await liveClient.speakQuestion(text);
      if (ok) return;
    }

    speakTextWithBrowserTts(
      text,
      () => setIsExaminerSpeaking(true),
      () => setIsExaminerSpeaking(false)
    );
  };

  // Auto-read each new pending question once
  useEffect(() => {
    if (!currentTurn) return;
    if (currentTurn.answerOutcome === 'pending') {
      setLiveTranscript('');
      transcriptLatestRef.current = '';
      setMicWarning(null);

      if (lastSpokenQuestionIdRef.current !== currentTurn.id) {
        lastSpokenQuestionIdRef.current = currentTurn.id;
        if (ttsEnabled) {
          void readQuestionAloud(currentTurn.question);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTurn?.id, currentTurn?.answerOutcome]);

  const handleToggleMic = async () => {
    if (!currentTurn || currentTurn.answerOutcome !== 'pending' || isBusy) {
      return;
    }

    if (isRecording) {
      // Stop recording and grade
      setIsRecording(false);
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - recordStartRef.current) / 1000)
      );

      let captured = transcriptLatestRef.current.trim();
      if (
        preferredEngine === 'gemini_live' &&
        liveStatus === 'connected' &&
        liveClientRef.current
      ) {
        const liveCaptured = liveClientRef.current.stopMicCapture();
        if (liveCaptured) captured = liveCaptured;
      } else if (recognizerRef.current) {
        const speechCaptured = recognizerRef.current.stop();
        if (speechCaptured && speechCaptured.length >= captured.length) {
          captured = speechCaptured;
        }
      }

      if (!captured) {
        setMicWarning(
          'No speech was detected. Try speaking closer to the mic, or type your answer in the box below.'
        );
        return;
      }

      onSubmitSpokenAnswer(captured, elapsedSec);
      return;
    }

    // Start recording
    setMicWarning(null);
    stopTts();
    liveClientRef.current?.stopPlayback();
    setLiveTranscript('');
    transcriptLatestRef.current = '';
    recordStartRef.current = Date.now();

    if (
      preferredEngine === 'gemini_live' &&
      liveStatus === 'connected' &&
      liveClientRef.current
    ) {
      const started = await liveClientRef.current.startMicCapture();
      if (started) {
        setIsRecording(true);
        return;
      }
      setMicWarning(
        'Could not open microphone for Gemini Live — switching to Browser Speech Recognition.'
      );
    }

    if (!isSpeechRecognitionSupported()) {
      setMicWarning(
        'This browser does not support Web Speech Recognition. Please type your answer below or use Chrome/Edge.'
      );
      return;
    }

    if (!recognizerRef.current) {
      recognizerRef.current = new BrowserSpeechRecognizer();
    }

    const ok = recognizerRef.current.start({
      onTranscript: (fullText) => {
        transcriptLatestRef.current = fullText;
        setLiveTranscript(fullText);
      },
      onError: (msg) => {
        setMicWarning(msg);
        setIsRecording(false);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });

    if (ok) {
      setIsRecording(true);
    }
  };

  if (!currentTurn) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <Loader2 size={28} className="spin" />
        <p>Preparing your ISC viva...</p>
      </div>
    );
  }

  const isAnswered = currentTurn.answerOutcome !== 'pending';
  const isFinalQuestion = currentTurn.questionNumber >= targetQuestionCount;
  const progressPercent = Math.min(
    100,
    Math.round((currentTurn.questionNumber / targetQuestionCount) * 100)
  );

  const verdictBadgeClass =
    currentTurn.feedback?.verdict === 'Correct'
      ? 'badge-green'
      : currentTurn.feedback?.verdict === 'Partly correct'
      ? 'badge-amber'
      : 'badge-red';

  return (
    <div>
      {/* Header status bar */}
      <div className="card" style={{ paddingBottom: 14 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 15 }}>
              Question {currentTurn.questionNumber} of {targetQuestionCount}
            </strong>
            <span className="badge badge-neutral mono">
              Score: {runningScore} / {maxPossibleSoFar || 0}
            </span>
            {preferredEngine === 'gemini_live' && (
              <span
                className={`badge ${
                  liveStatus === 'connected'
                    ? 'badge-green'
                    : liveStatus === 'connecting'
                    ? 'badge-blue'
                    : 'badge-amber'
                }`}
                title={liveStatusNote}
              >
                <Radio size={12} />
                {liveStatus === 'connected'
                  ? 'Gemini Live Audio'
                  : liveStatus === 'connecting'
                  ? 'Connecting Live...'
                  : 'Web Speech Fallback'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (ttsEnabled) stopTts();
                onToggleTts();
              }}
            >
              {ttsEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {ttsEnabled ? 'Voice On' : 'Voice Muted'}
            </button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              disabled={isBusy || isRecording}
              onClick={onEndSession}
            >
              <Flag size={14} /> End session
            </button>
          </div>
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Examiner Question */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            className={`badge ${
              currentTurn.isFollowUp ? 'badge-amber' : 'badge-blue'
            }`}
          >
            {QUESTION_TYPE_LABELS[currentTurn.questionType]}
          </span>
          <span className="badge badge-neutral">{currentTurn.syllabusTag}</span>
          {isExaminerSpeaking && (
            <span className="badge badge-green">Examiner speaking...</span>
          )}
        </div>

        <div className="viva-question-text">{currentTurn.question}</div>

        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
          Anchored to: {currentTurn.projectAnchor}
        </div>

        {/* Utility actions */}
        <div
          className="viva-utility-row"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 14,
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={isRecording}
            onClick={() => {
              if (!ttsEnabled) onToggleTts();
              void readQuestionAloud(currentTurn.question);
            }}
          >
            <RotateCcw size={14} /> Repeat question
          </button>

          {!isAnswered && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isBusy || isRecording}
                onClick={onDontKnow}
              >
                <HelpCircle size={14} /> I don&apos;t know — show me the answer
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={isBusy || isRecording}
                onClick={onSkip}
              >
                <SkipForward size={14} /> Skip
              </button>
            </>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="banner banner-error" style={{ marginTop: 14 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{errorMessage}</div>
        </div>
      )}

      {/* Mic & Transcript Zone (when awaiting answer) */}
      {!isAnswered && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="mic-stage">
            <button
              type="button"
              className={`mic-btn ${isRecording ? 'recording' : ''}`}
              disabled={isBusy}
              aria-label={isRecording ? 'Stop speaking and submit' : 'Press to talk'}
              onClick={() => void handleToggleMic()}
            >
              {isBusy ? (
                <Loader2 size={30} className="spin" />
              ) : isRecording ? (
                <Square size={26} fill="#fff" />
              ) : (
                <Mic size={30} />
              )}
            </button>

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                {isBusy
                  ? busyLabel
                  : isRecording
                  ? 'Listening... Press to STOP & grade'
                  : 'Press the mic to speak your answer'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 2 }}>
                Aim for a crisp 30–45 second explanation like in a real ISC viva.
              </div>
            </div>

            {micWarning && (
              <div
                className="banner banner-warn"
                style={{ width: '100%', padding: '10px 12px', fontSize: 13 }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>{micWarning}</div>
              </div>
            )}

            <div style={{ width: '100%' }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--ink-muted)',
                  marginBottom: 6,
                }}
              >
                Live Transcript (editable if speech-to-text misheard a term)
              </div>
              <textarea
                className="textarea transcript-box"
                style={{ minHeight: 88 }}
                placeholder={
                  isRecording
                    ? 'Speak now — your words will appear here...'
                    : 'Your spoken transcript appears here (or type your answer if you cannot use a mic)...'
                }
                value={liveTranscript}
                onChange={(e) => {
                  transcriptLatestRef.current = e.target.value;
                  setLiveTranscript(e.target.value);
                }}
                disabled={isBusy}
              />
              {!isRecording && liveTranscript.trim().length > 0 && (
                <div
                  style={{
                    marginTop: 10,
                    display: 'flex',
                    justifyContent: 'flex-end',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={isBusy}
                    onClick={() =>
                      onSubmitSpokenAnswer(liveTranscript.trim(), 0)
                    }
                  >
                    <Send size={14} /> Submit Transcript for Grading
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Feedback Card */}
      {isAnswered && (
        <div className="feedback-card">
          {currentTurn.userTranscript && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--surface-subtle)',
                fontSize: 13.5,
                marginBottom: 14,
              }}
            >
              <span style={{ fontWeight: 600, color: 'var(--ink-muted)' }}>
                You said:{' '}
              </span>
              &ldquo;{currentTurn.userTranscript}&rdquo;
            </div>
          )}

          {currentTurn.answerOutcome === 'skipped' || !currentTurn.feedback ? (
            <div style={{ fontSize: 14, color: 'var(--ink-muted)' }}>
              <strong>Question skipped.</strong> Move to the next question when ready.
            </div>
          ) : (
            <div>
              {/* 1. Verdict & 2. Score out of 5 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className={`badge ${verdictBadgeClass}`}
                    style={{ fontSize: 14, padding: '5px 12px' }}
                  >
                    {currentTurn.feedback.verdict}
                  </span>
                </div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>
                  {currentTurn.feedback.score} / 5
                </div>
              </div>

              {/* 3. What I got right */}
              <div className="feedback-row">
                <div className="feedback-label">What you got right</div>
                <div style={{ fontSize: 14.5 }}>
                  {currentTurn.feedback.gotRight}
                </div>
              </div>

              {/* 4. What was wrong or missing */}
              <div className="feedback-row">
                <div className="feedback-label">What was wrong or missing</div>
                <div style={{ fontSize: 14.5 }}>
                  {currentTurn.feedback.wrongOrMissing}
                </div>
              </div>

              {/* 5. Model answer */}
              <div className="feedback-row">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <div className="feedback-label" style={{ marginBottom: 0 }}>
                    Model Answer (30–45s ISC Standard)
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      speakTextWithBrowserTts(currentTurn.feedback!.modelAnswer)
                    }
                  >
                    <Volume2 size={14} /> Hear model answer
                  </button>
                </div>
                <div
                  style={{
                    fontSize: 14.5,
                    background: 'var(--emerald-bg)',
                    border: '1px solid var(--emerald-border)',
                    borderRadius: 10,
                    padding: '10px 12px',
                    color: '#064e3b',
                  }}
                >
                  {currentTurn.feedback.modelAnswer}
                </div>
              </div>

              {/* 6. Delivery note (only if actual issue) */}
              {currentTurn.feedback.deliveryNote && (
                <div className="feedback-row">
                  <div className="feedback-label">Delivery Note</div>
                  <div
                    style={{
                      fontSize: 14,
                      background: 'var(--amber-bg)',
                      border: '1px solid var(--amber-border)',
                      borderRadius: 10,
                      padding: '9px 12px',
                      color: '#78350f',
                    }}
                  >
                    {currentTurn.feedback.deliveryNote}
                  </div>
                </div>
              )}
            </div>
          )}

          <div
            style={{
              marginTop: 16,
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
            }}
          >
            {isFinalQuestion ? (
              <button
                type="button"
                className="btn btn-dark"
                disabled={isBusy}
                onClick={onEndSession}
              >
                {isBusy ? (
                  <>
                    <Loader2 size={16} className="spin" /> Generating Report...
                  </>
                ) : (
                  <>
                    View Final Viva Report <ArrowRight size={16} />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={isBusy}
                onClick={onNextQuestion}
              >
                {isBusy ? (
                  <>
                    <Loader2 size={16} className="spin" /> {busyLabel}
                  </>
                ) : currentTurn.feedback?.needsFollowUp ? (
                  <>
                    Next: Examiner Follow-up <ArrowRight size={16} />
                  </>
                ) : (
                  <>
                    Next Question <ArrowRight size={16} />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
