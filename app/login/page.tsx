"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Github, Loader2, Mail } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/inputs";
import { useSession } from "@/hooks/use-session";
import { getSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, configured } = useSession();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  async function handleEmailAuth(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const supabase = getSupabase();
    if (!supabase) {
      setError("Supabase is not configured. Use guest mode to explore Fluixide locally.");
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice("Check your inbox to confirm your email, then sign in.");
        } else {
          router.replace("/");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        router.replace("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGitHub() {
    const supabase = getSupabase();
    if (!supabase) {
      setError("Supabase is not configured, so GitHub OAuth is unavailable.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          scopes: "repo read:user user:email",
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : "GitHub sign-in failed.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas lg:grid lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line bg-surface p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(80% 60% at 20% 0%, rgb(var(--accent) / 0.10) 0%, transparent 60%), radial-gradient(60% 50% at 90% 100%, rgb(var(--accent) / 0.06) 0%, transparent 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              "linear-gradient(rgb(var(--ink)) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--ink)) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <Wordmark className="relative" />
        <div className="relative max-w-lg">
          <h1 className="text-[44px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink">
            The IDE that fits
            <br />
            in your pocket.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">
            Write, preview and ship from any device. Touch-first editing, one-tap AI
            diffs and live preview — all synced through Supabase.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {["Mobile-native", "AI diffs", "GitHub sync", "Live preview"].map((item) => (
              <span
                key={item}
                className="rounded-full border border-line bg-canvas/60 px-3 py-1.5 text-[12px] font-medium text-muted"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
        <p className="relative text-[12px] text-faint">
          CodeMirror 6 · Supabase Realtime · Installable PWA
        </p>
      </section>

      <section className="flex flex-1 flex-col">
        <div className="flex items-center justify-between p-4 lg:justify-end">
          <Link
            href="/"
            className="focus-ring flex h-11 items-center gap-2 rounded-xl px-2 text-[13px] font-medium text-muted lg:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <Wordmark className="lg:hidden" />
          <Link
            href="/"
            className="focus-ring hidden h-11 items-center gap-2 rounded-xl px-3 text-[13px] font-medium text-muted hover:text-ink lg:flex"
          >
            Continue as guest
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4">
          <div className="w-full max-w-[400px]">
            <BrandMark className="mb-6 h-11 w-11 rounded-2xl lg:hidden" />
            <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              {mode === "signin"
                ? "Sign in to sync projects across your devices."
                : "Start with email, or continue with GitHub for repo access."}
            </p>

            {!configured ? (
              <div className="mt-5 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-ink">
                Supabase credentials are not configured. Set{" "}
                <code className="rounded bg-raised px-1 py-0.5 font-mono text-[11px]">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                and{" "}
                <code className="rounded bg-raised px-1 py-0.5 font-mono text-[11px]">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>{" "}
                to enable accounts. You can still use the local guest workspace.
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-raised p-1">
              {(
                [
                  { key: "signin", label: "Sign in" },
                  { key: "signup", label: "Create account" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setMode(tab.key);
                    setError(null);
                    setNotice(null);
                  }}
                  className={cn(
                    "focus-ring h-10 rounded-lg text-[13px] font-medium transition-colors",
                    mode === tab.key
                      ? "bg-surface text-ink shadow-sm"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailAuth} className="mt-5 space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="pl-9"
                    disabled={!configured}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                  disabled={!configured}
                />
              </div>

              {error ? (
                <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[12.5px] leading-relaxed text-danger" role="alert">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="rounded-lg border border-success/25 bg-success/10 px-3 py-2 text-[12.5px] leading-relaxed text-ink" role="status">
                  {notice}
                </p>
              ) : null}

              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !configured}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {mode === "signin" ? "Sign in with email" : "Create account"}
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">or</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={handleGitHub}
              disabled={busy || !configured}
            >
              <Github className="h-[18px] w-[18px]" />
              Continue with GitHub
            </Button>

            <p className="mt-6 text-center text-[12px] leading-relaxed text-muted">
              <Link href="/" className="focus-ring rounded font-medium text-accent underline-offset-2 hover:underline">
                Continue in guest mode
              </Link>{" "}
              — projects stay on this device.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
