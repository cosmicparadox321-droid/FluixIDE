"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ChatMessage, FileRecord, Project } from "@/lib/types";
import { getSupabase } from "@/lib/supabase/client";
import {
  readCachedFiles,
  readLocalFiles,
  readLocalMessages,
  readLocalProjects,
  removeProjectData,
  writeCachedFiles,
  writeLocalFiles,
  writeLocalMessages,
  writeLocalProjects,
  type StoredProject,
} from "@/lib/local-store";

async function resolveBackend(): Promise<{ userId: string } | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session?.user) return null;
    return { userId: session.user.id };
  } catch {
    return null;
  }
}

function toProject(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    name: String(row.name ?? "Untitled"),
    template: (row.template as Project["template"]) ?? "blank",
    ownerId: (row.owner_id as string | null) ?? null,
    githubRepo: (row.github_repo as string | null) ?? null,
    githubBranch: (row.github_branch as string | null) ?? null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    snapshot: (row.snapshot as Record<string, string> | null) ?? null,
  };
}

function toFile(row: Record<string, unknown>): FileRecord {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    path: String(row.path),
    content: String(row.content ?? ""),
    isFolder: Boolean(row.is_folder),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function toStoredProject(project: Project): StoredProject {
  return { ...project, template: project.template };
}

function toMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    threadId: String(row.thread_id ?? "main"),
    role: row.role === "assistant" ? "assistant" : "user",
    content: String(row.content ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    meta: (row.meta as ChatMessage["meta"]) ?? null,
  };
}

export async function listProjects(): Promise<Project[]> {
  const backend = await resolveBackend();
  if (!backend) {
    return readLocalProjects().map((p) => ({ ...p, template: p.template as Project["template"] }));
  }
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase!
      .from("projects")
      .select("*")
      .eq("owner_id", backend.userId)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => toProject(row as Record<string, unknown>));
  } catch {
    return readLocalProjects().map((p) => ({ ...p, template: p.template as Project["template"] }));
  }
}

export async function getProject(projectId: string): Promise<Project | null> {
  const backend = await resolveBackend();
  if (!backend) {
    const local = readLocalProjects().find((p) => p.id === projectId);
    return local ? { ...local, template: local.template as Project["template"] } : null;
  }
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase!
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .maybeSingle();
    if (error) throw error;
    return data ? toProject(data as Record<string, unknown>) : null;
  } catch {
    const local = readLocalProjects().find((p) => p.id === projectId);
    return local ? { ...local, template: local.template as Project["template"] } : null;
  }
}

export async function saveProject(project: Project): Promise<void> {
  const backend = await resolveBackend();
  if (!backend) {
    const projects = readLocalProjects();
    const idx = projects.findIndex((p) => p.id === project.id);
    const stored = toStoredProject(project);
    if (idx >= 0) projects[idx] = stored;
    else projects.push(stored);
    writeLocalProjects(projects);
    return;
  }
  const supabase = getSupabase();
  const { error } = await supabase!.from("projects").upsert({
    id: project.id,
    owner_id: backend.userId,
    name: project.name,
    template: project.template,
    github_repo: project.githubRepo,
    github_branch: project.githubBranch,
    snapshot: project.snapshot,
    created_at: project.createdAt,
    updated_at: project.updatedAt,
  });
  if (error) throw new Error(error.message);
}

export async function updateProjectFields(
  projectId: string,
  patch: Partial<Pick<Project, "name" | "githubRepo" | "githubBranch" | "snapshot" | "updatedAt">>,
): Promise<void> {
  const backend = await resolveBackend();
  if (!backend) {
    const projects = readLocalProjects();
    const idx = projects.findIndex((p) => p.id === projectId);
    if (idx >= 0) {
      projects[idx] = {
        ...projects[idx],
        ...Object.fromEntries(
          Object.entries(patch).filter(([, value]) => value !== undefined),
        ),
        updatedAt: patch.updatedAt ?? new Date().toISOString(),
      };
      writeLocalProjects(projects);
    }
    return;
  }
  const supabase = getSupabase();
  const payload: Record<string, unknown> = {
    updated_at: patch.updatedAt ?? new Date().toISOString(),
  };
  if (patch.name !== undefined) payload.name = patch.name;
  if (patch.githubRepo !== undefined) payload.github_repo = patch.githubRepo;
  if (patch.githubBranch !== undefined) payload.github_branch = patch.githubBranch;
  if (patch.snapshot !== undefined) payload.snapshot = patch.snapshot;
  const { error } = await supabase!.from("projects").update(payload).eq("id", projectId);
  if (error) throw new Error(error.message);
}

export async function deleteProjectRecord(projectId: string): Promise<void> {
  const backend = await resolveBackend();
  if (!backend) {
    writeLocalProjects(readLocalProjects().filter((p) => p.id !== projectId));
    await removeProjectData(projectId);
    return;
  }
  const supabase = getSupabase();
  const { error } = await supabase!.from("projects").delete().eq("id", projectId);
  if (error) throw new Error(error.message);
  await removeProjectData(projectId);
}

export async function listFiles(projectId: string): Promise<FileRecord[]> {
  const backend = await resolveBackend();
  if (!backend) return readLocalFiles<FileRecord>(projectId);
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase!
      .from("files")
      .select("*")
      .eq("project_id", projectId)
      .order("path", { ascending: true });
    if (error) throw error;
    const files = (data ?? []).map((row) => toFile(row as Record<string, unknown>));
    await writeCachedFiles(projectId, files);
    return files;
  } catch {
    return readCachedFiles<FileRecord>(projectId);
  }
}

export async function saveFileRecord(file: FileRecord): Promise<void> {
  const files = await readCachedFiles<FileRecord>(file.projectId);
  const idx = files.findIndex((f) => f.id === file.id);
  if (idx >= 0) files[idx] = file;
  else files.push(file);
  await writeCachedFiles(file.projectId, files);

  const backend = await resolveBackend();
  if (!backend) {
    const local = await readLocalFiles<FileRecord>(file.projectId);
    const li = local.findIndex((f) => f.id === file.id);
    if (li >= 0) local[li] = file;
    else local.push(file);
    await writeLocalFiles(file.projectId, local);
    return;
  }
  const supabase = getSupabase();
  const { error } = await supabase!.from("files").upsert({
    id: file.id,
    project_id: file.projectId,
    owner_id: backend.userId,
    path: file.path,
    content: file.content,
    is_folder: file.isFolder,
    updated_at: file.updatedAt,
  });
  if (error) throw new Error(error.message);
}

export async function saveFileBulk(files: FileRecord[]): Promise<void> {
  if (files.length === 0) return;
  const projectId = files[0].projectId;
  const backend = await resolveBackend();
  if (!backend) {
    const local = await readLocalFiles<FileRecord>(projectId);
    const byId = new Map(local.map((f) => [f.id, f]));
    for (const file of files) byId.set(file.id, file);
    await writeLocalFiles(projectId, Array.from(byId.values()));
    await writeCachedFiles(projectId, Array.from(byId.values()));
    return;
  }
  const supabase = getSupabase();
  const { error } = await supabase!.from("files").upsert(
    files.map((file) => ({
      id: file.id,
      project_id: file.projectId,
      owner_id: backend.userId,
      path: file.path,
      content: file.content,
      is_folder: file.isFolder,
      updated_at: file.updatedAt,
    })),
  );
  if (error) throw new Error(error.message);
  await writeCachedFiles(projectId, files);
}

export async function deleteFileRecord(file: FileRecord): Promise<void> {
  const backend = await resolveBackend();
  if (!backend) {
    const local = await readLocalFiles<FileRecord>(file.projectId);
    await writeLocalFiles(
      file.projectId,
      local.filter((f) => f.id !== file.id),
    );
    return;
  }
  const supabase = getSupabase();
  const { error } = await supabase!.from("files").delete().eq("id", file.id);
  if (error) throw new Error(error.message);
}

export async function listMessages(projectId: string): Promise<ChatMessage[]> {
  const backend = await resolveBackend();
  if (!backend) return readLocalMessages<ChatMessage>(projectId);
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase!
      .from("ai_messages")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true })
      .limit(300);
    if (error) throw error;
    return (data ?? []).map((row) => toMessage(row as Record<string, unknown>));
  } catch {
    return readLocalMessages<ChatMessage>(projectId);
  }
}

export async function saveMessage(message: ChatMessage): Promise<void> {
  const backend = await resolveBackend();
  if (!backend) {
    const local = await readLocalMessages<ChatMessage>(message.projectId);
    local.push(message);
    await writeLocalMessages(message.projectId, local);
    return;
  }
  const supabase = getSupabase();
  await supabase!.from("ai_messages").insert({
    id: message.id,
    project_id: message.projectId,
    owner_id: backend.userId,
    thread_id: message.threadId,
    role: message.role,
    content: message.content,
    meta: message.meta ?? null,
    created_at: message.createdAt,
  });
}

export async function saveMessagesBulk(messages: ChatMessage[]): Promise<void> {
  const backend = await resolveBackend();
  if (!backend) {
    if (messages.length === 0) return;
    const projectId = messages[0].projectId;
    const local = await readLocalMessages<ChatMessage>(projectId);
    const byId = new Map(local.map((m) => [m.id, m]));
    for (const message of messages) byId.set(message.id, message);
    await writeLocalMessages(
      projectId,
      Array.from(byId.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    );
    return;
  }
  if (messages.length === 0) return;
  const supabase = getSupabase();
  await supabase!.from("ai_messages").upsert(
    messages.map((message) => ({
      id: message.id,
      project_id: message.projectId,
      owner_id: backend.userId,
      thread_id: message.threadId,
      role: message.role,
      content: message.content,
      meta: message.meta ?? null,
      created_at: message.createdAt,
    })),
  );
}

export async function subscribeToFiles(
  projectId: string,
  onChange: (file: FileRecord | null, eventType: string) => void,
): Promise<RealtimeChannel | null> {
  // Realtime is only meaningful for a signed-in user; guests are local-only.
  const backend = await resolveBackend();
  if (!backend) return null;
  const supabase = getSupabase();
  if (!supabase) return null;
  const channel = supabase
    .channel(`files:${projectId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "files", filter: `project_id=eq.${projectId}` },
      (payload) => {
        if (payload.eventType === "DELETE") {
          const old = payload.old as { id?: string };
          onChange(old?.id ? ({ id: old.id } as FileRecord) : null, "DELETE");
        } else {
          onChange(toFile(payload.new as Record<string, unknown>), payload.eventType);
        }
      },
    )
    .subscribe();
  return channel;
}
