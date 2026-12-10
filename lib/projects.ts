"use client";

import type { FileRecord, Project, ProjectTemplate } from "@/lib/types";
import {
  deleteProjectRecord,
  listFiles,
  saveFileBulk,
  saveProject,
  updateProjectFields,
} from "@/lib/repository";
import {
  buildTemplateRecords,
  templateSnapshot,
} from "@/lib/templates";
import { hasSeenDemo, markDemoSeen } from "@/lib/local-store";
import { nowIso, uid } from "@/lib/utils";

export async function createProjectFromTemplate(
  name: string,
  template: ProjectTemplate,
): Promise<string> {
  const id = uid("proj");
  const timestamp = nowIso();
  const files = buildTemplateRecords(id, template);
  const project: Project = {
    id,
    name: name.trim() || "Untitled project",
    template,
    ownerId: null,
    githubRepo: null,
    githubBranch: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    snapshot: templateSnapshot(template),
  };
  await saveProject(project);
  await saveFileBulk(files);
  return id;
}

export async function createProjectFromImport(options: {
  name: string;
  repo: string;
  branch: string;
  template: ProjectTemplate;
  files: Array<{ path: string; content: string }>;
}): Promise<string> {
  const id = uid("proj");
  const timestamp = nowIso();
  const records: FileRecord[] = options.files.map((file) => ({
    id: uid("file"),
    projectId: id,
    path: file.path,
    content: file.content,
    isFolder: false,
    updatedAt: timestamp,
  }));
  const snapshot: Record<string, string> = {};
  for (const file of options.files) snapshot[file.path] = file.content;
  const project: Project = {
    id,
    name: options.name,
    template: options.template,
    ownerId: null,
    githubRepo: options.repo,
    githubBranch: options.branch,
    createdAt: timestamp,
    updatedAt: timestamp,
    snapshot,
  };
  await saveProject(project);
  await saveFileBulk(records);
  return id;
}

export async function renameProject(project: Project, name: string): Promise<Project> {
  const trimmed = name.trim();
  if (!trimmed || trimmed === project.name) return project;
  const updated = { ...project, name: trimmed, updatedAt: nowIso() };
  await updateProjectFields(project.id, { name: trimmed, updatedAt: updated.updatedAt });
  return updated;
}

export async function duplicateProject(project: Project): Promise<string> {
  const id = uid("proj");
  const timestamp = nowIso();
  const files = await listFiles(project.id);
  const copiedFiles: FileRecord[] = files.map((file) => ({
    ...file,
    id: uid(file.isFolder ? "folder" : "file"),
    projectId: id,
    updatedAt: timestamp,
  }));
  const copy: Project = {
    ...project,
    id,
    name: `${project.name} copy`,
    createdAt: timestamp,
    updatedAt: timestamp,
    snapshot: project.snapshot ? { ...project.snapshot } : null,
  };
  await saveProject(copy);
  await saveFileBulk(copiedFiles);
  return id;
}

export async function removeProject(projectId: string): Promise<void> {
  await deleteProjectRecord(projectId);
}

export async function ensureDemoProject(): Promise<void> {
  if (hasSeenDemo()) return;
  markDemoSeen();
  await createProjectFromTemplate("Welcome to Fluixide", "html");
}

export function guessTemplate(files: Array<{ path: string }>): ProjectTemplate {
  if (files.some((file) => /\.html?$/i.test(file.path))) return "html";
  if (files.some((file) => /\.py$/i.test(file.path))) return "python";
  if (files.some((file) => file.path === "package.json")) return "node";
  return "blank";
}
