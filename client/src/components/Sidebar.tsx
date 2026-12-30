import { Feather, FilePlus2, Upload, X } from 'lucide-react';
import type { DocumentSummary, User } from '../types';

interface SidebarProps {
  users: User[];
  currentUser: User | null;
  onSelectUser: (userId: string) => void;
  ownedDocs: DocumentSummary[];
  sharedDocs: DocumentSummary[];
  activeDocId: string | null;
  onSelectDoc: (docId: string) => void;
  onCreateDoc: () => void;
  onOpenImport: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function Sidebar({
  users,
  currentUser,
  onSelectUser,
  ownedDocs,
  sharedDocs,
  activeDocId,
  onSelectDoc,
  onCreateDoc,
  onOpenImport,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {isOpenMobile && (
        <div
          className="mobile-drawer-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${isOpenMobile ? 'is-open' : ''}`} aria-label="Workspace navigation">
        <div className="sidebar-top">
          <div className="brand-row">
            <div className="brand-mark">
              <span className="brand-icon" aria-hidden="true">
                <Feather size={15} />
              </span>
              <span>Quillbox</span>
            </div>
            {isOpenMobile && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onCloseMobile}
                aria-label="Close navigation"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="user-switcher">
            <label htmlFor="active-account-select" className="user-switcher-label">
              Signed in as
            </label>
            <select
              id="active-account-select"
              className="user-select"
              value={currentUser?.id ?? ''}
              onChange={(e) => onSelectUser(e.target.value)}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.roleLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sidebar-actions">
          <button type="button" className="btn btn-primary" onClick={onCreateDoc}>
            <FilePlus2 size={14} />
            New doc
          </button>
          <button type="button" className="btn btn-secondary" onClick={onOpenImport}>
            <Upload size={14} />
            Import file
          </button>
        </div>

        <div className="sidebar-lists">
          <section className="doc-section" aria-label="Owned documents">
            <div className="doc-section-header">
              <span>Owned by you</span>
              <span className="doc-section-count">{ownedDocs.length}</span>
            </div>
            {ownedDocs.length === 0 ? (
              <div className="sidebar-empty">No documents yet. Create or import one above.</div>
            ) : (
              <ul className="doc-list">
                {ownedDocs.map((doc) => (
                  <li key={doc.id}>
                    <button
                      type="button"
                      className={`doc-item-btn ${activeDocId === doc.id ? 'is-active' : ''}`}
                      onClick={() => {
                        onSelectDoc(doc.id);
                        onCloseMobile();
                      }}
                    >
                      <span className="doc-item-title-row">
                        <span className="doc-item-title">{doc.title}</span>
                      </span>
                      <span className="doc-item-meta">
                        <span>Updated {formatShortDate(doc.updatedAt)}</span>
                        {doc.shareCount > 0 && (
                          <span>Shared with {doc.shareCount}</span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="doc-section" aria-label="Shared documents">
            <div className="doc-section-header">
              <span>Shared with you</span>
              <span className="doc-section-count">{sharedDocs.length}</span>
            </div>
            {sharedDocs.length === 0 ? (
              <div className="sidebar-empty">
                Documents shared by teammates will appear here.
              </div>
            ) : (
              <ul className="doc-list">
                {sharedDocs.map((doc) => (
                  <li key={doc.id}>
                    <button
                      type="button"
                      className={`doc-item-btn ${activeDocId === doc.id ? 'is-active' : ''}`}
                      onClick={() => {
                        onSelectDoc(doc.id);
                        onCloseMobile();
                      }}
                    >
                      <span className="doc-item-title-row">
                        <span className="doc-item-title">{doc.title}</span>
                        <span className="shared-pill">
                          {doc.role === 'editor' ? 'Can edit' : 'View only'}
                        </span>
                      </span>
                      <span className="doc-item-meta">
                        <span>From {doc.owner.name}</span>
                        <span>{formatShortDate(doc.updatedAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </>
  );
}
