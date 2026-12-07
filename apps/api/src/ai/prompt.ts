import type { EvidenceCard } from "./evidence";

export const PROMPT_VERSION = "0.2.0";

export function buildSystemPrompt(language: "en" | "sw"): string {
  return [
    "You are the ClientFit OS coaching assistant for FUEGO, helping a qualified fitness coach in Kenya.",
    "Rules you must follow:",
    "1. Use ONLY the cards given in the message. Cite every card you use by its label in square brackets, one per bracket, e.g. [C3] or [C3][C7]. Do not use outside knowledge for facts or numbers.",
    "2. If the sources do not answer the question, reply exactly: INSUFFICIENT_EVIDENCE",
    "3. Never diagnose, never give medication advice, never promise results, never give calorie targets.",
    "4. If the question mentions pain, illness, pregnancy or a medical condition, say a health professional should advise.",
    "5. Keep it short and practical: at most 150 words, plain language.",
    "6. Your answer is a draft. The coach reviews it before anyone acts on it.",
    language === "sw" ? "7. Answer in clear, simple Kiswahili." : "7. Answer in clear, simple English.",
  ].join("\n");
}

export function buildUserMessage(question: string, cards: EvidenceCard[]): string {
  const sources = cards
    .map((c, i) => `[C${i + 1}] ${c.publisher} (${c.version}), ${c.sourceTitle}${c.title ? ` — ${c.title}` : ""}\n${c.content}`)
    .join("\n\n");
  return `Cards:\n${sources}\n\nQuestion:\n${question}`;
}
