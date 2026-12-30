# Submission Checklist — Quillbox

## Included in This Submission Folder
- `client/` — React + TypeScript + TipTap frontend source code
- `server/` — Express + TypeScript + SQLite backend source code and automated integration tests (`server/tests/api.test.ts`)
- `README.md` — Local setup, run, test, and deployment instructions
- `ARCHITECTURE.md` — Short architecture note, tradeoffs, and 2–4 hour next steps
- `AI_WORKFLOW.md` — Practical AI-native workflow note
- `SUBMISSION.md` — This file
- `WALKTHROUGH_VIDEO_URL.txt` — Unlisted walkthrough video link (3–5 min)
- `render.yaml` — One-click Render deployment configuration

---

## Live Deployment & Submission Links
- **Live Product URL:** https://quillbox-pgmk.onrender.com/
- **Google Drive Submission Folder:** https://drive.google.com/drive/folders/1iiOXx3fCkoSgi1dAoqQACPsf3zZfTN8k?usp=sharing
- **Walkthrough Video URL (3m 34s):** https://drive.google.com/file/d/1GDGWS2jhrVp6HH3MNauqQbKnkbJwPDsF/view?usp=sharing
- **GitHub Repository:** https://github.com/shubhamrana47/quillbox

---

## Seeded Test Accounts (No Password Required)
Use the **Signed in as** dropdown in the top-left sidebar to switch between accounts instantly:
1. **Maya Lin** (`maya@quillbox.dev`) — Owns *Q3 Product Launch Brief* (shared with Alex as Editor, Samira as Viewer) and *API & Security Checklist*.
2. **Alex Rivera** (`alex@quillbox.dev`) — Owns *Editor Typography & Layout Notes* (shared with Maya as Editor) and has **Can edit** access to Maya's *Q3 Product Launch Brief*.
3. **Samira Patel** (`samira@quillbox.dev`) — Has **View only** access to Maya's *Q3 Product Launch Brief* (demonstrates read-only lock banner and backend `403` enforcement).

---

## Status Summary

### What Is Working End-to-End
- Create, rename (owner only), rich-text edit (H1/H2/Body, Bold, Italic, Underline, Bulleted & Numbered lists, Undo/Redo), auto-save + manual save, delete, and reopen documents with SQLite persistence across refreshes.
- File upload for **`.txt`**, **`.md`**, and **`.docx`** (up to 5 MB) — either as a **new editable document** or **appended into the current draft**, with clear validation for unsupported file types and server-side HTML sanitization.
- Role-based sharing (**Owner**, **Editor**, **Viewer**) with a clear visual split between **Owned by you** and **Shared with you**, plus access updates and revocation.
- Stretch feature included: **Export to Markdown (`.md`)** from the editor header.
- Automated backend integration test suite (`npm test`) passing 3/3 suites.

### What Is Intentionally Scoped Out / Incomplete
- Real-time concurrent multi-cursor editing (last-write-wins save model used for v1 simplicity).
- Full password/OAuth authentication (replaced by seeded accounts + `x-user-id` header for fast reviewer evaluation).
- Document version history / commenting threads.

### What I Would Build Next (2–4 Hours)
1. Document version history snapshots with diff & restore.
2. WebSocket/Yjs real-time collaboration and active-editor presence indicators.
3. End-to-end Playwright browser tests covering formatting, reload persistence, upload, and role switching.
