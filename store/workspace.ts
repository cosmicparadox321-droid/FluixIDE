"use client";

import { create } from "zustand";
import type {
  ChatMessage,
  ChatThread,
  EditorSettings,
  FileRecord,
  MobileView,
  ParsedEdit,
  Project,
  RightPanel,
  SidebarTab,
  Theme,
} from "@/lib/types";
import {
  deleteFileRecord,
  listFiles,
  listMessages,
  saveFileBulk,
  saveFileRecord,
  saveMessage,
  saveMessagesBulk,
  saveProject,
  subscribeToFiles,
  updateProjectFields,
} from "@/lib/repository";
import { readSetting, writeSetting } from "@/lib/local-store";
import { applySearchReplace } from "@/lib/diff";
import { getEditorSelection } from "@/lib/editor-bridge";
import { resolveGitHubToken } from "@/lib/github-token";
import { toast } from "@/lib/toast";
import { clamp, extname, normalizePath, nowIso, uid } from "@/lib/utils";

const DEFAULT_SETTINGS: EditorSettings = {
  theme: "dark",
  fontSize: 14,
  wordWrap: true,
  tabSize: 2,
  aiModel: "auto",
};

interface SaveStatus {
  state: "idle" | "saving" | "saved" | "error";
  at: string | null;
}

interface WorkspaceState {
  loaded: boolean;
  loading: boolean;
  error: string | null;
  project: Project | null;
  files: FileRecord[];
  activePath: string | null;
  openTabs: string[];
  dirty: Record<string, boolean>;
  settings: EditorSettings;
  sidebarTab: SidebarTab;
  sidebarOpen: boolean;
  sidebarWidth: number;
  rightPanel: RightPanel;
  rightWidth: number;
  mobileView: MobileView;
  messages: ChatMessage[];
  threads: ChatThread[];
  activeThreadId: string;
  streaming: boolean;
  streamDraft: string;
  streamError: string | null;
  aiProvider: string | null;
  pinnedPaths: string[];
  commitMessage: string;
  saveStatus: SaveStatus;

  loadProject: (projectId: string) => Promise<void>;
  hydrateSettings: () => void;
  setTheme: (theme: Theme) => void;
  updateSettings: (patch: Partial<EditorSettings>) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarWidth: (width: number) => void;
  setRightPanel: (panel: RightPanel) => void;
  setRightWidth: (width: number) => void;
  setMobileView: (view: MobileView) => void;

  openFile: (path: string) => void;
  closeTab: (path: string) => void;
  updateFile: (path: string, content: string) => void;
  persistFile: (path: string) => Promise<void>;
  createFile: (path: string, content?: string) => Promise<boolean>;
  createFolder: (path: string) => Promise<boolean>;
  renamePath: (oldPath: string, newPath: string) => Promise<boolean>;
  duplicatePath: (path: string) => Promise<void>;
  deletePath: (path: string) => Promise<void>;
  importFiles: (incoming: Array<{ path: string; content: string }>) => Promise<number>;
  replaceFilesFromGitHub: (incoming: Array<{ path: string; content: string }>, branch: string) => Promise<void>;
  applyEdit: (path: string, search: string, replace: string) => Promise<boolean>;
  applyEdits: (edits: ParsedEdit[]) => Promise<{ applied: number; failed: number }>;
  togglePin: (path: string) => void;
  startRealtime: () => void;
  stopRealtime: () => void;
  applyRemoteFile: (file: FileRecord | null, eventType: string) => void;

  setCommitMessage: (message: string) => void;
  markCommitted: (snapshot: Record<string, string>, repo?: string, branch?: string) => Promise<void>;
  setGithubTarget: (repo: string, branch: string) => Promise<void>;
  exportZip: () => Promise<void>;

  createThread: () => void;
  selectThread: (threadId: string) => void;
  sendMessage: (content: string, displayContent?: string) => Promise<void>;
  stopStreaming: () => void;
  clearStreamError: () => void;
}

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
let streamAbort: AbortController | null = null;
let realtimeCleanup: (() => void) | null = null;

function jsonRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function jsonWrite(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // best effort
  }
}

function tabsKey(projectId: string): string {
  return `fluixide:tabs:${projectId}`;
}
function pinsKey(projectId: string): string {
  return `fluixide:pins:${projectId}`;
}
function threadsKey(projectId: string): string {
  return `fluixide:threads:${projectId}`;
}

function initialThread(): ChatThread {
  return { id: uid("thread"), title: "New thread", createdAt: nowIso() };
}

function deriveThreads(messages: ChatMessage[], stored: ChatThread[]): ChatThread[] {
  const byId = new Map<string, ChatThread>();
  for (const thread of stored) byId.set(thread.id, thread);
  for (const message of messages) {
    const existing = byId.get(message.threadId);
    if (!existing) {
      byId.set(message.threadId, {
        id: message.threadId,
        title: message.role === "user" ? message.content.slice(0, 60) : "Conversation",
        createdAt: message.createdAt,
      });
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function treeContext(files: FileRecord[]): string[] {
  const paths = new Set<string>();
  for (const file of files) {
    const segments = file.path.split("/");
    for (let i = 1; i <= segments.length; i += 1) {
      const path = segments.slice(0, i).join("/");
      const isLeaf = i === segments.length;
      if (isLeaf && file.isFolder) paths.add(`${path}/`);
      else if (!isLeaf) paths.add(`${path}/`);
      else paths.add(path);
    }
  }
  return Array.from(paths).sort();
}

function cloneFiles(files: FileRecord[]): FileRecord[] {
  return files.map((file) => ({ ...file }));
}

function uniquePath(files: FileRecord[], desired: string): string {
  if (!files.some((file) => file.path === desired)) return desired;
  const slash = desired.lastIndexOf("/");
  const dir = slash >= 0 ? desired.slice(0, slash + 1) : "";
  const name = slash >= 0 ? desired.slice(slash + 1) : desired;
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let i = 2;
  while (files.some((file) => file.path === `${dir}${base}-${i}${ext}`)) i += 1;
  return `${dir}${base}-${i}${ext}`;
}

function markDirtyAndSave(
  get: () => WorkspaceState,
  path: string,
  delay = 650,
): void {
  const existing = saveTimers.get(path);
  if (existing) clearTimeout(existing);
  saveTimers.set(
    path,
    setTimeout(() => {
      saveTimers.delete(path);
      void get().persistFile(path);
    }, delay),
  );
}

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  loaded: false,
  loading: false,
  error: null,
  project: null,
  files: [],
  activePath: null,
  openTabs: [],
  dirty: {},
  settings: DEFAULT_SETTINGS,
  sidebarTab: "explorer",
  sidebarOpen: true,
  sidebarWidth: 288,
  rightPanel: "ai",
  rightWidth: 380,
  mobileView: "code",
  messages: [],
  threads: [],
  activeThreadId: "",
  streaming: false,
  streamDraft: "",
  streamError: null,
  aiProvider: null,
  pinnedPaths: [],
  commitMessage: "",
  saveStatus: { state: "idle", at: null },

  hydrateSettings: () => {
    const stored = readSetting<Partial<EditorSettings>>("editor", {});
    const settings: EditorSettings = {
      ...DEFAULT_SETTINGS,
      ...stored,
      fontSize: clamp(Number(stored.fontSize ?? DEFAULT_SETTINGS.fontSize), 10, 28),
      tabSize: [2, 4, 8].includes(Number(stored.tabSize)) ? Number(stored.tabSize) : 2,
      theme: stored.theme === "light" ? "light" : "dark",
      aiModel: typeof stored.aiModel === "string" ? stored.aiModel : "auto",
    };
    set({ settings });
    applyThemeClass(settings.theme);
  },

  setTheme: (theme) => {
    get().updateSettings({ theme });
  },

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    writeSetting("editor", settings);
    applyThemeClass(settings.theme);
  },

  setSidebarTab: (sidebarTab) => set({ sidebarTab, sidebarOpen: true }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarWidth: (width) => {
    const sidebarWidth = clamp(Math.round(width), 220, 420);
    set({ sidebarWidth });
    writeSetting("sidebarWidth", sidebarWidth);
  },
  setRightPanel: (rightPanel) => set({ rightPanel }),
  setRightWidth: (width) => {
    const rightWidth = clamp(Math.round(width), 300, 560);
    set({ rightWidth });
    writeSetting("rightWidth", rightWidth);
  },
  setMobileView: (mobileView) => set({ mobileView }),

  loadProject: async (projectId) => {
    streamAbort?.abort();
    set({
      loading: true,
      loaded: false,
      error: null,
      project: null,
      files: [],
      activePath: null,
      openTabs: [],
      dirty: {},
      messages: [],
      streaming: false,
      streamDraft: "",
      streamError: null,
      commitMessage: "",
    });
    try {
      const { getProject } = await import("@/lib/repository");
      const project = await getProject(projectId);
      if (!project) {
        set({ loading: false, error: "Project not found. It may have been deleted." });
        return;
      }
      const [files, messages] = await Promise.all([listFiles(projectId), listMessages(projectId)]);
      const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
      const contentFiles = sorted.filter((file) => !file.isFolder);
      const storedTabs = jsonRead<string[]>(tabsKey(projectId), []).filter((path) =>
        contentFiles.some((file) => file.path === path),
      );
      const storedActive = jsonRead<string | null>(`${tabsKey(projectId)}:active`, null);
      const restoreActive =
        (storedActive && contentFiles.some((file) => file.path === storedActive)
          ? storedActive
          : undefined) ??
        contentFiles.find((file) => file.path === "index.html")?.path ??
        contentFiles.find((file) => /\.(tsx?|jsx?|html|py|md)$/i.test(file.path))?.path ??
        contentFiles[0]?.path ??
        null;
      const openTabs =
        storedTabs.length > 0
          ? storedTabs
          : restoreActive
            ? [restoreActive]
            : [];
      const storedPins = jsonRead<string[]>(pinsKey(projectId), []).filter((path) =>
        contentFiles.some((file) => file.path === path),
      );
      const storedThreads = jsonRead<ChatThread[]>(threadsKey(projectId), []);
      let threads = deriveThreads(messages, storedThreads);
      if (threads.length === 0) {
        threads = [initialThread()];
        jsonWrite(threadsKey(projectId), threads);
      }
      const latest = threads[threads.length - 1];
      const sidebarWidth = readSetting<number>("sidebarWidth", 288);
      const rightWidth = readSetting<number>("rightWidth", 380);
      set({
        project,
        files: sorted,
        activePath: restoreActive,
        openTabs,
        pinnedPaths: storedPins,
        messages,
        threads,
        activeThreadId: latest.id,
        loading: false,
        loaded: true,
        sidebarWidth: clamp(Number(sidebarWidth) || 288, 220, 420),
        rightWidth: clamp(Number(rightWidth) || 380, 300, 560),
        settings: get().settings,
        saveStatus: { state: "idle", at: null },
      });
      get().startRealtime();
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load project",
      });
    }
  },

  openFile: (path) => {
    const file = get().files.find((f) => f.path === path);
    if (!file || file.isFolder) return;
    set((state) => ({
      activePath: path,
      openTabs: state.openTabs.includes(path) ? state.openTabs : [...state.openTabs, path].slice(-12),
      mobileView: "code",
    }));
    const project = get().project;
    if (project) {
      jsonWrite(tabsKey(project.id), get().openTabs);
      jsonWrite(`${tabsKey(project.id)}:active`, path);
    }
  },

  closeTab: (path) => {
    const state = get();
    const idx = state.openTabs.indexOf(path);
    const nextTabs = state.openTabs.filter((tab) => tab !== path);
    let nextActive = state.activePath;
    if (state.activePath === path) {
      nextActive = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0] ?? null;
    }
    set({ openTabs: nextTabs, activePath: nextActive });
    if (state.project) {
      jsonWrite(tabsKey(state.project.id), nextTabs);
      jsonWrite(`${tabsKey(state.project.id)}:active`, nextActive);
    }
  },

  updateFile: (path, content) => {
    const state = get();
    const file = state.files.find((f) => f.path === path && !f.isFolder);
    if (!file) return;
    if (file.content === content) return;
    set({
      files: state.files.map((f) =>
        f.path === path && !f.isFolder ? { ...f, content, updatedAt: nowIso() } : f,
      ),
      dirty: { ...state.dirty, [path]: true },
    });
    markDirtyAndSave(get, path);
  },

  persistFile: async (path) => {
    const state = get();
    const file = state.files.find((f) => f.path === path && !f.isFolder);
    if (!file) return;
    set({ saveStatus: { state: "saving", at: nowIso() } });
    try {
      await saveFileRecord(file);
      set((current) => ({
        dirty: { ...current.dirty, [path]: false },
        saveStatus: { state: "saved", at: nowIso() },
      }));
    } catch (error) {
      set({ saveStatus: { state: "error", at: nowIso() } });
      toast.error(`Could not save ${path}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  },

  createFile: async (path, content = "") => {
    const state = get();
    const clean = normalizePath(path);
    if (!clean) {
      toast.error("Enter a file name");
      return false;
    }
    if (state.files.some((file) => file.path === clean)) {
      toast.error(`"${clean}" already exists`);
      return false;
    }
    const file: FileRecord = {
      id: uid("file"),
      projectId: state.project?.id ?? "",
      path: clean,
      content,
      isFolder: false,
      updatedAt: nowIso(),
    };
    if (!state.project) return false;
    set({ files: [...state.files, file].sort((a, b) => a.path.localeCompare(b.path)) });
    get().openFile(clean);
    try {
      await saveFileRecord(file);
      toast.success(`Created ${clean}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create file");
    }
    return true;
  },

  createFolder: async (path) => {
    const state = get();
    const clean = normalizePath(path);
    if (!clean || !state.project) {
      toast.error("Enter a folder name");
      return false;
    }
    if (state.files.some((file) => file.path === clean)) {
      toast.error(`"${clean}" already exists`);
      return false;
    }
    const folder: FileRecord = {
      id: uid("folder"),
      projectId: state.project.id,
      path: clean,
      content: "",
      isFolder: true,
      updatedAt: nowIso(),
    };
    set({ files: [...state.files, folder].sort((a, b) => a.path.localeCompare(b.path)) });
    try {
      await saveFileRecord(folder);
      toast.success(`Created folder ${clean}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create folder");
    }
    return true;
  },

  renamePath: async (oldPath, newPath) => {
    const state = get();
    const clean = normalizePath(newPath);
    if (!clean) {
      toast.error("Enter a new path");
      return false;
    }
    if (clean === oldPath) return false;
    if (state.files.some((file) => file.path === clean)) {
      toast.error(`"${clean}" already exists`);
      return false;
    }
    const affected = state.files.filter(
      (file) => file.path === oldPath || file.path.startsWith(`${oldPath}/`),
    );
    if (affected.length === 0) return false;
    const updated = state.files.map((file) => {
      if (file.path === oldPath) {
        return { ...file, path: clean, updatedAt: nowIso() };
      }
      if (file.path.startsWith(`${oldPath}/`)) {
        return {
          ...file,
          path: `${clean}/${file.path.slice(oldPath.length + 1)}`,
          updatedAt: nowIso(),
        };
      }
      return file;
    });
    const nextTabs = state.openTabs.map((tab) =>
      tab === oldPath
        ? clean
        : tab.startsWith(`${oldPath}/`)
          ? `${clean}/${tab.slice(oldPath.length + 1)}`
          : tab,
    );
    const nextActive =
      state.activePath === oldPath
        ? clean
        : state.activePath?.startsWith(`${oldPath}/`)
          ? `${clean}/${state.activePath.slice(oldPath.length + 1)}`
          : state.activePath;
    const nextPins = state.pinnedPaths.map((path) =>
      path === oldPath
        ? clean
        : path.startsWith(`${oldPath}/`)
          ? `${clean}/${path.slice(oldPath.length + 1)}`
          : path,
    );
    set({
      files: updated.sort((a, b) => a.path.localeCompare(b.path)),
      openTabs: nextTabs,
      activePath: nextActive,
      pinnedPaths: nextPins,
    });
    if (state.project) {
      jsonWrite(tabsKey(state.project.id), nextTabs);
      jsonWrite(pinsKey(state.project.id), nextPins);
      jsonWrite(`${tabsKey(state.project.id)}:active`, nextActive);
    }
    const renamed = updated.filter((file) =>
      file.path === clean || file.path.startsWith(`${clean}/`),
    );
    try {
      await saveFileBulk(renamed);
      toast.success(`Renamed to ${clean}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Rename failed");
    }
    return true;
  },

  duplicatePath: async (path) => {
    const state = get();
    const isFolder = state.files.some((file) => file.path === path && file.isFolder);
    const affected = state.files.filter(
      (file) => file.path === path || file.path.startsWith(`${path}/`),
    );
    if (affected.length === 0) return;
    const target = uniquePath(state.files, path);
    const additions = affected.map((file) => ({
      ...file,
      id: uid(file.isFolder ? "folder" : "file"),
      path: file.path === path ? target : `${target}/${file.path.slice(path.length + 1)}`,
      updatedAt: nowIso(),
    }));
    set({ files: [...state.files, ...additions].sort((a, b) => a.path.localeCompare(b.path)) });
    try {
      await saveFileBulk(additions);
      toast.success(`Duplicated ${isFolder ? "folder" : "file"}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Duplicate failed");
    }
  },

  deletePath: async (path) => {
    const state = get();
    const affected = state.files.filter(
      (file) => file.path === path || file.path.startsWith(`${path}/`),
    );
    if (affected.length === 0) return;
    set({
      files: state.files.filter(
        (file) => file.path !== path && !file.path.startsWith(`${path}/`),
      ),
      openTabs: state.openTabs.filter((tab) => tab !== path && !tab.startsWith(`${path}/`)),
      activePath:
        state.activePath === path || state.activePath?.startsWith(`${path}/`)
          ? null
          : state.activePath,
      pinnedPaths: state.pinnedPaths.filter(
        (pin) => pin !== path && !pin.startsWith(`${path}/`),
      ),
    });
    try {
      await Promise.all(affected.map((file) => deleteFileRecord(file)));
      toast.success(`Deleted ${path}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    }
  },

  importFiles: async (incoming) => {
    const state = get();
    if (!state.project) return 0;
    const byPath = new Map(state.files.map((file) => [file.path, file]));
    let count = 0;
    const changed: FileRecord[] = [];
    for (const item of incoming) {
      const path = normalizePath(item.path);
      if (!path) continue;
      const existing = byPath.get(path);
      if (existing && !existing.isFolder) {
        const updated = { ...existing, content: item.content, updatedAt: nowIso() };
        byPath.set(path, updated);
        changed.push(updated);
      } else {
        const file: FileRecord = {
          id: uid("file"),
          projectId: state.project.id,
          path,
          content: item.content,
          isFolder: false,
          updatedAt: nowIso(),
        };
        byPath.set(path, file);
        changed.push(file);
      }
      count += 1;
    }
    set({ files: Array.from(byPath.values()).sort((a, b) => a.path.localeCompare(b.path)) });
    if (changed.length > 0) {
      try {
        await saveFileBulk(changed);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Import failed to save");
      }
    }
    return count;
  },

  replaceFilesFromGitHub: async (incoming, branch) => {
    const state = get();
    if (!state.project) return;
    const existing = new Map(state.files.filter((file) => !file.isFolder).map((file) => [file.path, file]));
    const next: FileRecord[] = incoming.map((item) => {
      const path = normalizePath(item.path);
      const prev = existing.get(path);
      return {
        id: prev?.id ?? uid("file"),
        projectId: state.project!.id,
        path,
        content: item.content,
        isFolder: false,
        updatedAt: nowIso(),
      };
    });
    const nextPaths = new Set(next.map((file) => file.path));
    const removed = state.files.filter((file) => !file.isFolder && !nextPaths.has(file.path));
    const snapshot: Record<string, string> = {};
    for (const item of incoming) snapshot[normalizePath(item.path)] = item.content;
    set({ files: [...next].sort((a, b) => a.path.localeCompare(b.path)) });
    try {
      await saveFileBulk(next);
      await Promise.all(removed.map((file) => deleteFileRecord(file)));
      const project = { ...state.project, snapshot, githubBranch: branch, updatedAt: nowIso() };
      await updateProjectFields(state.project.id, {
        snapshot,
        githubBranch: branch,
        updatedAt: project.updatedAt,
      });
      set({ project });
      toast.success(`Pulled ${incoming.length} files from ${branch}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pull failed");
    }
  },

  applyEdit: async (path, search, replace) => {
    const state = get();
    const clean = normalizePath(path);
    const file = state.files.find((f) => f.path === clean && !f.isFolder);
    if (!file) {
      if (search.trim().length > 0) return false;
      return get().createFile(clean, replace);
    }
    const result = applySearchReplace(file.content, search, replace);
    if (!result.applied) return false;
    get().updateFile(clean, result.content);
    await get().persistFile(clean);
    return true;
  },

  applyEdits: async (edits) => {
    let applied = 0;
    let failed = 0;
    for (const edit of edits) {
      if (!edit.filePath) {
        failed += 1;
        continue;
      }
      const ok = await get().applyEdit(edit.filePath, edit.search, edit.replace);
      if (ok) applied += 1;
      else failed += 1;
    }
    return { applied, failed };
  },

  togglePin: (path) => {
    const state = get();
    const pinned = state.pinnedPaths.includes(path)
      ? state.pinnedPaths.filter((item) => item !== path)
      : [...state.pinnedPaths, path];
    set({ pinnedPaths: pinned });
    if (state.project) jsonWrite(pinsKey(state.project.id), pinned);
  },

  startRealtime: () => {
    get().stopRealtime();
    const project = get().project;
    if (!project) return;
    let cancelled = false;
    realtimeCleanup = () => {
      cancelled = true;
    };
    void subscribeToFiles(project.id, (file, eventType) => {
      if (!cancelled) get().applyRemoteFile(file, eventType);
    }).then((channel) => {
      if (!channel) return;
      if (cancelled) {
        void channel.unsubscribe();
        return;
      }
      realtimeCleanup = () => {
        cancelled = true;
        void channel.unsubscribe();
      };
    });
  },

  stopRealtime: () => {
    if (realtimeCleanup) {
      realtimeCleanup();
      realtimeCleanup = null;
    }
  },

  applyRemoteFile: (file, eventType) => {
    const state = get();
    if (!state.project) return;
    if (eventType === "DELETE") {
      if (!file?.id) return;
      const existing = state.files.find((f) => f.id === file.id);
      if (!existing) return;
      set({
        files: state.files.filter((f) => f.id !== file.id),
        openTabs: state.openTabs.filter((tab) => tab !== existing.path),
        activePath: state.activePath === existing.path ? null : state.activePath,
      });
      return;
    }
    if (!file || file.projectId !== state.project.id) return;
    const existing = state.files.find((f) => f.id === file.id);
    if (existing) {
      if (existing.path === file.path && existing.content === file.content) return;
      if (file.updatedAt < existing.updatedAt && !state.dirty[existing.path]) return;
      set({
        files: state.files.map((f) => (f.id === file.id ? file : f)),
        dirty: { ...state.dirty, [file.path]: false, [existing.path]: false },
        activePath: state.activePath === existing.path ? file.path : state.activePath,
        openTabs: state.openTabs.map((tab) => (tab === existing.path ? file.path : tab)),
      });
    } else {
      set({ files: [...state.files, file].sort((a, b) => a.path.localeCompare(b.path)) });
    }
  },

  setCommitMessage: (commitMessage) => set({ commitMessage }),

  markCommitted: async (snapshot, repo, branch) => {
    const state = get();
    if (!state.project) return;
    const project: Project = {
      ...state.project,
      snapshot,
      updatedAt: nowIso(),
      githubRepo: repo ?? state.project.githubRepo,
      githubBranch: branch ?? state.project.githubBranch,
    };
    set({ project, commitMessage: "" });
    await saveProject(project);
  },

  setGithubTarget: async (repo, branch) => {
    const state = get();
    if (!state.project) return;
    const project = { ...state.project, githubRepo: repo, githubBranch: branch, updatedAt: nowIso() };
    set({ project });
    await updateProjectFields(project.id, {
      githubRepo: repo,
      githubBranch: branch,
      updatedAt: project.updatedAt,
    });
  },

  exportZip: async () => {
    const state = get();
    if (!state.project) return;
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    const root = zip.folder(state.project.name.replace(/[^\w.-]+/g, "-") || "fluixide-project");
    if (!root) return;
    for (const file of state.files) {
      if (file.isFolder) {
        root.folder(file.path);
      } else {
        root.file(file.path, file.content);
      }
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const { downloadBlob } = await import("@/lib/utils");
    downloadBlob(blob, `${state.project.name.replace(/[^\w.-]+/g, "-") || "project"}.zip`);
    toast.success("Workspace exported as .zip");
  },

  createThread: () => {
    const state = get();
    if (!state.project) return;
    const thread = initialThread();
    const threads = [...state.threads, thread];
    set({ threads, activeThreadId: thread.id, streamDraft: "", streamError: null });
    jsonWrite(threadsKey(state.project.id), threads);
  },

  selectThread: (threadId) => {
    const state = get();
    if (!state.threads.some((thread) => thread.id === threadId)) return;
    set({ activeThreadId: threadId, streamDraft: "", streamError: null });
  },

  sendMessage: async (content, displayContent) => {
    const state = get();
    if (!state.project || state.streaming) return;
    const trimmed = content.trim();
    if (!trimmed) return;
    const projectId = state.project.id;
    let threadId = state.activeThreadId;
    if (!threadId) {
      const thread = initialThread();
      threadId = thread.id;
      set({ threads: [...state.threads, thread], activeThreadId: thread.id });
    }
    const userMessage: ChatMessage = {
      id: uid("msg"),
      projectId,
      threadId,
      role: "user",
      content: displayContent ?? trimmed,
      createdAt: nowIso(),
      meta: {
        activePath: state.activePath,
        contextPaths: state.pinnedPaths,
      },
    };
    const threads = get().threads.map((thread) => {
      if (thread.id !== threadId) return thread;
      if (thread.title !== "New thread") return thread;
      return { ...thread, title: trimmed.replace(/[#*_`>]/g, "").slice(0, 60) };
    });
    set({
      messages: [...get().messages, userMessage],
      threads,
      streaming: true,
      streamDraft: "",
      streamError: null,
      aiProvider: null,
    });
    void saveMessage(userMessage);
    jsonWrite(threadsKey(projectId), threads);

    const current = get();
    const activeFile = current.files.find((file) => file.path === current.activePath && !file.isFolder);
    const pinnedFiles = current.pinnedPaths
      .map((path) => current.files.find((file) => file.path === path))
      .filter((file): file is FileRecord => Boolean(file) && !(file?.isFolder ?? false))
      .map((file) => ({ path: file.path, content: file.content }));
    const selection = getEditorSelection();
    const historyMessages = current.messages
      .filter((message) => message.threadId === threadId)
      .slice(-16)
      .map((message) => ({ role: message.role, content: message.content }));
    if (!historyMessages.some((message) => message.role === "user" && message.content === userMessage.content)) {
      historyMessages.push({ role: "user", content: userMessage.content });
    }
    const context = {
      projectName: current.project?.name ?? "Project",
      template: current.project?.template,
      activePath: current.activePath,
      activeContent: activeFile?.content ?? null,
      selection: selection || null,
      pinnedFiles,
      pinnedPaths: current.pinnedPaths,
      tree: treeContext(current.files),
    };
    const model = current.settings.aiModel === "auto" ? undefined : current.settings.aiModel;

    streamAbort = new AbortController();
    let assembled = "";
    let providerError: string | null = null;
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: historyMessages, context, model }),
        signal: streamAbort.signal,
      });
      if (!response.ok || !response.body) {
        let detail = "The AI request failed.";
        try {
          const json = (await response.json()) as { error?: string };
          if (json.error) detail = json.error;
        } catch {
          // ignore
        }
        throw new Error(detail);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const raw of events) {
          const line = raw.split("\n").find((entry) => entry.startsWith("data:"));
          if (!line) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const data = JSON.parse(payload) as {
              text?: string;
              error?: string;
              meta?: { provider?: string; model?: string };
            };
            if (data.meta?.provider) {
              set({
                aiProvider:
                  data.meta.provider === "offline"
                    ? "offline"
                    : `${data.meta.provider}${data.meta.model ? ` · ${data.meta.model}` : ""}`,
              });
            }
            if (data.error) {
              providerError = data.error;
            }
            if (data.text) {
              assembled += data.text;
              set({ streamDraft: assembled });
            }
          } catch {
            // Ignore malformed event lines.
          }
        }
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        providerError = error instanceof Error ? error.message : "AI request failed";
        set({ streamError: providerError });
      }
    } finally {
      streamAbort = null;
    }

    const finalContent = assembled.trim();
    if (finalContent) {
      const assistantMessage: ChatMessage = {
        id: uid("msg"),
        projectId,
        threadId,
        role: "assistant",
        content: finalContent,
        createdAt: nowIso(),
        meta: {
          activePath: current.activePath,
          contextPaths: current.pinnedPaths,
          error: providerError ?? undefined,
        },
      };
      set({
        messages: [...get().messages, assistantMessage],
        streaming: false,
        streamDraft: "",
      });
      void saveMessage(assistantMessage);
    } else {
      set({
        streaming: false,
        streamDraft: "",
        ...(providerError ? { streamError: providerError } : {}),
      });
      if (providerError) toast.error(providerError);
    }
  },

  stopStreaming: () => {
    if (streamAbort) {
      streamAbort.abort();
      streamAbort = null;
    }
    set({ streaming: false, streamDraft: "" });
  },

  clearStreamError: () => set({ streamError: null }),
}));

function applyThemeClass(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
}

export function currentFile(state: WorkspaceState): FileRecord | null {
  return state.files.find((file) => file.path === state.activePath) ?? null;
}

export function getFileExt(path: string): string {
  return extname(path);
}

export async function getGitHubToken(): Promise<string | null> {
  return resolveGitHubToken();
}

export function flushPendingSaves(): void {
  for (const [path, timer] of saveTimers.entries()) {
    clearTimeout(timer);
    saveTimers.delete(path);
    void useWorkspace.getState().persistFile(path);
  }
}

export function buildSnapshot(files: FileRecord[]): Record<string, string> {
  const snapshot: Record<string, string> = {};
  for (const file of files) {
    if (!file.isFolder) snapshot[file.path] = file.content;
  }
  return snapshot;
}

export function saveMessagesSnapshot(messages: ChatMessage[]): void {
  if (messages.length > 0) void saveMessagesBulk(messages);
}

export function cloneWorkspaceFiles(files: FileRecord[]): FileRecord[] {
  return cloneFiles(files);
}
