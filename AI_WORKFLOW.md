# AI-Native Workflow Note

## AI Tools Used
- **Antigravity (Gemini)** for architecture planning, UI design critique, scaffolding full-stack TypeScript modules, writing integration tests, and drafting documentation.

---

## Where AI Materially Sped Up Work
1. **End-to-End Scaffolding:** Quickly generated the Express + SQLite schema (`server/src/db.ts`), TipTap editor wiring (`client/src/App.tsx`), and file-import parsers (`.txt`, `.md` via `marked`, `.docx` via `mammoth`) in one cohesive pass.
2. **Edge-Case & Authorization Coverage:** Accelerated writing the `node:test` + `supertest` integration suite covering XSS sanitization, file-type validation, and `owner`/`editor`/`viewer` permission boundaries.
3. **UI Design Critique:** Used a two-pass visual design workflow (token system + ASCII layout plan, followed by a critique against generic SaaS clichés) to land on a calm editorial paper-sheet interface instead of a generic card dashboard.

---

## What AI-Generated Output I Changed or Rejected
1. **Rejected Native C++ SQLite Addons (`better-sqlite3`):** Instead of adding `better-sqlite3` (which frequently fails `node-gyp` compilation on Windows and slows down deployment), I switched to Node's built-in `node:sqlite` (`DatabaseSync`) for zero-dependency, zero-compile persistence.
2. **Tightened Role Boundaries on `PATCH /api/documents/:id`:** The initial draft allowed any `editor` to modify both `title` and `content`. I refined the API so only the `owner` can rename or delete a document while `editor` collaborators can edit content and append imported files, matching expected document-sharing mental models.
3. **Avoided Generic UI Chrome:** Stripped out decorative dashboard cards, all-caps eyebrow labels, and unnecessary animations in favor of sentence-case navigation, hairline dividers, and readable serif prose (`Newsreader`, ~68ch measure) on a crisp white sheet.

---

## How I Verified Correctness, UX Quality, and Reliability
1. **Automated Integration Tests (`npm test`):** Verified rich-text persistence, `<script>` tag stripping, `.md` and `.txt` file import + append, `.pdf` rejection (`400`), and full `owner` / `editor` / `viewer` / revoked-access enforcement (`403`) against an isolated in-memory SQLite database.
2. **Strict TypeScript & Production Bundle Verification (`npm run build`):** Verified both the Vite production bundle and strict server TypeScript compilation (`tsc -p tsconfig.server.json`) pass with zero errors.
3. **Live Browser Walkthrough:** Tested the running production build in Chrome across desktop and narrow viewports—creating documents, formatting text, refreshing to confirm persistence, importing files, exporting Markdown, and switching accounts between Maya (owner), Alex (editor), and Samira (viewer).
