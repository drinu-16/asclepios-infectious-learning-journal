import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpenText, LogOut, Newspaper, NotebookPen, Radar, Stethoscope, Sunrise } from "lucide-react";
import { BriefingProvider, MiniPlayer } from "@/components/briefing";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  component: AppShell,
});

const NAV = [
  { to: "/today", label: "Today", short: "Today", icon: Sunrise },
  { to: "/news", label: "News", short: "News", icon: Newspaper },
  { to: "/outbreaks", label: "Outbreak watch", short: "Watch", icon: Radar },
  { to: "/spotlight", label: "Spotlight", short: "Spotlight", icon: BookOpenText },
  { to: "/questions", label: "Questions", short: "Questions", icon: Stethoscope },
  { to: "/journal", label: "Journal", short: "Journal", icon: NotebookPen },
] as const;

function AppShell() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <BriefingProvider>
    <div className="app-shell min-h-dvh xl:grid xl:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="app-sidebar bg-sidebar text-sidebar-foreground sm:sticky sm:top-0 sm:z-30 xl:flex xl:h-dvh xl:flex-col">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 xl:block xl:px-5 xl:py-6">
          <Link to="/today" className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" width={32} height={32} className="rounded-lg ring-1 ring-sidebar-border" />
            <span className="font-display text-2xl">Asclepios</span>
          </Link>
          <button type="button" onClick={() => void signOut()} className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground/75 hover:bg-sidebar-accent xl:hidden">
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
        <nav aria-label="Main" className="app-nav grid grid-cols-6 gap-1 bg-sidebar text-sidebar-foreground sm:px-3 sm:pb-3 xl:flex xl:flex-1 xl:flex-col xl:pb-0">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              aria-label={n.label}
              className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[10px] text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground sm:text-xs xl:min-h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-sm"
              activeProps={{ className: "bg-sidebar-accent !text-sidebar-primary font-medium" }}
            >
              <n.icon className="size-5 shrink-0 xl:size-4" aria-hidden="true" />
              <span className="xl:hidden">{n.short}</span>
              <span className="hidden xl:inline">{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-sidebar-border p-4 xl:block">
          <p className="truncate text-xs text-sidebar-foreground/60">{user.email}</p>
          <button type="button" onClick={() => void signOut()} className="mt-2 inline-flex items-center gap-2 rounded-md py-1 text-sm text-sidebar-foreground/80 hover:text-sidebar-primary">
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>
      <main className="app-main min-w-0 px-4 py-6 sm:px-8 sm:py-8 xl:px-10 xl:py-10">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
      <MiniPlayer />
    </div>
    </BriefingProvider>
  );
}
