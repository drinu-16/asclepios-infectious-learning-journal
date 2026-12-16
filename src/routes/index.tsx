import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpenText, Newspaper, NotebookPen, Radar, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Asclepios — your infectious diseases mentor" },
      { name: "description", content: "Daily infectious diseases news from approved sources, outbreak watch, topic spotlights, practice questions and a private training journal." },
      { property: "og:title", content: "Asclepios — your infectious diseases mentor" },
      { property: "og:description", content: "Daily infectious diseases news from approved sources, outbreak watch, topic spotlights, practice questions and a private training journal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: Newspaper, title: "Daily news", body: "The Lancet Infectious Diseases, NEJM, The BMJ, JAMA and Emerging Infectious Diseases, gathered each day." },
  { icon: Radar, title: "Outbreak watch", body: "UKHSA, ECDC, CDC and WHO alerts and threat reports in one place." },
  { icon: BookOpenText, title: "Topic spotlight", body: "One topic a day, with UK, European and US practice set side by side." },
  { icon: Stethoscope, title: "Questions & answers", body: "Registrar-level practice questions, and a mentor to ask when you are stuck." },
  { icon: NotebookPen, title: "Training journal", body: "Log cases, reflections and achievements as your training goes on." },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <div className="min-h-screen bg-sidebar text-sidebar-foreground">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-10">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" width={36} height={36} className="rounded-lg ring-1 ring-sidebar-border" />
          <span className="font-display text-2xl">Asclepios</span>
        </div>

        <main className="flex flex-1 flex-col justify-center py-16">
          <p className="eyebrow text-sidebar-primary">Infectious diseases · specialty training</p>
          <h1 className="mt-4 max-w-3xl text-5xl font-medium leading-[1.05] sm:text-7xl">
            A mentor for the years between registrar and consultant.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-sidebar-foreground/75">
            What changed today, what is spreading, one topic worth an hour of your time — and a journal that keeps what you learn.
          </p>
          <div className="mt-9">
            <Button asChild size="lg" className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">
              {signedIn ? <Link to="/today">Open today's round</Link> : <Link to="/auth">Sign in</Link>}
            </Button>
          </div>

          <ul className="mt-16 grid gap-x-8 gap-y-7 border-t border-sidebar-border pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                <f.icon className="mt-1 size-5 text-sidebar-primary" aria-hidden="true" />
                <div>
                  <h2 className="text-xl">{f.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-sidebar-foreground/70">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </main>
      </div>
    </div>
  );
}
