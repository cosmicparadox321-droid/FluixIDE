"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Read the public env vars through direct property access so Next.js can inline
// them into the client bundle. Dynamic lookups (`process.env[name]`) are not
// replaced at build time and cause server/client hydration mismatches.
const RAW_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const RAW_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null | undefined;

function projectUrl(): string {
  const raw = (RAW_URL ?? "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    // Accept a copied REST endpoint (…/rest/v1) as well as the project URL.
    const restIndex = url.pathname.indexOf("/rest/v1");
    const path = restIndex >= 0 ? url.pathname.slice(0, restIndex) : url.pathname;
    return `${url.origin}${path}`.replace(/\/+$/, "");
  } catch {
    return raw.replace(/\/+$/, "");
  }
}

function apiKey(): string {
  return (RAW_KEY ?? "").trim();
}

export function isSupabaseConfigured(): boolean {
  return Boolean(projectUrl() && apiKey());
}

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!isSupabaseConfigured()) {
    client = null;
    return client;
  }
  client = createClient(projectUrl(), apiKey(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

export async function getProviderToken(): Promise<string | null> {
  if (typeof window !== "undefined") {
    try {
      const cached = sessionStorage.getItem("fluixide:gh-provider-token");
      if (cached) return cached;
    } catch {
      // ignore
    }
  }
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.provider_token ?? null;
  if (token && typeof window !== "undefined") {
    try {
      sessionStorage.setItem("fluixide:gh-provider-token", token);
    } catch {
      // ignore
    }
  }
  return token;
}
