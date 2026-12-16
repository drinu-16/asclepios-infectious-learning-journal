import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/news-item";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { CURRICULUM_AREAS } from "@/lib/curriculum";
import { shortDate } from "@/lib/format";
import { askMentor, generateQuestions, submitAnswer } from "@/lib/mentor.functions";
import type { AnswerResult, IssuedQuestion } from "@/lib/mentor-schemas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/questions")({
  head: () => ({ meta: [{ title: "Questions — Asclepios" }, { name: "description", content: "Practice questions for infectious diseases training and a mentor to ask." }] }),
  component: QuestionsPage,
});

function Practice() {
  const queryClient = useQueryClient();
  const generate = useServerFn(generateQuestions);
  const submit = useServerFn(submitAnswer);
  const [topic, setTopic] = useState<string>(CURRICULUM_AREAS[0]);
  const [focus, setFocus] = useState("");
  const [questions, setQuestions] = useState<IssuedQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [answer, setAnswer] = useState<AnswerResult | null>(null);
  const [score, setScore] = useState(0);

  const start = useMutation({
    mutationFn: () => generate({ data: { topic, focus } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setQuestions(res.data);
      setIndex(0);
      setPicked(null);
      setAnswer(null);
      setScore(0);
    },
    onError: () => toast.error("The questions could not be prepared. Please try again."),
  });

  const record = useMutation({
    mutationFn: (input: { questionId: string; selectedIndex: number }) => submit({ data: input }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setPicked(res.data.selected_index);
      setAnswer(res.data);
      if (res.data.is_correct) setScore((s) => s + 1);
      void queryClient.invalidateQueries({ queryKey: ["journal-stats"] });
    },
    onError: () => toast.error("Your answer could not be saved. Please try again."),
  });

  const q = questions[index];
  const finished = questions.length > 0 && index >= questions.length;

  function choose(i: number) {
    if (!q || picked !== null || record.isPending) return;
    record.mutate({ questionId: q.id, selectedIndex: i });
  }

  if (start.isPending) {
    return <p role="status" className="text-muted-foreground">Your mentor is writing five questions on {topic.toLowerCase()}. This takes up to a minute.</p>;
  }

  if (finished) {
    return (
      <div>
        <p className="eyebrow text-muted-foreground">{topic}</p>
        <p className="mt-2 font-display text-5xl">
          {score} of {questions.length}
        </p>
        <p className="mt-2 text-muted-foreground">Your answers are saved to your record.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => start.mutate()}>Another five on this topic</Button>
          <Button variant="outline" onClick={() => setQuestions([])}>
            Choose a different topic
          </Button>
        </div>
      </div>
    );
  }

  if (q) {
    return (
      <div className="max-w-3xl">
        <p className="eyebrow text-muted-foreground">
          {topic} · Question {index + 1} of {questions.length}
        </p>
        <p className="mt-3 text-lg leading-relaxed">{q.stem}</p>
        <ol className="mt-5 space-y-2">
          {q.options.map((o, i) => {
            const isAnswer = i === answer?.answer_index;
            const revealed = picked !== null;
            return (
              <li key={o}>
                <button
                  type="button"
                  disabled={revealed || record.isPending}
                  onClick={() => choose(i)}
                  className={cn(
                    "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-md border bg-card px-4 py-3 text-left transition-colors",
                    !revealed && "border-border hover:border-primary hover:bg-accent",
                    revealed && isAnswer && "border-primary bg-accent",
                    revealed && !isAnswer && picked === i && "border-alert bg-alert-soft",
                    revealed && !isAnswer && picked !== i && "border-border opacity-60",
                  )}
                >
                  <span className="font-mono text-sm text-muted-foreground">{String.fromCharCode(65 + i)}</span>
                  <span>{o}</span>
                  {revealed && isAnswer ? <Check className="size-5 text-primary" aria-label="Correct answer" /> : null}
                  {revealed && !isAnswer && picked === i ? <X className="size-5 text-alert" aria-label="Your answer, incorrect" /> : null}
                </button>
              </li>
            );
          })}
        </ol>
        {record.isPending ? <p role="status" className="mt-4 text-muted-foreground">Checking and saving your answer…</p> : null}
        {picked !== null && answer ? (
          <div className="mt-6 border-l-2 border-highlight pl-4" role="status">
            <p className="font-display text-2xl">{answer.is_correct ? "Correct." : "Not quite."}</p>
            <p className="mt-2 leading-relaxed text-foreground/85">{answer.explanation}</p>
            <p className="mt-2 text-sm text-muted-foreground">Reference: {answer.reference}</p>
            <Button className="mt-4" onClick={() => { setIndex(index + 1); setPicked(null); setAnswer(null); }}>
              {index + 1 < questions.length ? "Next question" : "See your score"}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="max-w-xl space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start.mutate();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="practice-topic">Curriculum area</Label>
        <Select value={topic} onValueChange={setTopic}>
          <SelectTrigger id="practice-topic" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CURRICULUM_AREAS.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="practice-focus">Narrow it down (optional)</Label>
        <Input id="practice-focus" className="bg-card" placeholder="e.g. duration of therapy, prosthetic valves" maxLength={200} value={focus} onChange={(e) => setFocus(e.target.value)} />
      </div>
      <Button type="submit">Start five questions</Button>
    </form>
  );
}

function Ask() {
  const queryClient = useQueryClient();
  const ask = useServerFn(askMentor);
  const [question, setQuestion] = useState("");

  const history = useQuery({
    queryKey: ["mentor-answers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mentor_answers").select("id, question, answer, created_at").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });

  const send = useMutation({
    mutationFn: (q: string) => ask({ data: { question: q } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setQuestion("");
      void queryClient.invalidateQueries({ queryKey: ["mentor-answers"] });
    },
    onError: () => toast.error("The mentor could not answer just now. Please try again."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("mentor_answers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["mentor-answers"] }),
    onError: () => toast.error("That could not be deleted."),
  });

  return (
    <div className="max-w-3xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim().length >= 5) send.mutate(question.trim());
        }}
      >
        <Label htmlFor="mentor-question">Ask your mentor</Label>
        <Textarea
          id="mentor-question"
          className="mt-2 min-h-28 bg-card"
          placeholder="e.g. When would you step down to oral therapy in Staph aureus bacteraemia, and what do the UK and IDSA guidelines say?"
          maxLength={1500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={send.isPending || question.trim().length < 5}>
            {send.isPending ? "Thinking…" : "Ask"}
          </Button>
          <p className="text-xs text-muted-foreground">Leave out anything that could identify a patient.</p>
        </div>
      </form>
      {send.isPending ? <p role="status" className="mt-6 text-muted-foreground">Your mentor is writing an answer. This takes up to a minute.</p> : null}

      <div className="mt-10 space-y-8">
        {(history.data ?? []).map((a) => (
          <article key={a.id} className="border-t border-foreground pt-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
              <div>
                <p className="eyebrow text-muted-foreground">{shortDate(a.created_at)}</p>
                <h2 className="mt-1 text-2xl font-medium leading-snug">{a.question}</h2>
              </div>
              <Button variant="ghost" size="icon" aria-label="Delete this answer" onClick={() => remove.mutate(a.id)}>
                <Trash2 />
              </Button>
            </div>
            <div className="mentor-prose mt-3">
              <ReactMarkdown>{a.answer}</ReactMarkdown>
            </div>
          </article>
        ))}
        {history.data?.length === 0 ? <p className="text-muted-foreground">Answers you ask for are kept here.</p> : null}
      </div>
    </div>
  );
}

function QuestionsPage() {
  return (
    <div>
      <PageHeader eyebrow="Test yourself, or ask" title="Questions" />
      <Tabs defaultValue="practice">
        <TabsList>
          <TabsTrigger value="practice">Practice questions</TabsTrigger>
          <TabsTrigger value="ask">Ask the mentor</TabsTrigger>
        </TabsList>
        <TabsContent value="practice" className="mt-8">
          <Practice />
        </TabsContent>
        <TabsContent value="ask" className="mt-8">
          <Ask />
        </TabsContent>
      </Tabs>
      <p className="mt-12 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        Questions and answers are written by your AI mentor for teaching. Check recommendations against the named guidance before relying on them.
      </p>
    </div>
  );
}
