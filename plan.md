# Fluixide — Phase 1 Implementation Plan

## Milestone 1: Project Initialization & PWA Shell
- [ ] **Task 1.1:** Initialize a Next.js (App Router) + TypeScript + Tailwind CSS project with `lucide-react`, `zustand`, `vaul`, and `jszip`.
- [ ] **Task 1.2:** Configure PWA support (`public/manifest.json`, clean geometric placeholder icon, service worker, and `100dvh` viewport meta tags).
- [ ] **Task 1.3:** Build the responsive app shell:
  - Mobile (`< 1024px`): Top header (Project name, active file pill, quick Run/AI buttons) + main stage + 4-tab bottom navigation bar (`Files`, `Code`, `AI`, `Run`).
  - Desktop (`>= 1024px`): Resizable 3-pane workspace (Left Sidebar | Center Editor | Right AI/Preview Panel).

## Milestone 2: Supabase Schema, Auth & Realtime Sync
- [ ] **Task 2.1:** Create `supabase/schema.sql` defining `projects`, `files`, and `ai_messages` tables with Row Level Security (RLS) policies restricted to `auth.uid()`.
- [ ] **Task 2.2:** Configure Supabase browser client using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- [ ] **Task 2.3:** Build Auth screens (Email/Password + GitHub OAuth login) and a Project Dashboard to create templates (`HTML/CSS/JS`, `Python`, `Node`) or open existing projects.
- [ ] **Task 2.4:** Implement Zustand workspace store with IndexedDB local caching, debounced auto-save to Supabase `files`, and Supabase Realtime listeners for cross-device sync.

## Milestone 3: Mobile-First CodeMirror 6 Editor & Accessory Bar
- [ ] **Task 3.1:** Integrate CodeMirror 6 (`@codemirror/view`, `@codemirror/state`, language packs for JS/TS, HTML, CSS, Python, JSON, Markdown) with custom minimalist Dark and Light themes.
- [ ] **Task 3.2:** Build the sticky **Mobile Accessory Bar** using `window.visualViewport` resize listeners so it stays pinned directly above the phone keyboard.
- [ ] **Task 3.3:** Wire accessory bar buttons (`Tab`, `{}`, `()`, `[]`, `;`, `=`, `=>`, quotes, cursor arrows, Undo/Redo, Comment toggle) to CodeMirror editor transactions.
- [ ] **Task 3.4:** Build the compact horizontal file tab bar with unsaved indicator dots and close buttons.

## Milestone 4: 5-Tab Integrated Sidebar & GitHub Sync
- [ ] **Task 4.1:** Build the swipeable left drawer (mobile) and collapsible sidebar (desktop) with 5 icon tabs:
  1. **Explorer:** File tree, filename filter, New File/Folder modals, and `⋮` touch menu (Rename, Duplicate, Delete).
  2. **Search:** Workspace-wide text/regex search with line-number jump and batch Replace All.
  3. **Source Control:** GitHub API integration (`/api/github/import`, `/api/github/commit`), changed file diff viewer, branch selector, and AI commit message generator.
  4. **AI Context:** Pinned file toggles, chat thread selector, and quick prompt chips.
  5. **Settings:** Project switcher, font size/tab/wrap controls, theme toggle, AI model selector, and `.zip` workspace download.

## Milestone 5: AI Assistant, Voice Input & One-Tap Diff Engine
- [ ] **Task 5.1:** Create `POST /api/ai/chat` server route using `OPENROUTER_API_KEY` (or `GEMINI_API_KEY`) that streams responses via Server-Sent Events (SSE) and enforces `<<<<<<< SEARCH ... ======= ... >>>>>>> REPLACE` formatting for code edits.
- [ ] **Task 5.2:** Build the AI Chat UI (bottom sheet on mobile, right panel on desktop) with markdown rendering and Web Speech API voice-to-text microphone input.
- [ ] **Task 5.3:** Build the diff parser and inline red/green diff card component with **Accept**, **Reject**, and **Accept All** buttons that apply changes cleanly to CodeMirror as undoable transactions.

## Milestone 6: Sandboxed Live Preview & Console Capture
- [ ] **Task 6.1:** Build a client-side bundler that combines the active project's HTML, CSS, and JS files into a single `srcdoc` string.
- [ ] **Task 6.2:** Inject a lightweight `postMessage` console interceptor script into `srcdoc` to capture `console.log`, `console.warn`, `console.error`, and runtime exceptions.
- [ ] **Task 6.3:** Build the **Run / Preview** view with mobile/desktop viewport toggles, refresh button, collapsible Console log drawer, and a **"Fix with AI"** button on error rows.