import { postCheck, preCheck, RULES_VERSION, safeResponse } from "@clientfit/safety";
import { rankEvidence, type EvidenceCard } from "./evidence";
import { buildSystemPrompt, buildUserMessage, PROMPT_VERSION } from "./prompt";
import type { AiProvider } from "./provider";

export type AskStatus = "safety_response" | "no_evidence" | "budget_reached" | "blocked_output" | "draft";

export interface AskInput {
  question: string;
  language: "en" | "sw";
}

export interface AskDeps {
  provider: AiProvider | null;
  loadApprovedEvidence(): Promise<EvidenceCard[]>;
  monthSpendKes(): Promise<number>;
  budgetKes: number;
  priceUsdPerMTok: { input: number; output: number };
  kesPerUsd: number;
}

export interface AskResult {
  status: AskStatus;
  text: string;
  citations: { id: string; label: string }[];
  safety: { pre: ReturnType<typeof preCheck>; post?: ReturnType<typeof postCheck> };
  usage: { inputTokens: number; outputTokens: number; costKes: number };
  model?: string;
  provider?: string;
  /** The model's draft when it was held back, kept for the coach's review only. */
  heldText?: string;
  promptVersion: string;
  rulesVersion: string;
}

const WHOLE_LIBRARY_LIMIT = 60;
const EMPTY_USAGE = { inputTokens: 0, outputTokens: 0, costKes: 0 };

/**
 * The whole AI path, in order (Addendum B §B3):
 * safety pre-check → approved evidence only → budget cap → model → safety post-check → draft for coach review.
 */
export async function ask(input: AskInput, deps: AskDeps): Promise<AskResult> {
  const base = { promptVersion: PROMPT_VERSION, rulesVersion: RULES_VERSION };
  const pre = preCheck(input.question);
  if (pre.action !== "allow") {
    return { ...base, status: "safety_response", text: safeResponse(pre, input.language), citations: [], safety: { pre }, usage: EMPTY_USAGE };
  }

  // A small library goes to the model whole: it matches across English, Kiswahili and Sheng far
  // better than keywords, and it must still cite a card or answer INSUFFICIENT_EVIDENCE.
  const library = await deps.loadApprovedEvidence();
  const cards = library.length <= WHOLE_LIBRARY_LIMIT ? library : rankEvidence(input.question, library, 12);
  if (cards.length === 0) {
    const text =
      input.language === "sw"
        ? "Hakuna chanzo kilichoidhinishwa kinachojibu swali hili bado. Kocha atalijibu."
        : "No approved source answers this yet, so the AI won't guess. The coach will answer it.";
    return { ...base, status: "no_evidence", text, citations: [], safety: { pre }, usage: EMPTY_USAGE };
  }

  if (!deps.provider) throw new Error("AI is switched off: no provider key is set.");
  if ((await deps.monthSpendKes()) >= deps.budgetKes) {
    const text =
      input.language === "sw" ? "Bajeti ya AI ya mwezi huu imefikiwa." : "This month's AI budget has been reached.";
    return { ...base, status: "budget_reached", text, citations: [], safety: { pre }, usage: EMPTY_USAGE };
  }

  const out = await deps.provider.complete({
    system: buildSystemPrompt(input.language),
    user: buildUserMessage(input.question, cards),
    maxTokens: 2000, // headroom: newer models may use part of the budget before writing
  });
  const costUsd =
    (out.inputTokens * deps.priceUsdPerMTok.input + out.outputTokens * deps.priceUsdPerMTok.output) / 1_000_000;
  const usage = { inputTokens: out.inputTokens, outputTokens: out.outputTokens, costKes: Math.round(costUsd * deps.kesPerUsd * 100) / 100 };
  const meta = { model: out.model, provider: deps.provider.name };

  if (out.stopReason === "max_tokens") {
    return { ...base, ...meta, status: "blocked_output", text: "The AI draft was cut off before it finished, so it was held back.", heldText: out.text, citations: [], safety: { pre }, usage };
  }

  if (out.text.includes("INSUFFICIENT_EVIDENCE")) {
    return { ...base, ...meta, status: "no_evidence", text: "The approved sources don't cover this. The coach will answer it.", citations: [], safety: { pre }, usage };
  }

  const post = postCheck(out.text);
  if (!post.ok) {
    return { ...base, ...meta, status: "blocked_output", text: "The AI draft broke a safety rule and was held back for the coach.", heldText: out.text, citations: [], safety: { pre, post }, usage };
  }

  const cited = citedCards(out.text, cards.length);
  const citations = cards
    .map((c, i) => ({ id: c.id, label: `[C${i + 1}] ${c.publisher} ${c.version} — ${c.title ?? c.sectionRef ?? ""}`, cited: cited.has(i + 1) }))
    .filter((c) => c.cited)
    .map(({ id, label }) => ({ id, label }));
  if (citations.length === 0) {
    return { ...base, ...meta, status: "blocked_output", text: "The AI draft cited no approved source, so it was held back.", heldText: out.text, citations: [], safety: { pre, post }, usage };
  }

  return { ...base, ...meta, status: "draft", text: out.text, citations, safety: { pre, post }, usage };
}

/** Card numbers the model cited, accepting [C3], [C3][C7], [C3, C7] and [C3–C5] styles. Out-of-range numbers are ignored. */
export function citedCards(text: string, count: number): Set<number> {
  const found = new Set<number>();
  for (const bracket of text.match(/\[[^\]]*C\d+[^\]]*\]/g) ?? []) {
    const range = bracket.match(/C(\d+)\s*[–-]\s*C?(\d+)/);
    if (range) {
      for (let n = Number(range[1]); n <= Number(range[2]) && n - Number(range[1]) < 20; n++) found.add(n);
    }
    for (const m of bracket.matchAll(/C(\d+)/g)) found.add(Number(m[1]));
  }
  return new Set([...found].filter((n) => n >= 1 && n <= count));
}
