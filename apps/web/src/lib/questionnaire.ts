/**
 * Digital questionnaire content (PAR-Q+ engine).
 * The wording is loaded by the owner from their licensed copy and locked; this file only
 * defines the structure and the decision logic, never the questions themselves.
 */
import { GENERAL_QUESTIONS, parqOutcome, type ParqOutcome } from "./parq";

export interface QItem {
  id: string;
  text: string;
}
export interface QSection {
  id: string; // s1..s10
  condition: string; // "Do you have <condition>?" as printed
  questions: QItem[]; // s1a, s1b, ...
}
export interface QuestionnaireContent {
  general: QItem[]; // q1..q7
  sections: QSection[];
  conditionsPrompt: string;
  declaration: string;
  resultCleared: string;
  resultFollowUp: string;
  resultRefer: string;
}

export function emptyContent(): QuestionnaireContent {
  return {
    general: Array.from({ length: GENERAL_QUESTIONS }, (_, i) => ({ id: `q${i + 1}`, text: "" })),
    sections: Array.from({ length: 10 }, (_, i) => ({ id: `s${i + 1}`, condition: "", questions: [] })),
    conditionsPrompt: "",
    declaration: "",
    resultCleared: "",
    resultFollowUp: "",
    resultRefer: "",
  };
}

/** Builds content from the owner's editor fields. Sub-questions: one per line. */
export function contentFromFields(get: (name: string) => string): QuestionnaireContent {
  const general = Array.from({ length: GENERAL_QUESTIONS }, (_, i) => ({ id: `q${i + 1}`, text: get(`q${i + 1}`).trim() }));
  const sections: QSection[] = [];
  for (let i = 1; i <= 10; i++) {
    const condition = get(`s${i}_condition`).trim();
    const lines = get(`s${i}_questions`).split("\n").map((l) => l.trim()).filter(Boolean);
    if (!condition && lines.length === 0) continue;
    sections.push({
      id: `s${i}`,
      condition,
      questions: lines.map((text, j) => ({ id: `s${i}${String.fromCharCode(97 + j)}`, text })),
    });
  }
  return {
    general,
    sections,
    conditionsPrompt: get("conditionsPrompt").trim(),
    declaration: get("declaration").trim(),
    resultCleared: get("resultCleared").trim(),
    resultFollowUp: get("resultFollowUp").trim(),
    resultRefer: get("resultRefer").trim(),
  };
}

/** Problems that stop a version from being locked. */
export function validateContent(c: QuestionnaireContent): string[] {
  const problems: string[] = [];
  c.general.forEach((q, i) => !q.text && problems.push(`General question ${i + 1} is empty.`));
  if (c.sections.length === 0) problems.push("Add the follow-up sections from pages 2–3.");
  c.sections.forEach((s) => {
    if (!s.condition) problems.push(`Section ${s.id.slice(1)} has no condition question.`);
    if (s.questions.length === 0) problems.push(`Section ${s.id.slice(1)} has no follow-up questions.`);
  });
  if (!c.declaration) problems.push("Add the participant declaration.");
  if (!c.resultCleared || !c.resultRefer) problems.push("Add the result wording for 'cleared' and 'refer'.");
  return problems;
}

export interface DigitalAnswers {
  general: Record<string, boolean>;
  conditionsPresent: Record<string, boolean>; // s1..: does the condition apply?
  items: Record<string, boolean>; // s1a..: follow-up answers
}

/** Applies the form's own branching to digital answers. */
export function digitalOutcome(c: QuestionnaireContent, a: DigitalAnswers): { outcome: ParqOutcome; followUp: Record<string, boolean>; complete: boolean } {
  const anyGeneralYes = c.general.some((q) => a.general[q.id] === true);
  const followUp: Record<string, boolean> = {};
  let complete = c.general.every((q) => typeof a.general[q.id] === "boolean");
  if (anyGeneralYes) {
    for (const s of c.sections) {
      const present = a.conditionsPresent[s.id];
      if (typeof present !== "boolean") {
        complete = false;
        continue;
      }
      if (!present) {
        followUp[s.id] = false;
        continue;
      }
      const answers = s.questions.map((q) => a.items[q.id]);
      if (answers.some((v) => typeof v !== "boolean")) complete = false;
      followUp[s.id] = answers.some((v) => v === true);
    }
  }
  const outcome = complete ? parqOutcome({ general: a.general, followUp, followUpCompleted: anyGeneralYes }) : "pending";
  return { outcome, followUp, complete };
}
