import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import type { UserRow } from './db.js';
import { sanitizeRichText } from './sanitize.js';
import { parseUploadedFile, UnsupportedFileError } from './fileImport.js';

type AccessRole = 'owner' | 'editor' | 'viewer';

interface AuthedRequest extends Request {
  currentUser?: UserRow;
}

interface DocumentRecord {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  source_filename: string | null;
  created_at: string;
  updated_at: string;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

export function createApp(db: DatabaseSync): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'quillbox' });
  });

  // List seeded/available users for lightweight account switching & sharing
  app.get('/api/users', (_req, res) => {
    const users = db
      .prepare('SELECT id, name, email, role_label, avatar_color FROM users ORDER BY name ASC')
      .all() as unknown as UserRow[];
    res.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        roleLabel: u.role_label,
        avatarColor: u.avatar_color,
      })),
    });
  });

  // Lightweight user identification middleware
  function requireUser(req: AuthedRequest, res: Response, next: NextFunction): void {
    const userId = req.header('x-user-id');
    if (!userId) {
      res.status(401).json({ error: 'Missing x-user-id header. Select a user account first.' });
      return;
    }

    const user = db
      .prepare('SELECT id, name, email, role_label, avatar_color FROM users WHERE id = ?')
      .get(userId) as unknown as UserRow | undefined;

    if (!user) {
      res.status(401).json({ error: 'Unknown user account.' });
      return;
    }

    req.currentUser = user;
    next();
  }

  function resolveAccess(
    docId: string,
    userId: string
  ): { doc: DocumentRecord; role: AccessRole } | null {
    const doc = db
      .prepare(
        'SELECT id, title, content, owner_id, source_filename, created_at, updated_at FROM documents WHERE id = ?'
      )
      .get(docId) as unknown as DocumentRecord | undefined;

    if (!doc) return null;
    if (doc.owner_id === userId) {
      return { doc, role: 'owner' };
    }

    const share = db
      .prepare('SELECT role FROM document_shares WHERE document_id = ? AND user_id = ?')
      .get(docId, userId) as unknown as { role: 'viewer' | 'editor' } | undefined;

    if (!share) {
      return { doc, role: 'none' as unknown as AccessRole };
    }

    return { doc, role: share.role };
  }

  function getSharesForDoc(docId: string) {
    const rows = db
      .prepare(
        `SELECT s.user_id, s.role, s.created_at, u.name, u.email, u.role_label, u.avatar_color
         FROM document_shares s
         JOIN users u ON u.id = s.user_id
         WHERE s.document_id = ?
         ORDER BY s.created_at ASC`
      )
      .all(docId) as unknown as Array<{
      user_id: string;
      role: 'viewer' | 'editor';
      created_at: string;
      name: string;
      email: string;
      role_label: string;
      avatar_color: string;
    }>;

    return rows.map((r) => ({
      userId: r.user_id,
      name: r.name,
      email: r.email,
      roleLabel: r.role_label,
      avatarColor: r.avatar_color,
      role: r.role,
      sharedAt: r.created_at,
    }));
  }

  function serializeDocument(doc: DocumentRecord, role: AccessRole) {
    const owner = db
      .prepare('SELECT id, name, email, role_label, avatar_color FROM users WHERE id = ?')
      .get(doc.owner_id) as unknown as UserRow;

    const shares = getSharesForDoc(doc.id);

    return {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      sourceFilename: doc.source_filename,
      createdAt: doc.created_at,
      updatedAt: doc.updated_at,
      role,
      owner: {
        id: owner.id,
        name: owner.name,
        email: owner.email,
        roleLabel: owner.role_label,
        avatarColor: owner.avatar_color,
      },
      shares,
    };
  }

  // List owned and shared documents for current user
  app.get('/api/documents', requireUser, (req: AuthedRequest, res) => {
    const userId = req.currentUser!.id;

    const ownedRows = db
      .prepare(
        `SELECT d.id, d.title, d.source_filename, d.created_at, d.updated_at,
                u.id as owner_id, u.name as owner_name, u.email as owner_email, u.avatar_color as owner_color,
                (SELECT COUNT(*) FROM document_shares s WHERE s.document_id = d.id) as share_count
         FROM documents d
         JOIN users u ON u.id = d.owner_id
         WHERE d.owner_id = ?
         ORDER BY d.updated_at DESC`
      )
      .all(userId) as unknown as Array<{
      id: string;
      title: string;
      source_filename: string | null;
      created_at: string;
      updated_at: string;
      owner_id: string;
      owner_name: string;
      owner_email: string;
      owner_color: string;
      share_count: number;
    }>;

    const sharedRows = db
      .prepare(
        `SELECT d.id, d.title, d.source_filename, d.created_at, d.updated_at,
                s.role as access_role,
                u.id as owner_id, u.name as owner_name, u.email as owner_email, u.avatar_color as owner_color,
                (SELECT COUNT(*) FROM document_shares s2 WHERE s2.document_id = d.id) as share_count
         FROM document_shares s
         JOIN documents d ON d.id = s.document_id
         JOIN users u ON u.id = d.owner_id
         WHERE s.user_id = ?
         ORDER BY d.updated_at DESC`
      )
      .all(userId) as unknown as Array<{
      id: string;
      title: string;
      source_filename: string | null;
      created_at: string;
      updated_at: string;
      access_role: 'viewer' | 'editor';
      owner_id: string;
      owner_name: string;
      owner_email: string;
      owner_color: string;
      share_count: number;
    }>;

    res.json({
      owned: ownedRows.map((r) => ({
        id: r.id,
        title: r.title,
        sourceFilename: r.source_filename,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        role: 'owner' as const,
        shareCount: r.share_count,
        owner: {
          id: r.owner_id,
          name: r.owner_name,
          email: r.owner_email,
          avatarColor: r.owner_color,
        },
      })),
      shared: sharedRows.map((r) => ({
        id: r.id,
        title: r.title,
        sourceFilename: r.source_filename,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        role: r.access_role,
        shareCount: r.share_count,
        owner: {
          id: r.owner_id,
          name: r.owner_name,
          email: r.owner_email,
          avatarColor: r.owner_color,
        },
      })),
    });
  });

  // Create a new document
  app.post('/api/documents', requireUser, (req: AuthedRequest, res) => {
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const title = rawTitle.length > 0 ? rawTitle : 'Untitled Document';

    if (title.length > 160) {
      res.status(400).json({ error: 'Document title must be 160 characters or fewer.' });
      return;
    }

    const rawContent = typeof req.body?.content === 'string' ? req.body.content : '<p></p>';
    const content = sanitizeRichText(rawContent);
    const id = `doc_${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO documents (id, title, content, owner_id, source_filename, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?)`
    ).run(id, title, content, req.currentUser!.id, now, now);

    const created = db
      .prepare(
        'SELECT id, title, content, owner_id, source_filename, created_at, updated_at FROM documents WHERE id = ?'
      )
      .get(id) as unknown as DocumentRecord;

    res.status(201).json({ document: serializeDocument(created, 'owner') });
  });

  // Import a .txt, .md, or .docx file (creates a new doc or appends into an existing doc)
  app.post(
    '/api/documents/import',
    requireUser,
    upload.single('file'),
    async (req: AuthedRequest, res, next) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Select a .txt, .md, or .docx file to upload.' });
          return;
        }

        const parsed = await parseUploadedFile(req.file.buffer, req.file.originalname);
        const targetDocumentId =
          typeof req.body?.targetDocumentId === 'string' && req.body.targetDocumentId.trim()
            ? req.body.targetDocumentId.trim()
            : null;
        const now = new Date().toISOString();

        if (targetDocumentId) {
          const access = resolveAccess(targetDocumentId, req.currentUser!.id);
          if (!access) {
            res.status(404).json({ error: 'Target document not found.' });
            return;
          }
          if (access.role !== 'owner' && access.role !== 'editor') {
            res
              .status(403)
              .json({ error: 'You need editor or owner access to import into this document.' });
            return;
          }

          const combined = sanitizeRichText(`${access.doc.content}<hr />${parsed.html}`);
          db.prepare('UPDATE documents SET content = ?, updated_at = ? WHERE id = ?').run(
            combined,
            now,
            targetDocumentId
          );

          const updated = db
            .prepare(
              'SELECT id, title, content, owner_id, source_filename, created_at, updated_at FROM documents WHERE id = ?'
            )
            .get(targetDocumentId) as unknown as DocumentRecord;

          res.status(200).json({
            mode: 'appended',
            importedFilename: req.file.originalname,
            document: serializeDocument(updated, access.role),
          });
          return;
        }

        const id = `doc_${crypto.randomBytes(6).toString('hex')}`;
        db.prepare(
          `INSERT INTO documents (id, title, content, owner_id, source_filename, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(id, parsed.title, parsed.html, req.currentUser!.id, req.file.originalname, now, now);

        const created = db
          .prepare(
            'SELECT id, title, content, owner_id, source_filename, created_at, updated_at FROM documents WHERE id = ?'
          )
          .get(id) as unknown as DocumentRecord;

        res.status(201).json({
          mode: 'created',
          importedFilename: req.file.originalname,
          document: serializeDocument(created, 'owner'),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Get a single document
  app.get('/api/documents/:id', requireUser, (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const access = resolveAccess(docId, req.currentUser!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if ((access.role as string) === 'none') {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }

    res.json({ document: serializeDocument(access.doc, access.role) });
  });

  // Update document title and/or content
  app.patch('/api/documents/:id', requireUser, (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const access = resolveAccess(docId, req.currentUser!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if ((access.role as string) === 'none') {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }
    if (access.role === 'viewer') {
      res.status(403).json({ error: 'View-only access: ask the owner for editor access to make changes.' });
      return;
    }

    const hasTitle = typeof req.body?.title === 'string';
    const hasContent = typeof req.body?.content === 'string';

    if (!hasTitle && !hasContent) {
      res.status(400).json({ error: 'Provide a title or content to update.' });
      return;
    }

    if (hasTitle && access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can rename this document.' });
      return;
    }

    let nextTitle = access.doc.title;
    if (hasTitle) {
      nextTitle = req.body.title.trim();
      if (!nextTitle) {
        res.status(400).json({ error: 'Document title cannot be empty.' });
        return;
      }
      if (nextTitle.length > 160) {
        res.status(400).json({ error: 'Document title must be 160 characters or fewer.' });
        return;
      }
    }

    const nextContent = hasContent ? sanitizeRichText(req.body.content) : access.doc.content;
    const now = new Date().toISOString();

    db.prepare('UPDATE documents SET title = ?, content = ?, updated_at = ? WHERE id = ?').run(
      nextTitle,
      nextContent,
      now,
      docId
    );

    const updated = db
      .prepare(
        'SELECT id, title, content, owner_id, source_filename, created_at, updated_at FROM documents WHERE id = ?'
      )
      .get(docId) as unknown as DocumentRecord;

    res.json({ document: serializeDocument(updated, access.role) });
  });

  // Delete a document (owner only)
  app.delete('/api/documents/:id', requireUser, (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const access = resolveAccess(docId, req.currentUser!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can delete this document.' });
      return;
    }

    db.prepare('DELETE FROM documents WHERE id = ?').run(docId);
    res.status(204).send();
  });

  // Share a document with another user (owner only)
  app.post('/api/documents/:id/shares', requireUser, (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const access = resolveAccess(docId, req.currentUser!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can manage sharing.' });
      return;
    }

    const role = req.body?.role === 'viewer' ? 'viewer' : req.body?.role === 'editor' ? 'editor' : null;
    if (!role) {
      res.status(400).json({ error: 'Role must be either "viewer" or "editor".' });
      return;
    }

    const targetEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const targetUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';

    const targetUser = (
      targetUserId
        ? db.prepare('SELECT id, name, email, role_label, avatar_color FROM users WHERE id = ?').get(targetUserId)
        : db
            .prepare('SELECT id, name, email, role_label, avatar_color FROM users WHERE lower(email) = ?')
            .get(targetEmail)
    ) as unknown as UserRow | undefined;

    if (!targetUser) {
      res.status(404).json({ error: 'No user found with that email address.' });
      return;
    }

    if (targetUser.id === req.currentUser!.id) {
      res.status(400).json({ error: 'You already own this document.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO document_shares (document_id, user_id, role, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(document_id, user_id) DO UPDATE SET role = excluded.role`
    ).run(docId, targetUser.id, role, now);

    res.status(200).json({
      shares: getSharesForDoc(docId),
    });
  });

  // Revoke a user's access to a document (owner only)
  app.delete('/api/documents/:id/shares/:targetUserId', requireUser, (req: AuthedRequest, res) => {
    const docId = String(req.params.id);
    const targetUserId = String(req.params.targetUserId);
    const access = resolveAccess(docId, req.currentUser!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can revoke access.' });
      return;
    }

    db.prepare('DELETE FROM document_shares WHERE document_id = ? AND user_id = ?').run(
      docId,
      targetUserId
    );
    res.status(200).json({ shares: getSharesForDoc(docId) });
  });

  // Serve built React frontend in production if present
  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(path.join(clientDistDir, 'index.html'))) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  // Centralized error handling
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof UnsupportedFileError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'File is too large. Maximum supported size is 5 MB.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
  });

  return app;
}
