"use client";

import { getProviderToken } from "@/lib/supabase/client";

const TOKEN_KEY = "fluixide:gh-token";

export function getStoredGitHubToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredGitHubToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    if (token.trim()) localStorage.setItem(TOKEN_KEY, token.trim());
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // best effort
  }
}

export async function resolveGitHubToken(): Promise<string | null> {
  const providerToken = await getProviderToken();
  if (providerToken) return providerToken;
  return getStoredGitHubToken();
}
