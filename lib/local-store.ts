"use client";

import { get, set, del } from "idb-keyval";

const PROJECTS_KEY = "fluixide:guest:projects:v1";
const filesKey = (projectId: string) => `fluixide:files:${projectId}`;
const cacheKey = (projectId: string) => `fluixide:cache:files:${projectId}`;
const messagesKey = (projectId: string) => `fluixide:messages:${projectId}`;
const DEMO_KEY = "fluixide:guest:demo:v1";

export interface StoredProject {
  id: string;
  name: string;
  template: string;
  ownerId: string | null;
  githubRepo: string | null;
  githubBranch: string | null;
  createdAt: string;
  updatedAt: string;
  snapshot: Record<string, string> | null;
}

export function readLocalProjects(): StoredProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredProject[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalProjects(projects: StoredProject[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
}

export async function readLocalFiles<T>(projectId: string): Promise<T[]> {
  return (await get<T[]>(filesKey(projectId))) ?? [];
}

export async function writeLocalFiles<T>(projectId: string, files: T[]): Promise<void> {
  await set(filesKey(projectId), files);
}

export async function readCachedFiles<T>(projectId: string): Promise<T[]> {
  return (await get<T[]>(cacheKey(projectId))) ?? [];
}

export async function writeCachedFiles<T>(projectId: string, files: T[]): Promise<void> {
  await set(cacheKey(projectId), files);
}

export async function readLocalMessages<T>(projectId: string): Promise<T[]> {
  return (await get<T[]>(messagesKey(projectId))) ?? [];
}

export async function writeLocalMessages<T>(projectId: string, messages: T[]): Promise<void> {
  await set(messagesKey(projectId), messages);
}

export function hasSeenDemo(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(DEMO_KEY) === "1";
}

export function markDemoSeen(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(DEMO_KEY, "1");
}

export async function removeProjectData(projectId: string): Promise<void> {
  await Promise.all([del(filesKey(projectId)), del(cacheKey(projectId)), del(messagesKey(projectId))]);
}

export function readSetting<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(`fluixide:setting:${key}`);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeSetting<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`fluixide:setting:${key}`, JSON.stringify(value));
  } catch {
    // Settings are best-effort; storage may be full or unavailable.
  }
}
