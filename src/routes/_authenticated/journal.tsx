import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/news-item";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { ACHIEVEMENT_KINDS, CASE_SETTINGS, CURRICULUM_AREAS } from "@/lib/curriculum";
import { shortDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/journal")({
  head: () => ({ meta: [{ title: "Training journal — Asclepios" }, { name: "description", content: "Your private log of cases, reflections and achievements in infectious diseases training." }] }),
  component: JournalPage,
});

const today = () => new Date().toISOString().slice(0, 10);

interface CaseForm {
  id?: string;
  case_date: string;
  title: string;
  setting: string;
  curriculum_area: string;
  diagnosis: string;
  organism: string;
  summary: string;
  learning_points: string;
  reflection: string;
}
const emptyCase = (): CaseForm => ({ case_date: today(), title: "", setting: CASE_SETTINGS[0], curriculum_area: CURRICULUM_AREAS[0], diagnosis: "", organism: "", summary: "", learning_points: "", reflection: "" });

interface AchievementForm {
  id?: string;
  achieved_on: string;
  kind: string;
  title: string;
  details: string;
}
const emptyAchievement = (): AchievementForm => ({ achieved_on: today(), kind: ACHIEVEMENT_KINDS[0], title: "", details: "" });

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function Picker({ id, value, onChange, options }: { id: string; value: string; onChange: (v: string) => void; options: readonly string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Cases() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CaseForm | null>(null);
  const [area, setArea] = useState("All areas");
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: ["cases"] });
    void queryClient.invalidateQueries({ queryKey: ["journal-stats"] });
  };

  const cases = useQuery({
    queryKey: ["cases"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cases")
        .select("id, case_date, title, setting, curriculum_area, diagnosis, organism, summary, learning_points, reflection")
        .order("case_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async (f: CaseForm) => {
      const { id, ...fields } = f;
      const { error } = id ? await supabase.from("cases").update(fields).eq("id", id) : await supabase.from("cases").insert(fields);
      if (error) throw error;
    },
    onSuccess: () => {
      setForm(null);
      toast.success("Case saved");
      done();
    },
    onError: () => toast.error("The case could not be saved. Please try again."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cases").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Case deleted");
      done();
    },
    onError: () => toast.error("The case could not be deleted."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (form && form.title.trim()) save.mutate({ ...form, title: form.title.trim() });
  }
  const up = (patch: Partial<CaseForm>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const shown = (cases.data ?? []).filter((c) => area === "All areas" || c.curriculum_area === area);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button onClick={() => setForm(emptyCase())}>
          <Plus /> Log a case
        </Button>
        <div className="w-64 max-w-full">
          <Label htmlFor="case-filter" className="sr-only">Filter by curriculum area</Label>
          <Picker id="case-filter" value={area} onChange={setArea} options={["All areas", ...CURRICULUM_AREAS]} />
        </div>
        <p className="text-sm text-muted-foreground">{shown.length} {shown.length === 1 ? "case" : "cases"}</p>
      </div>

      {cases.isLoading ? <p role="status" className="text-muted-foreground">Loading your cases…</p> : null}
      {cases.isError ? <p className="text-muted-foreground">Your cases could not be loaded. Reload the page to try again.</p> : null}
      {cases.data && shown.length === 0 ? (
        <p className="max-w-prose text-muted-foreground">{cases.data.length === 0 ? "No cases yet. Log the next interesting patient you see — what it was, what you learned, what you would do differently." : "No cases in this area yet."}</p>
      ) : null}

      <div className="space-y-6">
        {shown.map((c) => (
          <article key={c.id} className="border-t border-foreground pt-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
              <div className="min-w-0">
                <p className="eyebrow text-muted-foreground">
                  {shortDate(c.case_date)} · {c.setting} · <span className="text-primary">{c.curriculum_area}</span>
                </p>
                <h3 className="mt-1 text-2xl font-medium leading-snug">{c.title}</h3>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" aria-label={`Edit ${c.title}`} onClick={() => setForm({ ...c })}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${c.title}`} onClick={() => { if (window.confirm("Delete this case?")) remove.mutate(c.id); }}>
                  <Trash2 />
                </Button>
              </div>
            </div>
            {c.diagnosis || c.organism ? (
              <p className="mt-2 text-sm">
                {c.diagnosis ? <span className="font-medium">{c.diagnosis}</span> : null}
                {c.diagnosis && c.organism ? " · " : null}
                {c.organism ? <em>{c.organism}</em> : null}
              </p>
            ) : null}
            {c.summary ? <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed text-foreground/85">{c.summary}</p> : null}
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {c.learning_points ? (
                <div className="rounded-md bg-accent p-4">
                  <h4 className="eyebrow text-primary">Learning points</h4>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{c.learning_points}</p>
                </div>
              ) : null}
              {c.reflection ? (
                <div className="rounded-md bg-secondary p-4">
                  <h4 className="eyebrow text-muted-foreground">Reflection</h4>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{c.reflection}</p>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{form?.id ? "Edit case" : "Log a case"}</DialogTitle>
            <DialogDescription>Keep it anonymous: no names, dates of birth, hospital numbers or anything else that could identify the patient.</DialogDescription>
          </DialogHeader>
          {form ? (
            <form onSubmit={submit} className="grid gap-4">
              <Field id="case-title" label="Title">
                <Input id="case-title" required maxLength={160} placeholder="e.g. MSSA bacteraemia with vertebral discitis" value={form.title} onChange={(e) => up({ title: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field id="case-date" label="Date">
                  <Input id="case-date" type="date" required value={form.case_date} onChange={(e) => up({ case_date: e.target.value })} />
                </Field>
                <Field id="case-setting" label="Setting">
                  <Picker id="case-setting" value={form.setting} onChange={(v) => up({ setting: v })} options={CASE_SETTINGS} />
                </Field>
                <Field id="case-area" label="Curriculum area">
                  <Picker id="case-area" value={form.curriculum_area} onChange={(v) => up({ curriculum_area: v })} options={CURRICULUM_AREAS} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="case-diagnosis" label="Diagnosis">
                  <Input id="case-diagnosis" maxLength={160} value={form.diagnosis} onChange={(e) => up({ diagnosis: e.target.value })} />
                </Field>
                <Field id="case-organism" label="Organism">
                  <Input id="case-organism" maxLength={160} value={form.organism} onChange={(e) => up({ organism: e.target.value })} />
                </Field>
              </div>
              <Field id="case-summary" label="Case summary">
                <Textarea id="case-summary" className="min-h-24" value={form.summary} onChange={(e) => up({ summary: e.target.value })} />
              </Field>
              <Field id="case-learning" label="Learning points">
                <Textarea id="case-learning" value={form.learning_points} onChange={(e) => up({ learning_points: e.target.value })} />
              </Field>
              <Field id="case-reflection" label="Reflection">
                <Textarea id="case-reflection" value={form.reflection} onChange={(e) => up({ reflection: e.target.value })} />
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Save case"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Achievements() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<AchievementForm | null>(null);
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: ["achievements"] });
    void queryClient.invalidateQueries({ queryKey: ["journal-stats"] });
  };

  const list = useQuery({
    queryKey: ["achievements"],
    queryFn: async () => {
      const { data, error } = await supabase.from("achievements").select("id, achieved_on, kind, title, details").order("achieved_on", { ascending: false }).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async (f: AchievementForm) => {
      const { id, ...fields } = f;
      const { error } = id ? await supabase.from("achievements").update(fields).eq("id", id) : await supabase.from("achievements").insert(fields);
      if (error) throw error;
    },
    onSuccess: () => {
      setForm(null);
      toast.success("Achievement saved");
      done();
    },
    onError: () => toast.error("The achievement could not be saved. Please try again."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("achievements").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Achievement deleted");
      done();
    },
    onError: () => toast.error("The achievement could not be deleted."),
  });

  const up = (patch: Partial<AchievementForm>) => setForm((f) => (f ? { ...f, ...patch } : f));

  return (
    <div>
      <div className="mb-6">
        <Button onClick={() => setForm(emptyAchievement())}>
          <Plus /> Add an achievement
        </Button>
      </div>
      {list.isLoading ? <p role="status" className="text-muted-foreground">Loading your achievements…</p> : null}
      {list.isError ? <p className="text-muted-foreground">Your achievements could not be loaded. Reload the page to try again.</p> : null}
      {list.data?.length === 0 ? <p className="max-w-prose text-muted-foreground">Nothing recorded yet. Add assessments, exams, courses, teaching, audits and publications as they happen.</p> : null}

      <ul>
        {(list.data ?? []).map((a) => (
          <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-border py-4 first:border-foreground">
            <div className="min-w-0">
              <p className="eyebrow text-muted-foreground">
                {shortDate(a.achieved_on)} · <span className="text-primary">{a.kind}</span>
              </p>
              <h3 className="mt-1 text-xl font-medium leading-snug">{a.title}</h3>
              {a.details ? <p className="mt-1 max-w-prose whitespace-pre-line text-sm leading-relaxed text-foreground/85">{a.details}</p> : null}
            </div>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="icon" aria-label={`Edit ${a.title}`} onClick={() => setForm({ ...a })}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Delete ${a.title}`} onClick={() => { if (window.confirm("Delete this achievement?")) remove.mutate(a.id); }}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{form?.id ? "Edit achievement" : "Add an achievement"}</DialogTitle>
            <DialogDescription>Record it while the details are fresh.</DialogDescription>
          </DialogHeader>
          {form ? (
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (form.title.trim()) save.mutate({ ...form, title: form.title.trim() });
              }}
            >
              <Field id="ach-title" label="Title">
                <Input id="ach-title" required maxLength={160} placeholder="e.g. Passed CICE" value={form.title} onChange={(e) => up({ title: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="ach-date" label="Date">
                  <Input id="ach-date" type="date" required value={form.achieved_on} onChange={(e) => up({ achieved_on: e.target.value })} />
                </Field>
                <Field id="ach-kind" label="Type">
                  <Picker id="ach-kind" value={form.kind} onChange={(v) => up({ kind: v })} options={ACHIEVEMENT_KINDS} />
                </Field>
              </div>
              <Field id="ach-details" label="Details">
                <Textarea id="ach-details" value={form.details} onChange={(e) => up({ details: e.target.value })} />
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Save achievement"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function JournalPage() {
  return (
    <div>
      <PageHeader eyebrow="Private to you" title="Training journal" />
      <Tabs defaultValue="cases">
        <TabsList>
          <TabsTrigger value="cases">Cases</TabsTrigger>
          <TabsTrigger value="achievements">Achievements</TabsTrigger>
        </TabsList>
        <TabsContent value="cases" className="mt-8">
          <Cases />
        </TabsContent>
        <TabsContent value="achievements" className="mt-8">
          <Achievements />
        </TabsContent>
      </Tabs>
    </div>
  );
}
