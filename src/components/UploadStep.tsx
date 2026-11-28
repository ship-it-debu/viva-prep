import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  FileCode,
  FileImage,
  FileText,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { UploadedProjectFile } from '../types/viva';
import { parseProjectFile } from '../utils/fileParser';

interface UploadStepProps {
  files: UploadedProjectFile[];
  typedNotes: string;
  isScanning: boolean;
  errorMessage: string | null;
  hasApiKey: boolean;
  hasPreviousProject: boolean;
  onAddFiles: (newFiles: UploadedProjectFile[], replace?: boolean) => void;
  onClearAllFiles: () => void;
  onRemoveFile: (id: string) => void;
  onTypedNotesChange: (text: string) => void;
  onScanProject: () => void;
  onOpenApiKeyModal: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({ kind }: { kind: UploadedProjectFile['kind'] }) {
  if (kind === 'image') return <FileImage size={18} color="#1e40af" />;
  if (kind === 'code') return <FileCode size={18} color="#0f766e" />;
  return <FileText size={18} color="#4b5563" />;
}

export const UploadStep: React.FC<UploadStepProps> = ({
  files,
  typedNotes,
  isScanning,
  errorMessage,
  hasApiKey,
  hasPreviousProject,
  onAddFiles,
  onClearAllFiles,
  onRemoveFile,
  onTypedNotesChange,
  onScanProject,
  onOpenApiKeyModal,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsingCount, setParsingCount] = useState(0);
  const [replaceMode, setReplaceMode] = useState(true);

  const handleSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const rawArray = Array.from(fileList);
    setParsingCount(rawArray.length);
    try {
      const parsed = await Promise.all(rawArray.map((f) => parseProjectFile(f)));
      const shouldReplace = replaceMode || hasPreviousProject || files.length === 0;
      onAddFiles(parsed, shouldReplace);
    } finally {
      setParsingCount(0);
    }
  };

  const canScan =
    (files.length > 0 || typedNotes.trim().length > 0) &&
    !isScanning &&
    parsingCount === 0;

  return (
    <div className="card">
      <div style={{ marginBottom: 18 }}>
        <h2 className="serif-heading" style={{ fontSize: 30 }}>
          Upload your ISC Class 12 project
        </h2>
        <p style={{ margin: '6px 0 0', color: 'var(--ink-muted)', fontSize: 14 }}>
          Add your PDF report, DOCX file, diagram/observation photos, source code,
          or typed notes — multiple files combine into one project scan.
        </p>
      </div>

      {!hasApiKey && (
        <div className="banner banner-warn" style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <strong>Gemini API Key needed.</strong> Enter your Gemini API key to
            scan your project and run the examiner viva.
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenApiKeyModal}
          >
            Set API Key
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="banner banner-error" style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{errorMessage}</div>
        </div>
      )}

      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleSelectedFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.gif,.java,.py,.c,.cpp,.h,.js,.ts,.tsx,.jsx,.html,.css,.sql,.csv,.json,.md,.txt"
          onChange={(e) => {
            void handleSelectedFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <UploadCloud
          size={34}
          color="#1e40af"
          style={{ marginBottom: 10 }}
        />
        <div style={{ fontWeight: 600, fontSize: 15 }}>
          {parsingCount > 0
            ? `Reading ${parsingCount} file(s)...`
            : 'Drop project files here or click to browse'}
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 4 }}>
          Supports PDF, DOCX, PNG/JPG diagrams, Java/Python/C++/JS code, CSV &amp; TXT
        </div>
      </div>

      {files.length > 0 && (
        <div
          style={{
            marginTop: 12,
            marginBottom: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '9px 12px',
            borderRadius: 8,
            background: 'var(--surface-subtle)',
            fontSize: 13,
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
              margin: 0,
            }}
          >
            <input
              type="checkbox"
              checked={replaceMode}
              onChange={(e) => setReplaceMode(e.target.checked)}
            />
            <span>
              <strong>Upload as new project</strong> (replaces previous files)
            </span>
          </label>
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={onClearAllFiles}
          >
            <Trash2 size={13} /> Clear all &amp; start new project
          </button>
        </div>
      )}

      {files.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: 'var(--ink-muted)',
              marginBottom: 6,
            }}
          >
            Current Project Files ({files.length})
          </div>
          <div className="file-list">
            {files.map((f) => (
              <div className="file-row" key={f.id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <FileIcon kind={f.kind} />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 14,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {f.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {formatBytes(f.size)}
                      {f.parseNote ? ` • ${f.parseNote}` : ''}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <span
                    className={`badge ${
                      f.parseStatus === 'ok'
                        ? 'badge-green'
                        : f.parseStatus === 'partial'
                        ? 'badge-amber'
                        : 'badge-red'
                    }`}
                  >
                    {f.parseStatus === 'ok'
                      ? 'Ready'
                      : f.parseStatus === 'partial'
                      ? 'Visual / Partial'
                      : 'Unreadable'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => onRemoveFile(f.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: 18 }}>
        <label className="label" htmlFor="typed-project-notes">
          Or paste / type project text, code, readings, or missing details
        </label>
        <textarea
          id="typed-project-notes"
          className="textarea"
          placeholder="Paste your aim, apparatus, readings, Java/Python code, accounting tables, or additional notes..."
          value={typedNotes}
          onChange={(e) => onTypedNotesChange(e.target.value)}
        />
      </div>

      <div
        style={{
          marginTop: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
          {files.length} file(s) attached
          {typedNotes.trim() ? ' + typed text included' : ''}
        </span>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canScan}
          onClick={onScanProject}
        >
          {isScanning ? (
            <>
              <Loader2 size={16} className="spin" /> Scanning &amp; Mapping ISC Syllabus...
            </>
          ) : (
            'Scan Project & Map Syllabus →'
          )}
        </button>
      </div>
    </div>
  );
};
