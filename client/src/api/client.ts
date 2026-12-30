import type { DocumentDetail, DocumentShare, DocumentSummary, User } from '../types';

async function request<T>(
  url: string,
  options: RequestInit = {},
  userId?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (userId) {
    headers.set('x-user-id', userId);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getUsers(): Promise<{ users: User[] }> {
    return request('/api/users');
  },

  listDocuments(userId: string): Promise<{ owned: DocumentSummary[]; shared: DocumentSummary[] }> {
    return request('/api/documents', {}, userId);
  },

  getDocument(userId: string, id: string): Promise<{ document: DocumentDetail }> {
    return request(`/api/documents/${encodeURIComponent(id)}`, {}, userId);
  },

  createDocument(
    userId: string,
    payload: { title?: string; content?: string }
  ): Promise<{ document: DocumentDetail }> {
    return request(
      '/api/documents',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      userId
    );
  },

  updateDocument(
    userId: string,
    id: string,
    payload: { title?: string; content?: string }
  ): Promise<{ document: DocumentDetail }> {
    return request(
      `/api/documents/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      userId
    );
  },

  deleteDocument(userId: string, id: string): Promise<void> {
    return request(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }, userId);
  },

  shareDocument(
    userId: string,
    id: string,
    payload: { email?: string; userId?: string; role: 'viewer' | 'editor' }
  ): Promise<{ shares: DocumentShare[] }> {
    return request(
      `/api/documents/${encodeURIComponent(id)}/shares`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      userId
    );
  },

  revokeShare(
    userId: string,
    id: string,
    targetUserId: string
  ): Promise<{ shares: DocumentShare[] }> {
    return request(
      `/api/documents/${encodeURIComponent(id)}/shares/${encodeURIComponent(targetUserId)}`,
      { method: 'DELETE' },
      userId
    );
  },

  importFile(
    userId: string,
    file: File,
    targetDocumentId?: string
  ): Promise<{ mode: 'created' | 'appended'; importedFilename: string; document: DocumentDetail }> {
    const formData = new FormData();
    formData.append('file', file);
    if (targetDocumentId) {
      formData.append('targetDocumentId', targetDocumentId);
    }
    return request(
      '/api/documents/import',
      {
        method: 'POST',
        body: formData,
      },
      userId
    );
  },
};
