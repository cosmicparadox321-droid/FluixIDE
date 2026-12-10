"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Copy,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { FileRecord } from "@/lib/types";
import { useWorkspace } from "@/store/workspace";
import { ActionMenu } from "@/components/ui/action-menu";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/inputs";
import { toast } from "@/lib/toast";
import {
  basename,
  cn,
  dirname,
  extname,
  fileIconColor,
  isTextFile,
} from "@/lib/utils";

interface TreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  children: TreeNode[];
  file?: FileRecord;
}

type DialogState =
  | { mode: "new-file" | "new-folder"; base: string }
  | { mode: "rename"; target: FileRecord }
  | { mode: "delete"; target: FileRecord }
  | null;

function buildTree(files: FileRecord[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const nodes = new Map<string, TreeNode>();

  const getOrCreateFolder = (path: string): TreeNode => {
    const existing = nodes.get(path);
    if (existing) return existing;
    const node: TreeNode = {
      name: basename(path),
      path,
      isFolder: true,
      children: [],
    };
    nodes.set(path, node);
    const parent = dirname(path);
    if (parent) getOrCreateFolder(parent).children.push(node);
    else roots.push(node);
    return node;
  };

  for (const file of files) {
    if (file.isFolder) {
      getOrCreateFolder(file.path);
      continue;
    }
    const parent = dirname(file.path);
    const node: TreeNode = {
      name: basename(file.path),
      path: file.path,
      isFolder: false,
      children: [],
      file,
    };
    if (parent) getOrCreateFolder(parent).children.push(node);
    else roots.push(node);
  }

  const sort = (nodesToSort: TreeNode[]) => {
    nodesToSort.sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodesToSort) sort(node.children);
  };
  sort(roots);
  return roots;
}

function FileGlyph({ path }: { path: string }) {
  const color = fileIconColor(path);
  const ext = extname(path);
  return (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[7.5px] font-bold uppercase"
      style={{ color, backgroundColor: `${color}1c` }}
      aria-hidden
    >
      {(ext || "txt").slice(0, 2)}
    </span>
  );
}

export function ExplorerPanel() {
  const files = useWorkspace((state) => state.files);
  const activePath = useWorkspace((state) => state.activePath);
  const dirty = useWorkspace((state) => state.dirty);
  const openFile = useWorkspace((state) => state.openFile);
  const createFile = useWorkspace((state) => state.createFile);
  const createFolder = useWorkspace((state) => state.createFolder);
  const renamePath = useWorkspace((state) => state.renamePath);
  const duplicatePath = useWorkspace((state) => state.duplicatePath);
  const deletePath = useWorkspace((state) => state.deletePath);
  const importFiles = useWorkspace((state) => state.importFiles);

  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<DialogState>(null);
  const [pathValue, setPathValue] = useState("");
  const [busy, setBusy] = useState(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const tree = useMemo(() => buildTree(files), [files]);
  const fileCount = files.filter((file) => !file.isFolder).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return files
      .filter((file) => !file.isFolder && file.path.toLowerCase().includes(q))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [files, query]);

  const openNewFileDialog = useCallback(
    (base?: string) => {
      const currentDir = activePath ? dirname(activePath) : "";
      const prefix = base ?? (currentDir ? `${currentDir}/` : "");
      setDialog({ mode: "new-file", base: prefix });
      setPathValue(prefix);
    },
    [activePath],
  );

  const openNewFolderDialog = useCallback(
    (base?: string) => {
      const currentDir = activePath ? dirname(activePath) : "";
      const prefix = base ?? (currentDir ? `${currentDir}/` : "");
      setDialog({ mode: "new-folder", base: prefix });
      setPathValue(prefix);
    },
    [activePath],
  );

  const closeDialog = useCallback(() => {
    setDialog(null);
    setPathValue("");
  }, []);

  async function submitDialog(event: React.FormEvent) {
    event.preventDefault();
    if (!dialog || busy) return;
    const value = pathValue.trim();
    if (!value) {
      toast.error("Enter a path");
      return;
    }
    setBusy(true);
    try {
      if (dialog.mode === "new-file") {
        const ok = await createFile(value);
        if (ok) closeDialog();
      } else if (dialog.mode === "new-folder") {
        const ok = await createFolder(value);
        if (ok) closeDialog();
      } else if (dialog.mode === "rename") {
        const ok = await renamePath(dialog.target.path, value);
        if (ok) closeDialog();
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!dialog || dialog.mode !== "delete" || busy) return;
    setBusy(true);
    try {
      await deletePath(dialog.target.path);
      closeDialog();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const uploads = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (uploads.length === 0) return;
    const payload: Array<{ path: string; content: string }> = [];
    for (const upload of uploads) {
      if (!isTextFile(upload.name) || upload.size > 2_000_000) {
        toast.warning(`Skipped ${upload.name} (binary or too large)`);
        continue;
      }
      try {
        payload.push({ path: upload.webkitRelativePath || upload.name, content: await upload.text() });
      } catch {
        toast.error(`Could not read ${upload.name}`);
      }
    }
    if (payload.length === 0) return;
    const count = await importFiles(payload);
    toast.success(`Uploaded ${count} file${count === 1 ? "" : "s"}`);
  }

  const menuFor = (file: FileRecord) => {
    if (file.isFolder) {
      return [
        {
          label: "New file here",
          icon: <FilePlus2 className="h-4 w-4" />,
          onSelect: () => openNewFileDialog(`${file.path}/`),
        },
        {
          label: "New folder here",
          icon: <FolderPlus className="h-4 w-4" />,
          onSelect: () => openNewFolderDialog(`${file.path}/`),
        },
        {
          label: "Rename",
          icon: <Pencil className="h-4 w-4" />,
          onSelect: () => {
            setDialog({ mode: "rename", target: file });
            setPathValue(file.path);
          },
        },
        {
          label: "Duplicate",
          icon: <Copy className="h-4 w-4" />,
          onSelect: () => void duplicatePath(file.path),
        },
        {
          label: "Delete",
          icon: <Trash2 className="h-4 w-4" />,
          onSelect: () => setDialog({ mode: "delete", target: file }),
          danger: true,
        },
      ];
    }
    return [
      {
        label: "Rename",
        icon: <Pencil className="h-4 w-4" />,
        onSelect: () => {
          setDialog({ mode: "rename", target: file });
          setPathValue(file.path);
        },
      },
      {
        label: "Duplicate",
        icon: <Copy className="h-4 w-4" />,
        onSelect: () => void duplicatePath(file.path),
      },
      {
        label: "Delete",
        icon: <Trash2 className="h-4 w-4" />,
        onSelect: () => setDialog({ mode: "delete", target: file }),
        danger: true,
      },
    ];
  };

  function renderNodes(nodes: TreeNode[], depth: number): React.ReactNode {
    return nodes.map((node) => {
      const isActive = node.path === activePath && !node.isFolder;
      const isDirty = Boolean(dirty[node.path]);
      const isCollapsed = collapsed.has(node.path);
      return (
        <div key={node.path}>
          <div
            className={cn(
              "group flex min-h-11 items-center rounded-lg pr-0.5 transition-colors",
              isActive ? "bg-accent-soft/70 text-ink" : "text-muted hover:bg-raised/70",
            )}
            style={{ paddingLeft: 4 + depth * 12 }}
          >
            <button
              type="button"
              onClick={() => {
                if (node.isFolder) {
                  setCollapsed((current) => {
                    const next = new Set(current);
                    if (next.has(node.path)) next.delete(node.path);
                    else next.add(node.path);
                    return next;
                  });
                } else if (node.file) {
                  openFile(node.path);
                }
              }}
              className={cn(
                "focus-ring flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-md text-left text-[12.5px]",
                isActive ? "font-medium text-ink" : "",
              )}
              title={node.path}
            >
              {node.isFolder ? (
                <ChevronRight
                  className={cn("h-3.5 w-3.5 shrink-0 text-faint transition-transform", !isCollapsed && "rotate-90")}
                />
              ) : (
                <span className="w-3.5 shrink-0" />
              )}
              {node.isFolder ? (
                isCollapsed ? (
                  <Folder className="h-4 w-4 shrink-0 text-muted" />
                ) : (
                  <FolderOpen className="h-4 w-4 shrink-0 text-accent/80" />
                )
              ) : (
                <FileGlyph path={node.path} />
              )}
              <span className="min-w-0 flex-1 truncate">{node.name}</span>
              {isDirty ? (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="Unsaved" />
              ) : null}
            </button>
            <ActionMenu items={menuFor(node.file ?? {
              id: node.path,
              projectId: "",
              path: node.path,
              content: "",
              isFolder: node.isFolder,
              updatedAt: "",
            })} align="right" />
          </div>
          {node.isFolder && !isCollapsed && node.children.length > 0
            ? renderNodes(node.children, depth + 1)
            : null}
        </div>
      );
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-1 px-2.5">
        <span className="panel-label flex-1">Explorer</span>
        <button
          type="button"
          aria-label="New file"
          title="New file"
          onClick={() => openNewFileDialog()}
          className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
        >
          <FilePlus2 className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          aria-label="New folder"
          title="New folder"
          onClick={() => openNewFolderDialog()}
          className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
        >
          <FolderPlus className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          aria-label="Upload files"
          title="Upload files"
          onClick={() => uploadRef.current?.click()}
          className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
        >
          <Upload className="h-[17px] w-[17px]" />
        </button>
        <input ref={uploadRef} type="file" multiple hidden onChange={handleUpload} />
      </div>

      <div className="shrink-0 px-2.5 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter files…"
            aria-label="Filter files"
            className="focus-ring h-11 w-full rounded-lg border border-line bg-canvas pl-8 pr-11 text-[12.5px] text-ink placeholder:text-faint"
            spellCheck={false}
            autoCapitalize="none"
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear filter"
              onClick={() => setQuery("")}
              className="focus-ring absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-raised"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-3">
        {files.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <FileText className="mx-auto h-6 w-6 text-faint" />
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              No files yet. Create one or upload existing code.
            </p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => openNewFileDialog()}>
              <FilePlus2 className="h-3.5 w-3.5" />
              New file
            </Button>
          </div>
        ) : filtered ? (
          filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-[12px] text-muted">
              No files match “{query}”.
            </p>
          ) : (
            filtered.map((file) => (
              <div
                key={file.id}
                className="flex min-h-11 items-center rounded-lg pr-0.5 text-muted hover:bg-raised/70"
              >
                <button
                  type="button"
                  onClick={() => openFile(file.path)}
                  className="focus-ring flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-[12.5px]"
                  title={file.path}
                >
                  <FileGlyph path={file.path} />
                  <span className="min-w-0 flex-1 truncate">
                    {basename(file.path)}
                    {dirname(file.path) ? (
                      <span className="ml-1.5 text-[10px] text-faint">{dirname(file.path)}</span>
                    ) : null}
                  </span>
                </button>
                <ActionMenu items={menuFor(file)} />
              </div>
            ))
          )
        ) : (
          renderNodes(tree, 0)
        )}
      </div>

      <div className="flex h-12 shrink-0 items-center justify-between border-t border-line px-3 text-[10px] text-faint">
        <span>
          {fileCount} file{fileCount === 1 ? "" : "s"}
        </span>
        <button
          type="button"
          onClick={() => uploadRef.current?.click()}
          className="focus-ring flex h-11 items-center gap-1 rounded px-2.5 hover:text-ink"
        >
          <Upload className="h-3 w-3" />
          Upload
        </button>
      </div>

      <Modal
        open={Boolean(dialog && dialog.mode !== "delete")}
        onClose={closeDialog}
        title={
          dialog?.mode === "new-file"
            ? "New file"
            : dialog?.mode === "new-folder"
              ? "New folder"
              : "Rename"
        }
        description="Use forward slashes to nest items, e.g. src/components/App.tsx"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={closeDialog} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submitDialog} disabled={busy}>
              {dialog?.mode === "rename" ? "Rename" : "Create"}
            </Button>
          </>
        }
      >
        <form onSubmit={submitDialog} className="pb-1">
          <Label htmlFor="path-input">Path</Label>
          <Input
            id="path-input"
            autoFocus
            value={pathValue}
            onChange={(event) => setPathValue(event.target.value)}
            placeholder="src/app.ts"
            spellCheck={false}
            autoCapitalize="none"
            maxLength={240}
            onFocus={(event) => {
              const dot = event.target.value.lastIndexOf(".");
              const slash = event.target.value.lastIndexOf("/");
              if (dot > slash && dialog?.mode === "rename") {
                event.target.setSelectionRange(0, event.target.value.length);
              }
            }}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(dialog?.mode === "delete")}
        onClose={closeDialog}
        title="Delete item?"
        description={
          dialog?.mode === "delete"
            ? `"${dialog.target.path}"${
                files.some((file) => file.path.startsWith(`${dialog.target.path}/`))
                  ? " and everything inside it"
                  : ""
              } will be permanently deleted.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={closeDialog} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} disabled={busy}>
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </>
        }
      >
        <p className="pb-1 text-[13px] leading-relaxed text-muted">
          This removes the item from the workspace. Use the Source Control panel to see
          the change before committing.
        </p>
      </Modal>
    </div>
  );
}
