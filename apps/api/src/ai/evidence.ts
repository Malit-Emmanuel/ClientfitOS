/** Picks the approved evidence cards that best match a question (simple keyword overlap). */
export interface EvidenceCard {
  id: string;
  title: string | null;
  content: string;
  sectionRef: string | null;
  sourceTitle: string;
  publisher: string;
  version: string;
}

const STOP = new Set(
  "a an and are as at be by can do does for from how i in is it me my of on or should the to what when which who why will with you your".split(" "),
);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ing|s)$/, ""));
}

export function rankEvidence(question: string, cards: EvidenceCard[], limit = 4, minScore = 1): EvidenceCard[] {
  const q = new Set(tokens(question));
  return cards
    .map((c) => {
      const words = new Set(tokens(`${c.title ?? ""} ${c.content}`));
      let score = 0;
      for (const w of q) if (words.has(w)) score += 1;
      return { c, score };
    })
    .filter((x) => x.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.c);
}
