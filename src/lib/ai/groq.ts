import "server-only";
import { z } from "zod";
import { aiOutputSchema, type AiOutput } from "./explain-core";

export const groqConfigured = () => Boolean(process.env.GROQ_API_KEY);
const MODEL = () => process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export class GroqError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const outputJsonSchema = z.toJSONSchema(aiOutputSchema);

/**
 * Ask Groq (OpenAI-compatible chat API) for an explanation in the AI output
 * contract. Returns null when the reply is truncated or doesn't match the
 * schema; throws GroqError for HTTP failures.
 */
export async function groqGenerate(system: string, user: string): Promise<{ output: AiOutput | null; model: string }> {
  const model = MODEL();
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model,
      max_completion_tokens: 4000,
      temperature: 0.2,
      response_format: { type: "json_schema", json_schema: { name: "explanation", schema: outputJsonSchema } },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new GroqError(res.status, detail.slice(0, 500));
  }

  const json = (await res.json()) as { model?: string; choices?: { finish_reason?: string; message?: { content?: string | null } }[] };
  const choice = json.choices?.[0];
  const usedModel = json.model ?? model;
  if (!choice?.message?.content || choice.finish_reason === "length") return { output: null, model: usedModel };

  let raw: unknown;
  try {
    raw = JSON.parse(choice.message.content);
  } catch {
    return { output: null, model: usedModel };
  }
  const parsed = aiOutputSchema.safeParse(raw);
  return { output: parsed.success ? parsed.data : null, model: usedModel };
}
