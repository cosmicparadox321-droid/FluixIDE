"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

function captureProviderToken(session: Session | null): void {
  if (typeof window === "undefined" || !session?.provider_token) return;
  try {
    sessionStorage.setItem("fluixide:gh-provider-token", session.provider_token);
  } catch {
    // sessionStorage may be unavailable (private mode / quota).
  }
}

export function useSession() {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) setError(sessionError.message);
        setSession(data.session);
        captureProviderToken(data.session);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not read session");
        setLoading(false);
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      captureProviderToken(nextSession);
      setLoading(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("fluixide:gh-provider-token");
      localStorage.removeItem("fluixide:gh-token");
    }
    setSession(null);
  }, []);

  return {
    session,
    user: session?.user ?? null,
    providerToken: session?.provider_token ?? null,
    loading,
    error,
    configured,
    signOut,
  };
}
