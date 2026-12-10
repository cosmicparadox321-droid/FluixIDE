"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { getSupabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function finish() {
      const supabase = getSupabase();
      if (!supabase) {
        router.replace("/");
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const errorDescription = params.get("error_description") ?? hash.get("error_description");
      if (errorDescription) {
        setError(errorDescription);
        return;
      }
      const code = params.get("code");
      try {
        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            // The client may already have processed the code automatically.
            const { data } = await supabase.auth.getSession();
            if (!data.session) throw exchangeError;
          }
        }
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setError("We could not complete sign-in. Try again from the login page.");
          return;
        }
        if (!cancelled) router.replace("/");
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Sign-in failed.");
      }
    }
    void finish();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
      <BrandMark className="h-14 w-14 rounded-2xl" />
      {error ? (
        <>
          <h1 className="mt-6 text-xl font-semibold tracking-tight text-ink">Sign-in failed</h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{error}</p>
          <Button className="mt-6" variant="primary" onClick={() => router.replace("/login")}>
            Back to login
          </Button>
        </>
      ) : (
        <>
          <Loader2 className="mt-6 h-6 w-6 animate-spin text-accent" />
          <p className="mt-3 text-sm text-muted">Completing sign-in…</p>
        </>
      )}
    </div>
  );
}
