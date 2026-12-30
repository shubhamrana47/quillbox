import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { DocumentDetail, User } from '../types';

interface ShareModalProps {
  document: DocumentDetail;
  users: User[];
  onShare: (targetUserId: string, role: 'viewer' | 'editor') => Promise<void>;
  onRevoke: (targetUserId: string) => Promise<void>;
  onClose: () => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function ShareModal({ document, users, onShare, onRevoke, onClose }: ShareModalProps) {
  const isOwner = document.role === 'owner';
  const eligibleUsers = users.filter((u) => u.id !== document.owner.id);

  const [selectedUserId, setSelectedUserId] = useState<string>(eligibleUsers[0]?.id ?? '');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddShare(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setError(null);
    setBusy(true);
    try {
      await onShare(selectedUserId, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not share document.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(targetUserId: string, nextRole: 'viewer' | 'editor') {
    setError(null);
    setBusy(true);
    try {
      await onShare(targetUserId, nextRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(targetUserId: string) {
    setError(null);
    setBusy(true);
    try {
      await onRevoke(targetUserId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove access.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="share-modal-title">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="share-modal-title" className="modal-title">
            Share “{document.title}”
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="error-box">{error}</div>}

          {isOwner ? (
            <form onSubmit={handleAddShare} className="field-row">
              <select
                className="select-input"
                style={{ flex: 1 }}
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                aria-label="Choose teammate"
                disabled={busy}
              >
                {eligibleUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.email}
                  </option>
                ))}
              </select>
              <select
                className="select-input"
                value={role}
                onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')}
                aria-label="Access level"
                disabled={busy}
              >
                <option value="editor">Can edit</option>
                <option value="viewer">View only</option>
              </select>
              <button type="submit" className="btn btn-primary" disabled={busy || !selectedUserId}>
                Grant access
              </button>
            </form>
          ) : (
            <p className="helper-text">
              Only the owner ({document.owner.name}) can add or remove collaborators.
            </p>
          )}

          <div>
            <p className="helper-text" style={{ marginBottom: 8, fontWeight: 600 }}>
              People with access
            </p>
            <ul className="share-list">
              <li className="share-row">
                <div className="share-person">
                  <span
                    className="avatar-dot"
                    style={{ backgroundColor: document.owner.avatarColor }}
                  >
                    {getInitials(document.owner.name)}
                  </span>
                  <div>
                    <div className="share-person-name">{document.owner.name}</div>
                    <div className="share-person-email">{document.owner.email}</div>
                  </div>
                </div>
                <span className="helper-text" style={{ fontWeight: 600 }}>
                  Owner
                </span>
              </li>

              {document.shares.map((share) => (
                <li key={share.userId} className="share-row">
                  <div className="share-person">
                    <span
                      className="avatar-dot"
                      style={{ backgroundColor: share.avatarColor }}
                    >
                      {getInitials(share.name)}
                    </span>
                    <div>
                      <div className="share-person-name">{share.name}</div>
                      <div className="share-person-email">{share.email}</div>
                    </div>
                  </div>
                  <div className="share-controls">
                    {isOwner ? (
                      <>
                        <select
                          className="select-input"
                          value={share.role}
                          onChange={(e) =>
                            handleRoleChange(share.userId, e.target.value as 'viewer' | 'editor')
                          }
                          disabled={busy}
                          aria-label={`Access level for ${share.name}`}
                        >
                          <option value="editor">Can edit</option>
                          <option value="viewer">View only</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-danger-ghost"
                          onClick={() => handleRevoke(share.userId)}
                          disabled={busy}
                          aria-label={`Remove ${share.name}`}
                          title="Remove access"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    ) : (
                      <span className="helper-text">
                        {share.role === 'editor' ? 'Can edit' : 'View only'}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="helper-text">
            Tip: switch accounts in the left sidebar to preview how this document looks for another teammate.
          </p>
        </div>
      </div>
    </div>
  );
}
