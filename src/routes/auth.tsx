import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Asclepios" },
      { name: "description", content: "Sign in to your private infectious diseases training desk." },
      { property: "og:title", content: "Sign in — Asclepios" },
      { property: "og:description", content: "Sign in to your private infectious diseases training desk." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="!size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/today", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) void navigate({ to: "/today", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function signIn(provider: "google" | "lovable") {
    setError(null);
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) {
      setBusy(false);
      setError("Sign-in did not complete. Please try again.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/today", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" width={36} height={36} className="rounded-lg" />
          <span className="font-display text-2xl">Asclepios</span>
        </Link>
        <div className="rule-top mt-6 pt-5">
          <h1 className="text-3xl font-medium">Sign in</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Your journal, cases and achievements are private to your account.</p>
          <div className="mt-6 grid gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={busy}
              onClick={() => void signIn("google")}
              className="w-full gap-[10px] px-3 hover:opacity-90"
              style={{ backgroundColor: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F", fontFamily: '"Google Sans", var(--font-sans)', fontSize: 14, lineHeight: "20px" }}
            >
              <GoogleLogo />
              Continue with Google
            </Button>
            <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => void signIn("lovable")} className="w-full gap-[10px] px-3">
              <LovableMark className="!size-[18px]" />
              Continue with Lovable
            </Button>
          </div>
          {error ? (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
