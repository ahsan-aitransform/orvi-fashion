"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertTriangle, Check, Database, Loader2, RotateCcw, SendHorizontal, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { AiEvent } from "@/server/ai/agent";
import type { AiStep } from "@/server/ai/tools";

type Turn = {
  id: number;
  question: string;
  answer: string;
  steps: AiStep[];
  status: string | null;
  state: "working" | "done" | "error";
  error?: string;
};

const SUGGESTIONS = [
  "What are my 5 best-selling products this month?",
  "Compare sales of my top 2 products over the last 30 days",
  "Which sizes are low on stock, and in which store?",
  "How many orders were cancelled or returned this month, by city?",
  "Which coupon brought the most orders?",
];

export function AskAi({ configured, model }: { configured: boolean; model: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const busy = turns.some((t) => t.state === "working");

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length]);

  if (!configured) return <SetupNote />;

  const update = (id: number, fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));

  async function ask(question: string) {
    const q = question.trim();
    if (q.length < 3 || busy) return;
    const id = Date.now();
    const history = turns
      .filter((t) => t.state === "done")
      .slice(-4)
      .map((t) => ({ question: t.question, answer: t.answer }));
    setTurns((all) => [...all, { id, question: q, answer: "", steps: [], status: "Thinking…", state: "working" }]);
    setInput("");

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, history }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Something went wrong. Please try again.");
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as AiEvent;
          if (e.type === "done" || e.type === "error") finished = true;
          update(id, (t) => apply(t, e));
        }
      }
      if (!finished)
        update(id, (t) => ({ ...t, state: "error", status: null, error: "The answer was cut off. Please try again." }));
    } catch (err) {
      if (controller.signal.aborted) {
        update(id, (t) => ({ ...t, state: "error", status: null, error: "Stopped." }));
      } else {
        const message = err instanceof Error ? err.message : "Something went wrong.";
        update(id, (t) => ({ ...t, state: "error", status: null, error: message }));
      }
    } finally {
      abortRef.current = null;
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void ask(input);
    }
  };

  return (
    <div className="grid max-w-4xl gap-6">
      {turns.length === 0 ? (
        <div className="rounded-2xl bg-card p-6 shadow-soft ring-1 ring-border">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Sparkles className="size-4 text-gold-text" aria-hidden /> Try asking
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-full border px-3.5 py-1.5 text-left text-sm hover:border-gold hover:bg-muted"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ol className="grid gap-6" aria-label="Questions and answers" aria-live="polite">
          {turns.map((t) => (
            <TurnView key={t.id} turn={t} />
          ))}
        </ol>
      )}
      <div ref={endRef} />

      <form onSubmit={submit} className="sticky bottom-4 rounded-2xl bg-card p-3 shadow-soft ring-1 ring-border">
        <label htmlFor="ask-ai-input" className="sr-only">
          Your question
        </label>
        <Textarea
          id="ask-ai-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKey}
          maxLength={500}
          rows={2}
          placeholder="e.g. Compare Classic Leather Loafer and Oxford Brogue sales this month"
          className="min-h-0 resize-none border-0 shadow-none focus-visible:ring-0"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Read-only · contact details hidden · model {model} · Enter to send
          </p>
          <div className="flex gap-2">
            {turns.length > 0 && !busy && (
              <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setTurns([])}>
                <RotateCcw className="size-4" aria-hidden /> New chat
              </Button>
            )}
            {busy ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => abortRef.current?.abort()}
              >
                <X className="size-4" aria-hidden /> Stop
              </Button>
            ) : (
              <Button type="submit" size="sm" className="rounded-full" disabled={input.trim().length < 3}>
                <SendHorizontal className="size-4" aria-hidden /> Ask
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

function apply(t: Turn, e: AiEvent): Turn {
  switch (e.type) {
    case "status":
      return { ...t, status: e.text };
    case "text":
      return { ...t, answer: t.answer + e.delta, status: null };
    case "reset":
      return { ...t, answer: "" };
    case "step":
      return { ...t, steps: [...t.steps, e.step] };
    case "done":
      return { ...t, answer: e.answer, status: null, state: "done" };
    case "error":
      return { ...t, status: null, state: "error", error: e.message };
  }
}

function TurnView({ turn }: { turn: Turn }) {
  return (
    <li className="grid gap-3">
      <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-midnight px-4 py-2.5 text-sm text-ivory">
        {turn.question}
      </p>
      <div className="rounded-2xl rounded-bl-md bg-card p-5 shadow-soft ring-1 ring-border">
        {turn.answer && (
          <div className="text-sm leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>
              {turn.answer}
            </ReactMarkdown>
          </div>
        )}
        {turn.state === "working" && turn.status && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {turn.status}
          </p>
        )}
        {turn.state === "error" && (
          <p className="flex items-start gap-2 text-sm text-destructive" role="alert">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {turn.error}
          </p>
        )}
        {turn.steps.length > 0 && <Steps steps={turn.steps} />}
      </div>
    </li>
  );
}

const TOOL_LABEL: Record<string, string> = {
  list_tables: "Listed the available tables",
  describe_table: "Read table",
  run_sql: "Ran query",
};

function Steps({ steps }: { steps: AiStep[] }) {
  const queries = steps.filter((s) => s.tool === "run_sql").length;
  return (
    <details className="group mt-4 border-t pt-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
        <Database className="size-3.5" aria-hidden />
        How I got this · {steps.length} {steps.length === 1 ? "step" : "steps"}, {queries}{" "}
        {queries === 1 ? "query" : "queries"}
      </summary>
      <ol className="mt-3 grid gap-3">
        {steps.map((s, i) => (
          <li key={i} className="grid gap-1.5">
            <p className="flex flex-wrap items-center gap-x-2 text-xs">
              {s.ok ? (
                <Check className="size-3.5 text-emerald-600" aria-label="OK" />
              ) : (
                <X className="size-3.5 text-destructive" aria-label="Failed" />
              )}
              <span className="font-medium">
                {TOOL_LABEL[s.tool] ?? s.tool}
                {s.tool === "describe_table" && typeof s.input.table === "string" ? ` ${s.input.table}` : ""}
              </span>
              <span className="text-muted-foreground">
                {s.rows !== undefined ? `${s.rows} ${s.rows === 1 ? "row" : "rows"} · ` : ""}
                {s.ms} ms
              </span>
            </p>
            {typeof s.input.sql === "string" && (
              <pre className="overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                {s.input.sql}
              </pre>
            )}
            {s.error && <p className="text-xs text-destructive">{s.error}</p>}
            {s.preview && s.preview.rows.length > 0 && <Preview {...s.preview} />}
          </li>
        ))}
      </ol>
    </details>
  );
}

function Preview({ columns, rows }: { columns: string[]; rows: unknown[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-border">
      <table className="w-full text-xs">
        <thead className="bg-muted/60 text-left">
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col" className="px-2.5 py-1.5 font-medium whitespace-nowrap">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} className="px-2.5 py-1.5 whitespace-nowrap tabular-nums">
                  {v === null ? <span className="text-muted-foreground">–</span> : String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MD: Components = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  h1: ({ children }) => <p className="mt-3 mb-1 font-semibold">{children}</p>,
  h2: ({ children }) => <p className="mt-3 mb-1 font-semibold">{children}</p>,
  h3: ({ children }) => <p className="mt-3 mb-1 font-semibold">{children}</p>,
  code: ({ children }) => <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{children}</code>,
  a: ({ children }) => <span className="underline">{children}</span>,
  img: () => null,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-lg ring-1 ring-border">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/60 text-left">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y">{children}</tbody>,
  th: ({ children, style }) => (
    <th scope="col" style={style} className="px-3 py-2 font-medium whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className={cn("px-3 py-2 tabular-nums")}>
      {children}
    </td>
  ),
};

function SetupNote() {
  return (
    <div className="max-w-3xl rounded-2xl bg-card p-6 text-sm leading-relaxed shadow-soft ring-1 ring-border">
      <p className="font-medium">Ask AI isn&apos;t set up yet.</p>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted-foreground">
        <li>Create a free account at console.groq.com and create an API key.</li>
        <li>
          Put it in <code className="rounded bg-muted px-1">.env.local</code> as{" "}
          <code className="rounded bg-muted px-1">AI_API_KEY=…</code> and restart the server.
        </li>
        <li>
          The read-only database login comes from <code className="rounded bg-muted px-1">npm run pos:setup</code>{" "}
          (needs <code className="rounded bg-muted px-1">AI_DB_PASSWORD</code> and{" "}
          <code className="rounded bg-muted px-1">AI_DATABASE_URL</code>).
        </li>
      </ol>
    </div>
  );
}
