import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { ProjectAnalysis, SessionReport, VivaTurn } from '../types/viva';
import { formatReportMarkdown } from '../utils/reportFormatter';

interface ReportStepProps {
  analysis: ProjectAnalysis;
  report: SessionReport;
  turns: VivaTurn[];
  onPracticeAgain: () => void;
  onStartNewProject: () => void;
}

export const ReportStep: React.FC<ReportStepProps> = ({
  analysis,
  report,
  turns,
  onPracticeAgain,
  onStartNewProject,
}) => {
  const [copied, setCopied] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  const markdown = formatReportMarkdown(analysis, report, turns);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleDownload = () => {
    const slug = analysis.topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 40);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `viva-prep-${slug || 'report'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const readinessClass =
    report.readiness === 'Ready'
      ? 'badge-green'
      : report.readiness === 'Needs work'
      ? 'badge-amber'
      : 'badge-red';

  return (
    <div>
      {/* Overall Readiness & Total Score */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span
                className={`badge ${readinessClass}`}
                style={{ fontSize: 14, padding: '5px 12px' }}
              >
                Overall Readiness: {report.readiness}
              </span>
              <span className="badge badge-neutral">{analysis.subject}</span>
            </div>
            <h2 className="serif-heading" style={{ fontSize: 32 }}>
              {analysis.topic}
            </h2>
            <p style={{ margin: '8px 0 0', color: 'var(--ink-muted)', fontSize: 14.5 }}>
              {report.summaryNote}
            </p>
          </div>

          <div
            style={{
              textAlign: 'right',
              padding: '12px 18px',
              borderRadius: 12,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
              minWidth: 150,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
              TOTAL SCORE
            </div>
            <div className="mono" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>
              {report.totalScore} / {report.maxScore}
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              {report.percentage}% overall
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 18,
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
          }}
        >
          <button type="button" className="btn btn-primary" onClick={() => void handleCopy()}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied Report!' : 'Copy Report'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleDownload}>
            <Download size={16} /> Download Report (.md)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onPracticeAgain}
          >
            <RotateCcw size={16} /> Retake Viva on Same Project
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onStartNewProject}
          >
            <Upload size={16} /> New Project
          </button>
        </div>
      </div>

      {/* Weak Syllabus Topics Ranked */}
      <div className="card">
        <div className="section-title">Weak Syllabus Topics (Ranked)</div>
        {report.weakTopics.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-muted)' }}>
            No major syllabus weak spots detected in this session.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {report.weakTopics.map((wt, idx) => (
              <div
                key={`${wt.topic}-${idx}`}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-subtle)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 4,
                  }}
                >
                  <span className="mono badge badge-red">#{wt.rank || idx + 1}</span>
                  <span className="badge badge-blue">{wt.classLevel}</span>
                  <strong style={{ fontSize: 15 }}>{wt.topic}</strong>
                </div>
                <div style={{ fontSize: 14, color: 'var(--ink-muted)' }}>
                  <strong>Revise:</strong> {wt.whatToRevise}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top 5 Likely Real Viva Questions */}
      <div className="card">
        <div className="section-title">
          5 Questions Most Likely in Your Real ISC Viva
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {report.likelyRealQuestions.map((item, idx) => (
            <div
              key={idx}
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 15.5, marginBottom: 6 }}>
                {idx + 1}. {item.question}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--ink-muted)',
                  marginBottom: 8,
                }}
              >
                <strong>Why the examiner asks this:</strong> {item.whyAsked}
              </div>
              <div
                style={{
                  fontSize: 14,
                  background: 'var(--emerald-bg)',
                  border: '1px solid var(--emerald-border)',
                  borderRadius: 10,
                  padding: '10px 12px',
                  color: '#064e3b',
                }}
              >
                <strong>Model Answer:</strong> {item.modelAnswer}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3 Worst Speaking Habits */}
      <div className="card">
        <div className="section-title">Your 3 Worst Speaking Habits</div>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
          {report.worstSpeakingHabits.map((habit, idx) => (
            <li key={idx} style={{ fontSize: 14.5 }}>
              {habit}
            </li>
          ))}
        </ol>
      </div>

      {/* Full Q&A Transcript */}
      <div className="card">
        <button
          type="button"
          className="btn btn-ghost"
          style={{ width: '100%', justifyContent: 'space-between', padding: 0 }}
          onClick={() => setShowTranscript((v) => !v)}
        >
          <span className="section-title" style={{ margin: 0 }}>
            Full Session Q&amp;A Log ({turns.length} questions)
          </span>
          {showTranscript ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showTranscript && (
          <div
            style={{
              marginTop: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {turns.map((t) => (
              <div
                key={t.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 4,
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ fontSize: 14 }}>
                    Q{t.questionNumber}: {t.question}
                  </strong>
                  <span className="mono badge badge-neutral">
                    {t.feedback ? `${t.feedback.score}/5` : t.answerOutcome}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                  <strong>You:</strong> {t.userTranscript || `[${t.answerOutcome}]`}
                </div>
                {t.feedback && (
                  <div style={{ fontSize: 13.5, marginTop: 6 }}>
                    <strong>Missing:</strong> {t.feedback.wrongOrMissing}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
