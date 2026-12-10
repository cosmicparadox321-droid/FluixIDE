export type ProjectTemplate = "html" | "python" | "node" | "blank";

export interface Project {
  id: string;
  name: string;
  template: ProjectTemplate;
  ownerId: string | null;
  githubRepo: string | null;
  githubBranch: string | null;
  createdAt: string;
  updatedAt: string;
  /** Last committed content per path. Used to compute source-control changes. */
  snapshot: Record<string, string> | null;
}

export interface FileRecord {
  id: string;
  projectId: string;
  path: string;
  content: string;
  isFolder: boolean;
  updatedAt: string;
}

export type SidebarTab = "explorer" | "search" | "source" | "ai" | "settings";
export type MobileView = "files" | "code" | "ai" | "run";
export type RightPanel = "ai" | "preview" | null;
export type Theme = "dark" | "light";

export interface EditorSettings {
  theme: Theme;
  fontSize: number;
  wordWrap: boolean;
  tabSize: number;
  aiModel: string;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  threadId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  meta?: {
    activePath?: string | null;
    contextPaths?: string[];
    error?: string;
  } | null;
}

export interface ChatThread {
  id: string;
  title: string;
  createdAt: string;
}

export interface ConsoleEntry {
  id: string;
  level: "log" | "warn" | "error";
  args: string[];
  time: number;
}

export interface SearchMatch {
  path: string;
  line: number;
  column: number;
  lineText: string;
  before: string;
  match: string;
  after: string;
}

export interface GitChange {
  path: string;
  status: "added" | "modified" | "deleted";
  oldContent: string;
  newContent: string;
}

export interface DiffRow {
  type: "same" | "add" | "del";
  text: string;
  oldLine?: number;
  newLine?: number;
}

export interface ParsedEdit {
  filePath: string | null;
  search: string;
  replace: string;
}

export interface EditorSelection {
  text: string;
  from: number;
  to: number;
  line?: number;
  column?: number;
}

export interface GitHubRepoInfo {
  owner: string;
  repo: string;
  branch: string;
  fullName: string;
}
