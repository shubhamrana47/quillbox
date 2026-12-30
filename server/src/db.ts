import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role_label: string;
  avatar_color: string;
}

export function initDatabase(dbPath?: string): DatabaseSync {
  const resolvedPath =
    dbPath ?? process.env.DATABASE_PATH ?? path.resolve(process.cwd(), 'data', 'quillbox.db');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role_label TEXT NOT NULL,
      avatar_color TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '<p></p>',
      owner_id TEXT NOT NULL,
      source_filename TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS document_shares (
      document_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
      created_at TEXT NOT NULL,
      PRIMARY KEY (document_id, user_id),
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
    CREATE INDEX IF NOT EXISTS idx_shares_user ON document_shares(user_id);
  `);

  seedInitialData(db);
  return db;
}

function seedInitialData(db: DatabaseSync): void {
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, name, email, role_label, avatar_color)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertUser.run('usr_maya', 'Maya Lin', 'maya@quillbox.dev', 'Product Lead', '#2356D8');
  insertUser.run('usr_alex', 'Alex Rivera', 'alex@quillbox.dev', 'Staff Engineer', '#0F766E');
  insertUser.run('usr_samira', 'Samira Patel', 'samira@quillbox.dev', 'Design Partner', '#7C3AED');

  const countRow = db.prepare('SELECT COUNT(*) as count FROM documents').get() as { count: number };
  if (countRow.count > 0) {
    return;
  }

  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 42).toISOString();
  const yesterday = new Date(Date.now() - 1000 * 60 * 60 * 19).toISOString();

  const insertDoc = db.prepare(`
    INSERT INTO documents (id, title, content, owner_id, source_filename, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertDoc.run(
    'doc_launch_brief',
    'Q3 Product Launch Brief',
    `<h1>Q3 Product Launch Brief</h1>
<p>This document outlines the core scope and milestones for the upcoming release. Keep decisions crisp and link open risks directly below.</p>
<h2>Core Milestones</h2>
<ol>
  <li><strong>Editor reliability:</strong> Ship rich-text editing with clean HTML persistence across browser refreshes.</li>
  <li><strong>File import flow:</strong> Convert uploaded <em>.txt</em>, <em>.md</em>, and <em>.docx</em> files directly into editable documents.</li>
  <li><strong>Team sharing:</strong> Support <u>viewer</u> and <u>editor</u> access with clear ownership boundaries.</li>
</ol>
<h2>Open Questions</h2>
<ul>
  <li>Do we need Markdown export in v1? <em>Yes — added to the document header.</em></li>
  <li>Should real-time cursors wait for v2? <em>Yes — prioritize persistence and clear access control first.</em></li>
</ul>`,
    'usr_maya',
    null,
    yesterday,
    now
  );

  insertDoc.run(
    'doc_api_checklist',
    'API & Security Checklist',
    `<h1>API &amp; Security Checklist</h1>
<p>Pre-release verification notes for the document service.</p>
<ul>
  <li><strong>HTML sanitization:</strong> Strip scripts and unsafe attributes server-side before writing to SQLite.</li>
  <li><strong>Role enforcement:</strong> Viewers receive <code>403 Forbidden</code> on write endpoints; only owners can rename, delete, or share.</li>
  <li><strong>Upload bounds:</strong> Reject unsupported extensions and files over 5 MB with plain-language error messages.</li>
</ul>`,
    'usr_maya',
    null,
    yesterday,
    earlier
  );

  insertDoc.run(
    'doc_design_notes',
    'Editor Typography & Layout Notes',
    `<h1>Editor Typography &amp; Layout Notes</h1>
<p>Shared with Maya for review ahead of Friday's critique.</p>
<h2>Visual Direction</h2>
<ul>
  <li>Use an editorial serif on the writing sheet with a comfortable ~68-character line length.</li>
  <li>Keep chrome quiet: sentence-case navigation, subtle hairline dividers, and a distinct teal cue for shared documents.</li>
  <li>Preserve full keyboard focus states and respect <em>prefers-reduced-motion</em>.</li>
</ul>`,
    'usr_alex',
    null,
    yesterday,
    earlier
  );

  const insertShare = db.prepare(`
    INSERT OR IGNORE INTO document_shares (document_id, user_id, role, created_at)
    VALUES (?, ?, ?, ?)
  `);

  // Maya shares Q3 Product Launch Brief with Alex (editor) and Samira (viewer)
  insertShare.run('doc_launch_brief', 'usr_alex', 'editor', earlier);
  insertShare.run('doc_launch_brief', 'usr_samira', 'viewer', earlier);

  // Alex shares Editor Typography & Layout Notes with Maya (editor)
  insertShare.run('doc_design_notes', 'usr_maya', 'editor', earlier);
}
