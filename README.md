# Quillbox — Collaborative Document Workspace

**Live Demo:** https://quillbox-pgmk.onrender.com/  
**Repository:** https://github.com/shubhamrana47/quillbox

Quillbox is a focused, full-stack rich-text document workspace built with **React, TypeScript, TipTap, Express, and SQLite (`node:sqlite`)**. It prioritizes a calm, coherent editing experience, practical file import (`.txt`, `.md`, `.docx`), role-based sharing (`owner`, `editor`, `viewer`), and durable persistence.

---

## Core Capabilities

1. **Document Creation & Rich-Text Editing**
   - Create, rename, edit, save (auto-save + manual Save), delete, and reopen documents.
   - Formatting toolbar powered by TipTap (ProseMirror): **H1, H2, Body, Bold, Italic, Underline, Bulleted list, Numbered list, Undo, Redo**.
   - Bonus: **Export to Markdown (`.md`)** directly from the document header.
2. **File Upload & Import**
   - Supported file types: **`.txt`**, **`.md`**, and **`.docx`** (maximum **5 MB**).
   - Two product workflows: **Create a new editable document** or **Append into the current draft**.
   - Unsupported file types and oversized files are rejected with clear validation errors.
   - All imported and edited HTML is sanitized server-side (`sanitize-html`) before storage.
3. **Sharing & Access Control**
   - Three seeded accounts let reviewers test ownership and sharing in one click via the sidebar **Account Switcher**:
     - **Maya Lin** (`maya@quillbox.dev`) — Product Lead *(default)*
     - **Alex Rivera** (`alex@quillbox.dev`) — Staff Engineer
     - **Samira Patel** (`samira@quillbox.dev`) — Design Partner
   - Clear visual separation in the sidebar between **Owned by you** and **Shared with you** (with owner name and `Can edit` / `View only` pill).
   - Role permissions enforced on both backend and UI:
     - **Owner:** edit, rename, delete, grant/update/revoke shares.
     - **Editor:** edit document content and append imported files; cannot rename, delete, or change shares.
     - **Viewer:** read-only mode with clear banner; write endpoints return `403 Forbidden`.
4. **Persistence**
   - Relational SQLite database (`data/quillbox.db`) using Node's built-in `node:sqlite` (`DatabaseSync`) with foreign keys and WAL mode.
   - Automatically initializes schema and seeds starter documents (including pre-shared examples) on first run.

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js 22.5+** (tested on Node v24.19.0 — uses built-in `node:sqlite`, so no native C++ compiler or paid external DB is required).

### 1. Install dependencies
```bash
npm install
```

### 2. Run in development mode (frontend + backend)
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:3001`

### 3. Run automated integration tests
```bash
npm test
```
Runs the Node test runner (`node:test` + `supertest`) against an isolated in-memory SQLite database covering document CRUD & sanitization, `.md`/`.txt` import & invalid-type rejection, and owner/editor/viewer permission enforcement.

### 4. Production build & run (single server)
```bash
npm run build
npm start
```
Serves both `/api/*` and the compiled React SPA from `http://localhost:3001` (or `process.env.PORT`).

---

## Deploying a Live URL (Free Tier — Render)

This repository includes a `render.yaml` blueprint for single-service deployment:
1. Push this folder to a GitHub repository.
2. On [Render](https://render.com), choose **New → Blueprint** (or **New → Web Service**), connect the repo, and use:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Node Version:** `22` or `24`
3. Render provides a public `https://*.onrender.com` URL that serves both the UI and API with zero CORS configuration.

---

## API Overview

All `/api/documents*` routes authenticate via the `x-user-id` header (backed by the `users` table).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/users` | List seeded accounts |
| `GET` | `/api/documents` | List `owned` and `shared` documents for current user |
| `POST` | `/api/documents` | Create a new document |
| `GET` | `/api/documents/:id` | Fetch full document & shares (requires access) |
| `PATCH` | `/api/documents/:id` | Update `content` (owner/editor) or `title` (owner only) |
| `DELETE` | `/api/documents/:id` | Delete document (owner only) |
| `POST` | `/api/documents/:id/shares` | Grant or update `viewer`/`editor` access (owner only) |
| `DELETE` | `/api/documents/:id/shares/:userId` | Revoke collaborator access (owner only) |
| `POST` | `/api/documents/import` | Multipart upload (`.txt`, `.md`, `.docx`) to create or append |
