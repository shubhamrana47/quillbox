# Architecture Note — Quillbox

## High-Level Design

Quillbox is structured as a single-repository full-stack TypeScript application:
- **Frontend (`client/src`)**: React 19 + Vite + TipTap (`@tiptap/react` + ProseMirror). State is kept lightweight in `App.tsx` with clean API calls in `client/src/api/client.ts` and focused modal/toolbar components.
- **Backend (`server/src`)**: Express REST API backed by SQLite via Node's built-in `node:sqlite` (`DatabaseSync`). In production, Express serves both `/api/*` and the compiled Vite bundle (`dist/client`) from a single process.
- **Data Model**: Three normalized tables with foreign-key cascades:
  - `users` (seeded team accounts)
  - `documents` (`id`, `title`, `content`, `owner_id`, `source_filename`, timestamps)
  - `document_shares` (composite key `(document_id, user_id)`, `role IN ('viewer', 'editor')`)

---

## What I Prioritized and Why

1. **Coherent, Reliable Editing Over Feature Sprawl**
   - I chose **TipTap (ProseMirror)** over raw `contentEditable` so headings, lists, bold/italic/underline, and undo/redo behave predictably across browsers and serialize cleanly to semantic HTML.
   - Auto-save (700ms debounce) is paired with an explicit **Save** button and clear save-state indicator (`Saved` / `Unsaved changes` / `Saving...` / `Save failed`) so reviewers never wonder whether edits persisted.

2. **Server-Enforced Authorization & Sanitization**
   - Even with lightweight seeded accounts, sharing logic is enforced at the API boundary (`resolveAccess` in `server/src/app.ts`), not just hidden in the UI. A `viewer` attempting a `PATCH` receives `403 Forbidden`; an `editor` attempting to rename, delete, or share receives `403 Forbidden`.
   - All saved and imported HTML passes through `sanitize-html` with an explicit allowlist of formatting tags so uploaded `.md` or `.docx` files cannot inject scripts.

3. **Zero-Friction Setup & Deployment**
   - Using Node's built-in `node:sqlite` avoids native C++ compilation issues (`node-gyp`) across Windows/macOS/Linux and eliminates external paid database dependencies.
   - Providing a 1-click **Account Switcher** in the sidebar lets a reviewer verify owner → share → editor/viewer behavior in seconds without managing passwords or multiple browser profiles.

---

## Deliberate Scope Cuts

- **No real-time multi-cursor CRDT sync (Yjs / WebSockets):** Adding live presence and conflict resolution would eat most of the time budget without improving core persistence, upload, or access-control clarity.
- **No full OAuth / password auth:** Seeded accounts with `x-user-id` headers keep the sharing model transparent and fast to evaluate while preserving real server-side authorization checks.
- **No arbitrary binary attachment storage (S3/R2):** Converting `.txt`, `.md`, and `.docx` directly into editable document content (or appending into an active draft) delivers higher product value with zero external storage dependencies.

---

## What I Would Build Next (With Another 2–4 Hours)

1. **Document Version History:** Snapshot `content` on explicit saves or periodic intervals in a `document_versions` table with a side-by-side diff and one-click restore.
2. **Real-Time Collaboration & Presence:** Add a Yjs + WebSocket provider backed by the existing Express server so two editors on the same document see live updates instead of last-write-wins saves.
3. **Playwright E2E Browser Test:** Add an automated UI test verifying rich-text formatting, page reload persistence, file upload via file input, and switching users to verify read-only mode.
