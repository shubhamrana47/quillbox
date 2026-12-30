import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';

interface ImportModalProps {
  activeDocTitle: string | null;
  canAppendToActive: boolean;
  initialMode: 'create' | 'append';
  onImport: (file: File, mode: 'create' | 'append') => Promise<void>;
  onClose: () => void;
}

export function ImportModal({
  activeDocTitle,
  canAppendToActive,
  initialMode,
  onImport,
  onClose,
}: ImportModalProps) {
  const [mode, setMode] = useState<'create' | 'append'>(
    initialMode === 'append' && canAppendToActive ? 'append' : 'create'
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError('Choose a .txt, .md, or .docx file first.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await onImport(selectedFile, mode);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File import failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="import-modal-title" className="modal-title">
            Import file
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          {error && <div className="error-box">{error}</div>}

          <div className="mode-toggle" role="radiogroup" aria-label="Import destination">
            <button
              type="button"
              className={`mode-option ${mode === 'create' ? 'is-selected' : ''}`}
              onClick={() => setMode('create')}
            >
              <span className="mode-option-title">New document</span>
              <span className="mode-option-desc">Convert into its own editable doc</span>
            </button>
            <button
              type="button"
              className={`mode-option ${mode === 'append' ? 'is-selected' : ''}`}
              onClick={() => canAppendToActive && setMode('append')}
              disabled={!canAppendToActive}
            >
              <span className="mode-option-title">Append to current</span>
              <span className="mode-option-desc">
                {canAppendToActive && activeDocTitle
                  ? `Add into “${activeDocTitle.slice(0, 22)}”`
                  : 'Open an editable doc first'}
              </span>
            </button>
          </div>

          <div
            className="upload-dropzone"
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
          >
            <Upload size={22} style={{ color: '#2356d8', marginBottom: 8 }} />
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              {selectedFile ? selectedFile.name : 'Choose a file to import'}
            </div>
            <p className="helper-text">
              Supported types: <strong>.txt</strong>, <strong>.md</strong>, and <strong>.docx</strong> (max 5 MB).
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !selectedFile}>
              {busy ? 'Importing...' : mode === 'create' ? 'Import as document' : 'Append into draft'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
