# Fluixide — Product Specification (Phase 1 MVP)

## 1. Overview
Fluixide is a mobile-first, AI-native cloud IDE delivered as a Progressive Web App (PWA). It enables developers to write, edit, preview, and ship code smoothly on smartphones, tablets, and desktops without the cramped UX of traditional desktop-first web IDEs.

## 2. Core Design Principles
- **Touch-First Ergonomics:** Every interactive element must have a minimum touch target of `44x44px`. No hover-dependent menus or tiny desktop scrollbars.
- **Minimalist Aesthetic:** Clean, distraction-free dark and light themes with high-contrast typography and zero neon clutter.
- **AI-Native Editing:** Minimize manual typing on mobile glass keyboards by prioritizing natural-language prompts, voice input, and one-tap visual diff application.
- **Zero-Friction Sync:** Instant real-time state persistence across mobile and desktop devices via Supabase.

---

## 3. Functional Requirements

### FR-1: Authentication & Workspace Management
- **FR-1.1:** Users authenticate via GitHub OAuth (enabling direct repo access) or Email/Password using Supabase Auth.
- **FR-1.2:** Users can create a blank project (HTML/CSS/JS, Python, or Node template) or import an existing public/private GitHub repository.
- **FR-1.3:** Project files sync automatically in real time across devices using Supabase PostgreSQL and Realtime subscriptions, protected by Row Level Security (RLS).
- **FR-1.4:** Users can create, rename, duplicate, and delete files and folders via a swipeable mobile drawer / collapsible desktop sidebar.
- **FR-1.5:** Users can commit and push changes directly back to a GitHub branch with a single tap (including AI-generated commit messages).

### FR-2: Mobile-First Code Editor
- **FR-2.1:** Powered by **CodeMirror 6** with syntax highlighting, bracket matching, auto-indentation, line numbers, and soft wrapping.
- **FR-2.2:** **Sticky Accessory Bar:** A horizontal, scrollable toolbar pinned directly above the mobile virtual keyboard using the `window.visualViewport` API.
  - Default keys: `Tab`, `{`, `}`, `(`, `)`, `[`, `]`, `;`, `=`, `=>`, `"`, `'`, `/`, `<`, `>`, and directional cursor arrows (`←`, `→`, `↑`, `↓`).
  - Quick actions: Undo, Redo, Comment Toggle, and Format Code.
- **FR-2.3:** Pinch-to-zoom or slider font size adjustment (saved to user preferences).
- **FR-2.4:** Multi-file tab switcher designed as a compact top pill bar.

### FR-3: Integrated Sidebar (5 Core Sections)
- **FR-3.1 (File Explorer):** Quick action buttons (*New File*, *New Folder*, *Upload/Import*), filename filter bar, and touch-friendly file rows with a three-dot (`⋮`) action menu.
- **FR-3.2 (Search & Replace):** Project-wide text search with *Case Sensitive* and *Regex* toggles, tap-to-jump line results, and batch *Replace All*.
- **FR-3.3 (Source Control):** Changed files list with diff preview, commit message input with AI sparkle generator, branch switcher, and one-tap *Commit & Push* / *Pull*.
- **FR-3.4 (AI Context & Threads):** File pinning toggles so the AI always includes key files (e.g., `spec.md`, `package.json`), chat thread switcher, and quick-action prompt chips.
- **FR-3.5 (Workspace & Settings):** Project switcher, editor preferences (font size, word wrap, tab size, dark/light theme), AI model selector, and one-tap `.zip` export.

### FR-4: Integrated AI Assistant & Diff Engine
- **FR-4.1:** Accessible via a swipeable bottom sheet on mobile and a collapsible right panel on desktop.
- **FR-4.2:** Context-aware: automatically attaches the active file content, selected code snippet, pinned context files, and project file tree to the AI prompt.
- **FR-4.3:** **Structured Diff Output:** When the user requests code changes, the AI returns structured edits (`SEARCH/REPLACE` blocks) rather than raw code dumps.
- **FR-4.4:** **One-Tap Diff Review:** Display proposed changes in an inline red/green diff view with **Accept**, **Reject**, and **Accept All** buttons.
- **FR-4.5:** **Voice-to-Prompt:** Built-in microphone button using the Web Speech API so users can dictate feature requests on mobile.
- **FR-4.6:** Server-side API route (`/api/ai/chat`) streaming responses from OpenRouter or Gemini API without exposing keys to the browser.

### FR-5: Client-Side Live Preview & Console
- **FR-5.1:** Dedicated **Preview** tab that renders HTML/CSS/JS projects inside a sandboxed `<iframe>` (`sandbox="allow-scripts allow-modals"`).
- **FR-5.2:** Auto-refresh preview with a 500ms debounce on file edit.
- **FR-5.3:** Captures `console.log`, `console.warn`, `console.error`, and uncaught runtime errors from the iframe and displays them in a collapsible **Console** drawer.
- **FR-5.4:** **"Fix with AI"** button next to any console error that feeds the error message and relevant file into the AI assistant.

### FR-6: PWA & Responsive Shell
- **FR-6.1:** Installable PWA (`manifest.json`, service worker, placeholder SVG/PNG icons) with standalone full-screen display mode.
- **FR-6.2:** **Mobile Navigation (`< 1024px`):** Fixed bottom navigation bar with 4 primary views (`Files`, `Code`, `AI`, `Run`).
- **FR-6.3:** **Desktop Navigation (`>= 1024px`):** Classic 3-pane layout (Collapsible Sidebar | Editor | AI or Preview).

---

## 4. Non-Functional Requirements & Environment Config
- **Environment Variables:** Uses `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and server-only `OPENROUTER_API_KEY` (or `GEMINI_API_KEY`).
- **Viewport Stability:** Handles iOS Safari and Android Chrome dynamic toolbars and virtual keyboard resizing (`100dvh` + `visualViewport`).
- **Security:** Sandboxed preview `<iframe>` with no access to parent cookies/tokens; strict Supabase RLS policies on all database tables.

---

## 5. Out of Scope (Deferred to Phase 2)
- Server-side Linux Docker containers and remote `xterm.js` terminal execution.
- Real-time multiplayer collaborative editing (CRDTs).