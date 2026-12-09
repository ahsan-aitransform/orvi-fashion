import { z } from "zod";
import { db } from "@/db";
import { aiQueries } from "@/db/schema";
import { AuthError, assertRole } from "@/lib/auth/session";
import { type AiEvent, aiConfigured, aiModel, askAi } from "@/server/ai/agent";
import type { AiStep } from "@/server/ai/tools";
import { rateLimit } from "@/server/rate-limit";

const bodySchema = z.object({
  question: z.string().trim().min(3).max(500),
  history: z
    .array(z.object({ question: z.string().max(500), answer: z.string().max(4000) }))
    .max(4)
    .default([]),
});

const json = (status: number, error: string) => Response.json({ error }, { status });

/**
 * POST { question, history } → NDJSON stream of AiEvent lines (admins only).
 * Every question is logged in web.ai_queries with the tool calls it made.
 */
export async function POST(req: Request) {
  let user;
  try {
    user = await assertRole("admin");
  } catch (e) {
    if (e instanceof AuthError) return json(403, "Admins only.");
    throw e;
  }
  if (!aiConfigured()) return json(503, "Ask AI is not set up: add AI_API_KEY to .env.local.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, "Please type a question (3–500 characters).");

  const limit = await rateLimit("ask-ai", user.id, { limit: 30, windowSec: 3600 });
  if (!limit.ok) {
    return json(429, `You've asked 30 questions this hour. Try again in ${Math.ceil(limit.retryAfterSec / 60)} min.`);
  }

  const { question, history } = parsed.data;
  const started = Date.now();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const steps: AiStep[] = [];
      let last: AiEvent | undefined;
      const send = (e: AiEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
        } catch {
          // client went away
        }
      };
      for await (const event of askAi(question, history, req.signal)) {
        if (event.type === "step") steps.push(event.step);
        last = event;
        send(event);
      }
      await db
        .insert(aiQueries)
        .values({
          userId: user.id,
          question,
          answer: last?.type === "done" ? last.answer : null,
          // The log keeps what ran, not the rows it returned.
          steps: steps.map((s) => ({ tool: s.tool, input: s.input, ok: s.ok, rows: s.rows, ms: s.ms, error: s.error })),
          status: last?.type === "done" ? "ok" : last?.type === "error" ? last.code : "aborted",
          error: last?.type === "error" ? last.message : null,
          model: aiModel(),
          tokens: last?.type === "done" ? last.tokens : null,
          ms: Date.now() - started,
        })
        .catch((e) => console.error("[ask-ai] log failed", e));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
