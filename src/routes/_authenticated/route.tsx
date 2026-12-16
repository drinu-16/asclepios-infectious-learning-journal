import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpenText, LogOut, Newspaper, NotebookPen, Radar, Stethoscope, Sunrise } from "lucide-react";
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
  { to: "/today", label: "Today", icon: Sunrise },
  { to: "/news", label: "News", icon: Newspaper },
  { to: "/outbreaks", label: "Outbreak watch", icon: Radar },
  { to: "/spotlight", label: "Spotlight", icon: BookOpenText },
  { to: "/questions", label: "Questions", icon: Stethoscope },
  { to: "/journal", label: "Journal", icon: NotebookPen },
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
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 lg:block lg:px-5 lg:py-6">
          <Link to="/today" className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" width={32} height={32} className="rounded-lg ring-1 ring-sidebar-border" />
            <span className="font-display text-2xl">Asclepios</span>
          </Link>
          <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground/75 hover:bg-sidebar-accent lg:hidden">
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="inline-flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "bg-sidebar-accent !text-sidebar-primary font-medium" }}
            >
              <n.icon className="size-4" aria-hidden="true" />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-sidebar-border p-4 lg:block">
          <p className="truncate text-xs text-sidebar-foreground/60">{user.email}</p>
          <button type="button" onClick={() => void signOut()} className="mt-2 inline-flex items-center gap-2 rounded-md py-1 text-sm text-sidebar-foreground/80 hover:text-sidebar-primary">
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-10 lg:py-10">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
