import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Mic,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { ISC_SUBJECTS, ISC_SYLLABUS } from '../data/iscSyllabus';
import {
  IscSubject,
  ProjectAnalysis,
  SyllabusChapterMatch,
  VoiceEngineMode,
} from '../types/viva';

interface ScanSummaryStepProps {
  analysis: ProjectAnalysis;
  targetQuestionCount: number;
  preferredEngine: VoiceEngineMode;
  isStarting: boolean;
  onUpdateAnalysis: (updated: ProjectAnalysis) => void;
  onQuestionCountChange: (count: number) => void;
  onEngineChange: (engine: VoiceEngineMode) => void;
  onBackToUpload: () => void;
  onStartViva: () => void;
}

export const ScanSummaryStep: React.FC<ScanSummaryStepProps> = ({
  analysis,
  targetQuestionCount,
  preferredEngine,
  isStarting,
  onUpdateAnalysis,
  onQuestionCountChange,
  onEngineChange,
  onBackToUpload,
  onStartViva,
}) => {
  const [selectedAddChapter, setSelectedAddChapter] = useState('');

  const availableChapters = ISC_SYLLABUS[analysis.subject].units.flatMap((u) =>
    u.chapters.map((ch) => ({
      key: `${u.classLevel}::${u.unit}::${ch}`,
      classLevel: u.classLevel,
      unit: u.unit,
      chapter: ch,
    }))
  );

  const handleFieldChange = <K extends keyof ProjectAnalysis>(
    field: K,
    value: ProjectAnalysis[K]
  ) => {
    onUpdateAnalysis({ ...analysis, [field]: value });
  };

  const handleSubjectChange = (newSubject: IscSubject) => {
    onUpdateAnalysis({
      ...analysis,
      subject: newSubject,
    });
    setSelectedAddChapter('');
  };

  const handleRemoveChapter = (id: string) => {
    onUpdateAnalysis({
      ...analysis,
      syllabusChapters: analysis.syllabusChapters.filter((c) => c.id !== id),
    });
  };

  const handleAddChapter = () => {
    if (!selectedAddChapter) return;
    const found = availableChapters.find((c) => c.key === selectedAddChapter);
    if (!found) return;
    const alreadyExists = analysis.syllabusChapters.some(
      (c) =>
        c.chapter.toLowerCase() === found.chapter.toLowerCase() &&
        c.classLevel === found.classLevel
    );
    if (alreadyExists) {
      setSelectedAddChapter('');
      return;
    }

    const newItem: SyllabusChapterMatch = {
      id: `manual-${Date.now()}`,
      classLevel: found.classLevel,
      unit: found.unit,
      chapter: found.chapter,
      relevance: 'Added by student before viva',
    };

    onUpdateAnalysis({
      ...analysis,
      syllabusChapters: [...analysis.syllabusChapters, newItem],
    });
    setSelectedAddChapter('');
  };

  return (
    <div>
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <span className="badge badge-green" style={{ marginBottom: 8 }}>
              Project Scanned
            </span>
            <h2 className="serif-heading" style={{ fontSize: 30 }}>
              Confirm what I extracted before we begin
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--ink-muted)' }}>
              Fix the subject, topic, details, or ISC syllabus chapters below if
              anything needs adjustment.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onBackToUpload}
          >
            <ArrowLeft size={15} /> Add / Edit Files
          </button>
        </div>

        {analysis.isTooThin && (
          <div className="banner banner-error" style={{ marginBottom: 16 }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Project looks too thin for a full viva:</strong>{' '}
              {analysis.thinReason ||
                'Key sections (methodology, data, formulas, or code) were missing.'}{' '}
              Upload the rest of your project or paste more details before starting,
              or proceed if you only want a quick check on what is uploaded.
            </div>
          </div>
        )}

        {analysis.missingOrUnreadable.length > 0 && (
          <div className="banner banner-warn" style={{ marginBottom: 16 }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Missing or unreadable in upload:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {analysis.missingOrUnreadable.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="grid-2">
          <div>
            <label className="label" htmlFor="scan-subject">
              ISC Subject Persona
            </label>
            <select
              id="scan-subject"
              className="select"
              value={analysis.subject}
              onChange={(e) => handleSubjectChange(e.target.value as IscSubject)}
            >
              {ISC_SUBJECTS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="scan-topic">
              Project Topic / Title
            </label>
            <input
              id="scan-topic"
              className="input"
              value={analysis.topic}
              onChange={(e) => handleFieldChange('topic', e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2" style={{ marginTop: 14 }}>
          <div>
            <label className="label" htmlFor="scan-objective">
              What you claimed to do (Aim / Objective)
            </label>
            <textarea
              id="scan-objective"
              className="textarea"
              style={{ minHeight: 84 }}
              value={analysis.claimedObjective}
              onChange={(e) =>
                handleFieldChange('claimedObjective', e.target.value)
              }
            />
          </div>
          <div>
            <label className="label" htmlFor="scan-method">
              Method / Apparatus / Algorithm
            </label>
            <textarea
              id="scan-method"
              className="textarea"
              style={{ minHeight: 84 }}
              value={analysis.methodologyOrApparatus}
              onChange={(e) =>
                handleFieldChange('methodologyOrApparatus', e.target.value)
              }
            />
          </div>
          <div>
            <label className="label" htmlFor="scan-data">
              Data, Observations or Results
            </label>
            <textarea
              id="scan-data"
              className="textarea"
              style={{ minHeight: 84 }}
              value={analysis.dataOrResults}
              onChange={(e) => handleFieldChange('dataOrResults', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="scan-formulas">
              Formulas &amp; Equations
            </label>
            <textarea
              id="scan-formulas"
              className="textarea"
              style={{ minHeight: 84 }}
              value={analysis.formulasAndEquations}
              onChange={(e) =>
                handleFieldChange('formulasAndEquations', e.target.value)
              }
            />
          </div>
          <div>
            <label className="label" htmlFor="scan-diagrams">
              Diagrams &amp; Figures
            </label>
            <input
              id="scan-diagrams"
              className="input"
              value={analysis.diagramsAndFigures}
              onChange={(e) =>
                handleFieldChange('diagramsAndFigures', e.target.value)
              }
            />
          </div>
          <div>
            <label className="label" htmlFor="scan-code">
              Code / Technical Implementation
            </label>
            <input
              id="scan-code"
              className="input"
              value={analysis.codeSummary}
              onChange={(e) => handleFieldChange('codeSummary', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <BookOpen size={18} color="#1e40af" />
          <h3 style={{ margin: 0, fontSize: 16 }}>
            ISC Class 12 Syllabus Chapters Touched
          </h3>
        </div>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
          Questions will be locked to your uploaded project and these ISC chapters.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {analysis.syllabusChapters.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              No specific chapters mapped yet — add one below.
            </div>
          ) : (
            analysis.syllabusChapters.map((ch) => (
              <div
                key={ch.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-subtle)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-blue">{ch.classLevel}</span>
                    <strong style={{ fontSize: 14 }}>{ch.chapter}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>
                    {ch.unit} — {ch.relevance}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Remove ${ch.chapter}`}
                  onClick={() => handleRemoveChapter(ch.id)}
                >
                  <X size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        <div
          style={{
            display: 'flex',
            gap: 8,
            marginTop: 12,
            flexWrap: 'wrap',
          }}
        >
          <select
            className="select"
            style={{ flex: 1, minWidth: 220 }}
            value={selectedAddChapter}
            onChange={(e) => setSelectedAddChapter(e.target.value)}
          >
            <option value="">+ Add an ISC {analysis.subject} chapter...</option>
            {availableChapters.map((opt) => (
              <option key={opt.key} value={opt.key}>
                [{opt.classLevel}] {opt.chapter}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!selectedAddChapter}
            onClick={handleAddChapter}
          >
            <Plus size={15} /> Add Chapter
          </button>
        </div>
      </div>

      <div className="card">
        <div className="grid-2" style={{ alignItems: 'end' }}>
          <div>
            <label className="label" htmlFor="question-count">
              Viva Length (Number of Questions)
            </label>
            <select
              id="question-count"
              className="select"
              value={targetQuestionCount}
              onChange={(e) => onQuestionCountChange(Number(e.target.value))}
            >
              {[5, 8, 10, 12, 15].map((n) => (
                <option key={n} value={n}>
                  {n} questions {n === 10 ? '(Default ISC Viva)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="voice-engine">
              Spoken Viva Mode
            </label>
            <select
              id="voice-engine"
              className="select"
              value={preferredEngine}
              onChange={(e) =>
                onEngineChange(e.target.value as VoiceEngineMode)
              }
            >
              <option value="speech_api">
                Browser Speech Recognition + TTS (Recommended / Reliable)
              </option>
              <option value="gemini_live">
                Gemini Live Real-Time Audio (Beta — auto-fallback if unavailable)
              </option>
            </select>
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 13, color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={15} color="#1e40af" />
            Examiner persona: <strong>{analysis.subject} External Examiner</strong>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isStarting}
            onClick={onStartViva}
          >
            <Mic size={16} />
            {isStarting ? 'Preparing First Question...' : 'Start Spoken Viva →'}
          </button>
        </div>
      </div>
    </div>
  );
};
