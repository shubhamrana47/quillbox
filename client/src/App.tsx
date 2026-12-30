import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import UnderlineExtension from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import TurndownService from 'turndown';
import { Download, Menu, Save, Share2, Trash2 } from 'lucide-react';
import { api } from './api/client';
import type { DocumentDetail, DocumentSummary, User } from './types';
import { Sidebar } from './components/Sidebar';
import { EditorToolbar } from './components/EditorToolbar';
import { ShareModal } from './components/ShareModal';
import { ImportModal } from './components/ImportModal';

type SaveState = 'saved' | 'unsaved' | 'saving' | 'error';

const STORAGE_USER_KEY = 'quillbox_active_user';

export function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>(() => {
    return localStorage.getItem(STORAGE_USER_KEY) || 'usr_maya';
  });

  const [ownedDocs, setOwnedDocs] = useState<DocumentSummary[]>([]);
  const [sharedDocs, setSharedDocs] = useState<DocumentSummary[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentDetail | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [loadingDoc, setLoadingDoc] = useState(false);

  const [showShareModal, setShowShareModal] = useState(false);
  const [importModalMode, setImportModalMode] = useState<'create' | 'append' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const autosaveTimerRef = useRef<number | null>(null);
  const activeDocRef = useRef<DocumentDetail | null>(null);
  const activeUserRef = useRef<string>(activeUserId);

  activeDocRef.current = activeDoc;
  activeUserRef.current = activeUserId;

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const canEdit = activeDoc ? activeDoc.role === 'owner' || activeDoc.role === 'editor' : false;
  const isOwner = activeDoc?.role === 'owner';

  const refreshDocLists = useCallback(async (userId: string) => {
    const res = await api.listDocuments(userId);
    setOwnedDocs(res.owned);
    setSharedDocs(res.shared);
    return res;
  }, []);

  const saveContent = useCallback(
    async (docId: string, html: string) => {
      const userId = activeUserRef.current;
      setSaveState('saving');
      try {
        const res = await api.updateDocument(userId, docId, { content: html });
        if (activeDocRef.current?.id === docId) {
          setActiveDoc(res.document);
        }
        setSaveState('saved');
        await refreshDocLists(userId);
      } catch (err) {
        setSaveState('error');
        showToast(err instanceof Error ? err.message : 'Failed to save changes.', true);
      }
    },
    [refreshDocLists, showToast]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      UnderlineExtension,
      Placeholder.configure({
        placeholder: 'Start writing, or import a .txt, .md, or .docx file...',
      }),
    ],
    content: '<p></p>',
    editable: false,
    onUpdate: ({ editor: instance }) => {
      const doc = activeDocRef.current;
      if (!doc || doc.role === 'viewer') return;

      const html = instance.getHTML();
      setSaveState('unsaved');
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(() => {
        void saveContent(doc.id, html);
      }, 700);
    },
  });

  const openDocument = useCallback(
    async (userId: string, docId: string) => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      setLoadingDoc(true);
      try {
        const res = await api.getDocument(userId, docId);
        setActiveDoc(res.document);
        setTitleDraft(res.document.title);
        setSaveState('saved');
        if (editor) {
          editor.setEditable(res.document.role !== 'viewer');
          editor.commands.setContent(res.document.content, false);
        }
      } catch (err) {
        setActiveDoc(null);
        showToast(err instanceof Error ? err.message : 'Could not open document.', true);
      } finally {
        setLoadingDoc(false);
      }
    },
    [editor, showToast]
  );

  // Sync editor content once TipTap finishes mounting
  useEffect(() => {
    if (!editor || !activeDoc) return;
    editor.setEditable(activeDoc.role !== 'viewer');
    if (editor.getHTML() !== activeDoc.content) {
      editor.commands.setContent(activeDoc.content, false);
    }
  }, [editor, activeDoc?.id, activeDoc?.role]);

  // Load users on initial boot
  useEffect(() => {
    api
      .getUsers()
      .then((res) => {
        setUsers(res.users);
        const exists = res.users.some((u) => u.id === activeUserId);
        if (!exists && res.users[0]) {
          setActiveUserId(res.users[0].id);
        }
      })
      .catch((err) => showToast(err.message, true));
  }, []);

  // Reload workspace when user switches
  useEffect(() => {
    if (!activeUserId) return;
    localStorage.setItem(STORAGE_USER_KEY, activeUserId);
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }

    refreshDocLists(activeUserId)
      .then((lists) => {
        const allIds = [...lists.owned, ...lists.shared].map((d) => d.id);
        const currentStillAccessible = activeDocRef.current && allIds.includes(activeDocRef.current.id);
        const nextId = currentStillAccessible ? activeDocRef.current!.id : allIds[0];
        if (nextId) {
          void openDocument(activeUserId, nextId);
        } else {
          setActiveDoc(null);
          setTitleDraft('');
        }
      })
      .catch((err) => showToast(err.message, true));
  }, [activeUserId, refreshDocLists, openDocument, showToast]);

  async function handleCreateDoc() {
    try {
      const res = await api.createDocument(activeUserId, {
        title: 'Untitled Document',
        content: '<h1>Untitled Document</h1><p></p>',
      });
      await refreshDocLists(activeUserId);
      setActiveDoc(res.document);
      setTitleDraft(res.document.title);
      setSaveState('saved');
      if (editor) {
        editor.setEditable(true);
        editor.commands.setContent(res.document.content, false);
        editor.commands.focus('end');
      }
      showToast('Created new document.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create document.', true);
    }
  }

  async function handleRenameCommit() {
    if (!activeDoc || !isOwner) return;
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setTitleDraft(activeDoc.title);
      return;
    }
    if (trimmed === activeDoc.title) return;

    setSaveState('saving');
    try {
      const res = await api.updateDocument(activeUserId, activeDoc.id, { title: trimmed });
      setActiveDoc(res.document);
      setTitleDraft(res.document.title);
      setSaveState('saved');
      await refreshDocLists(activeUserId);
      showToast('Renamed document.');
    } catch (err) {
      setTitleDraft(activeDoc.title);
      setSaveState('error');
      showToast(err instanceof Error ? err.message : 'Rename failed.', true);
    }
  }

  async function handleManualSave() {
    if (!activeDoc || !editor || !canEdit) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    await saveContent(activeDoc.id, editor.getHTML());
    showToast('Saved changes.');
  }

  async function handleDeleteDoc() {
    if (!activeDoc || !isOwner) return;
    const confirmed = window.confirm(`Delete “${activeDoc.title}”? This cannot be undone.`);
    if (!confirmed) return;

    try {
      await api.deleteDocument(activeUserId, activeDoc.id);
      const lists = await refreshDocLists(activeUserId);
      const next = lists.owned[0] ?? lists.shared[0] ?? null;
      if (next) {
        await openDocument(activeUserId, next.id);
      } else {
        setActiveDoc(null);
        setTitleDraft('');
      }
      showToast('Deleted document.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete document.', true);
    }
  }

  async function handleShare(targetUserId: string, role: 'viewer' | 'editor') {
    if (!activeDoc) return;
    const res = await api.shareDocument(activeUserId, activeDoc.id, { userId: targetUserId, role });
    setActiveDoc({ ...activeDoc, shares: res.shares });
    await refreshDocLists(activeUserId);
    showToast('Updated sharing access.');
  }

  async function handleRevoke(targetUserId: string) {
    if (!activeDoc) return;
    const res = await api.revokeShare(activeUserId, activeDoc.id, targetUserId);
    setActiveDoc({ ...activeDoc, shares: res.shares });
    await refreshDocLists(activeUserId);
    showToast('Removed collaborator access.');
  }

  async function handleImport(file: File, mode: 'create' | 'append') {
    const targetId = mode === 'append' && activeDoc ? activeDoc.id : undefined;
    const res = await api.importFile(activeUserId, file, targetId);
    await refreshDocLists(activeUserId);
    setActiveDoc(res.document);
    setTitleDraft(res.document.title);
    setSaveState('saved');
    if (editor) {
      editor.setEditable(res.document.role !== 'viewer');
      editor.commands.setContent(res.document.content, false);
    }
    showToast(
      res.mode === 'created'
        ? `Imported ${res.importedFilename} as a new document.`
        : `Appended ${res.importedFilename} into current document.`
    );
  }

  function handleExportMarkdown() {
    if (!activeDoc || !editor) return;
    const turndown = new TurndownService({ headingStyle: 'atx' });
    const markdown = turndown.turndown(editor.getHTML());
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = activeDoc.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'document';
    link.href = url;
    link.download = `${safeName}.md`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported Markdown file.');
  }

  const currentUser = users.find((u) => u.id === activeUserId) ?? null;

  return (
    <div className="workspace-shell">
      <Sidebar
        users={users}
        currentUser={currentUser}
        onSelectUser={setActiveUserId}
        ownedDocs={ownedDocs}
        sharedDocs={sharedDocs}
        activeDocId={activeDoc?.id ?? null}
        onSelectDoc={(docId) => void openDocument(activeUserId, docId)}
        onCreateDoc={() => void handleCreateDoc()}
        onOpenImport={() => setImportModalMode('create')}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="editor-stage">
        {activeDoc ? (
          <>
            <header className="doc-header">
              <div className="doc-header-left">
                <button
                  type="button"
                  className="btn btn-ghost mobile-menu-btn"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open document list"
                >
                  <Menu size={18} />
                </button>
                <input
                  type="text"
                  className="title-input"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => void handleRenameCommit()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  disabled={!isOwner}
                  aria-label="Document title"
                  title={isOwner ? 'Click to rename document' : 'Only the owner can rename'}
                />
              </div>

              <div className="doc-header-right">
                <span className={`save-status ${saveState === 'error' ? 'is-error' : ''}`}>
                  {saveState === 'saving'
                    ? 'Saving...'
                    : saveState === 'unsaved'
                      ? 'Unsaved changes'
                      : saveState === 'error'
                        ? 'Save failed'
                        : 'Saved'}
                </span>

                {canEdit && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void handleManualSave()}
                    disabled={saveState === 'saving'}
                  >
                    <Save size={14} />
                    Save
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleExportMarkdown}
                  title="Export as Markdown (.md)"
                >
                  <Download size={14} />
                  Export
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowShareModal(true)}
                >
                  <Share2 size={14} />
                  Share{activeDoc.shares.length > 0 ? ` (${activeDoc.shares.length})` : ''}
                </button>

                {isOwner && (
                  <button
                    type="button"
                    className="btn btn-danger-ghost"
                    onClick={() => void handleDeleteDoc()}
                    aria-label="Delete document"
                    title="Delete document"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </header>

            {activeDoc.role !== 'owner' && (
              <div className="context-banner">
                <span>
                  Shared by <strong>{activeDoc.owner.name}</strong> — you have{' '}
                  <strong>{activeDoc.role === 'editor' ? 'editor' : 'view-only'}</strong> access.
                </span>
              </div>
            )}

            <EditorToolbar
              editor={editor}
              canEdit={canEdit}
              onImportIntoDraft={() => setImportModalMode('append')}
            />

            <div className="canvas-scroll">
              <article className="paper-sheet" aria-busy={loadingDoc}>
                {activeDoc.sourceFilename && (
                  <div className="sheet-origin-note">
                    <span>Imported from {activeDoc.sourceFilename}</span>
                  </div>
                )}
                <EditorContent editor={editor} />
              </article>
            </div>
          </>
        ) : (
          <div className="empty-stage">
            <div className="empty-card">
              <h2>Start a document</h2>
              <p>
                Write from a blank page or import a <strong>.txt</strong>, <strong>.md</strong>, or{' '}
                <strong>.docx</strong> file to begin editing.
              </p>
              <div className="empty-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleCreateDoc()}
                >
                  Create document
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setImportModalMode('create')}
                >
                  Import file
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {showShareModal && activeDoc && (
        <ShareModal
          document={activeDoc}
          users={users}
          onShare={handleShare}
          onRevoke={handleRevoke}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {importModalMode && (
        <ImportModal
          activeDocTitle={activeDoc?.title ?? null}
          canAppendToActive={canEdit}
          initialMode={importModalMode}
          onImport={handleImport}
          onClose={() => setImportModalMode(null)}
        />
      )}

      {toast && (
        <div
          className={`toast-banner ${toast.isError ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
