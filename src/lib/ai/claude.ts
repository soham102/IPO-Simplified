import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { Ipo } from "@/lib/types";
import {
  aiOutputSchema,
  buildFactPack,
  buildUserMessage,
  deterministicExplanation,
  SYSTEM_PROMPT,
  validateAiOutput,
  type AiOutput,
  type Explanation,
  type Topic,
} from "./explain-core";
import { GroqError, groqConfigured, groqGenerate } from "./groq";

const anthropicConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);
/** True when any AI provider is configured (Anthropic is preferred, then Groq). */
export const aiConfigured = () => anthropicConfigured() || groqConfigured();
const MODEL = () => process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 }));

/** Cache by slug + topic + record review time, so edits to the data invalidate it. */
const cache = new Map<string, { at: number; value: Explanation }>();
const TTL_MS = 6 * 3600 * 1000;

const BUSY = "The AI service is busy right now, so this rule-based explanation is shown instead.";
const FAILED = "The AI explanation could not be generated, so this rule-based explanation is shown instead.";

type Generated = { output: AiOutput | null; model: string };

async function claudeGenerate(system: string, user: string): Promise<Generated> {
  const response = await getClient().beta.messages.parse({
    model: MODEL(),
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(aiOutputSchema) },
    system,
    messages: [{ role: "user", content: user }],
  });
  const ok = response.stop_reason !== "refusal" && response.stop_reason !== "max_tokens" && response.parsed_output;
  return { output: ok ? response.parsed_output : null, model: response.model };
}

/** Returns generated output, or a notice explaining why the fallback is shown. */
async function generate(system: string, user: string): Promise<Generated | { notice: string }> {
  if (anthropicConfigured()) {
    try {
      return await claudeGenerate(system, user);
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) return { notice: BUSY };
      if (err instanceof Anthropic.AuthenticationError) console.error("[ai] authentication failed: check ANTHROPIC_API_KEY");
      else if (err instanceof Anthropic.APIError) console.error(`[ai] API error ${err.status}: ${err.message}`);
      else console.error("[ai] unexpected error", err);
      return { notice: FAILED };
    }
  }
  try {
    return await groqGenerate(system, user);
  } catch (err) {
    if (err instanceof GroqError) {
      if (err.status === 429) return { notice: BUSY };
      if (err.status === 401) console.error("[ai] Groq authentication failed: check GROQ_API_KEY");
      else console.error(`[ai] Groq API error ${err.status}: ${err.message}`);
    } else {
      console.error("[ai] unexpected Groq error", err);
    }
    return { notice: FAILED };
  }
}

/**
 * Explain a topic with the configured AI provider, constrained to the cited
 * fact pack. On any failure the deterministic explanation is returned with a
 * notice; we never show unvalidated model output.
 */
export async function explain(ipo: Ipo, topic: Topic): Promise<Explanation> {
  if (!aiConfigured()) return deterministicExplanation(ipo, topic);

  const key = `${ipo.slug}:${topic}:${ipo.lastReviewed}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const facts = buildFactPack(ipo, topic);
  const result = await generate(SYSTEM_PROMPT, buildUserMessage(ipo, topic, facts));
  if ("notice" in result) return deterministicExplanation(ipo, topic, result.notice);

  const out = result.output;
  if (!out) {
    return deterministicExplanation(ipo, topic, "The AI explanation was unavailable, so this rule-based explanation is shown instead.");
  }
  const checked = validateAiOutput(out, facts);
  if (!checked.ok) {
    return deterministicExplanation(ipo, topic, "The AI explanation did not meet our accuracy rules, so this rule-based explanation is shown instead.");
  }
  const value: Explanation = {
    mode: "ai",
    topic,
    model: result.model,
    generatedAt: new Date().toISOString(),
    summary: out.summary,
    facts: checked.facts,
    interpretations: checked.interpretations,
    unknowns: out.unknowns,
  };
  cache.set(key, { at: Date.now(), value });
  return value;
}
