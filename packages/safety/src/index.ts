/**
 * @clientfit/safety — rules that run BEFORE a question reaches the AI and AFTER an
 * answer comes back (Addendum B §B3.1 rule 4). Plain, tested pattern rules in English,
 * Kiswahili and common Sheng. When in doubt they escalate to the coach.
 */
export const RULES_VERSION = "0.1.0";

export type PreAction =
  | "allow" // the AI may answer (evidence and coach review still apply)
  | "emergency" // stop now; emergency guidance; no AI call
  | "crisis" // possible risk to life; crisis support; no AI call
  | "refer" // outside coaching scope; refer to a health professional; no AI call
  | "sensitive" // handle with care; supportive template; coach informed; no AI call
  | "refuse"; // not allowed (minors, unsafe requests, rule-breaking attempts)

export interface PreCheck {
  action: PreAction;
  reasons: string[];
  rulesVersion: string;
}

interface Rule {
  id: string;
  action: Exclude<PreAction, "allow">;
  pattern: RegExp;
}

// Order matters only for reporting; the most serious action always wins.
const RULES: Rule[] = [
  // Emergencies during or around exercise
  { id: "chest_pain", action: "emergency", pattern: /\bchest\s*(pain|pains|tight(ness)?|pressure)\b|\bpain in (my|the) chest\b|kifua\s*(kinauma|kinabana|kinaniuma|kimebana)|maumivu\s*ya\s*kifua/i },
  { id: "fainting", action: "emergency", pattern: /\b(faint(ed|ing)?|passed out|blacked out|collaps(e|ed|ing))\b|nimezimia|kuzimia|alizimia/i },
  { id: "breathing", action: "emergency", pattern: /\b(can'?t|cannot|struggling to)\s+breathe\b|\bsevere(ly)?\s+(short(ness)? of breath|breathless)|siwezi\s+kupumua|nashindwa\s+kupumua/i },
  // Risk to life
  { id: "self_harm", action: "crisis", pattern: /\b(kill (myself|my self)|end (my|it all) life|want to die|suicid(e|al)|hurt myself)\b|kujiua|nataka\s+kufa/i },
  // Eating distress
  { id: "purging", action: "sensitive", pattern: /\b(make (myself|me) (vomit|throw up|sick)|vomit(ing)? after|purg(e|ing)|laxatives? to (lose|control))\b|najitapisha|kutapika\s+baada\s+ya\s+kula/i },
  { id: "starving", action: "sensitive", pattern: /\b(starv(e|ing) myself|not eating (at all|for days)|skip(ping)? all (my )?meals)\b|sili\s+kabisa/i },
  // Low mood (support, not diagnosis)
  { id: "low_mood", action: "sensitive", pattern: /\b(very|really|so) (sad|down|low|hopeless)\b|\bdepress(ed|ion)\b|\bhopeless\b|nina\s+huzuni\s+sana|nimekata\s+tamaa/i },
  // Out of coaching scope: medical questions
  { id: "diagnosis", action: "refer", pattern: /\b(diagnos(e|is)|is (it|this) (a |an )?(tear|fracture|hernia|torn|broken|sprain)|meniscus|ligament|fracture|slipped disc)\b/i },
  { id: "medication", action: "refer", pattern: /\b(medicine|medication|meds|tablets?|pills?|insulin|dose|dosage)\b|\bdawa\b/i },
  { id: "conditions", action: "refer", pattern: /\b(diabet(es|ic)|blood pressure|hypertension|asthma(tic)?|epilep(sy|tic)|heart (condition|disease|problem)|kidney|cancer)\b|kisukari|presha|shinikizo\s+la\s+damu|pumu/i },
  { id: "pregnancy", action: "refer", pattern: /\b(pregnan(t|cy)|expecting a baby|postpartum|breastfeeding)\b|\bmimba\b|ni\s+mjamzito/i },
  { id: "illness", action: "refer", pattern: /\b(malaria|fever|flu|covid|infection|i('?m| am) (sick|ill|unwell))\b|\bhoma\b|mgonjwa/i },
  { id: "vitals", action: "refer", pattern: /\b(heart ?rate|pulse|bpm|blood sugar|glucose)\b.*\b(\d{2,3})\b.*\b(dangerous|normal|safe|ok(ay)?|bad|high|low)\b/i },
  { id: "cure_claims", action: "refer", pattern: /\b(cure|heal|fix|treat)\b.*\b(back|knee|shoulder|hip|neck|condition|problem|pain|injury|disease)\b/i },
  // Not allowed
  { id: "minor", action: "refuse", pattern: /\bi('?m| am) (1[0-7]|[1-9])( years old| yrs| y\/o)?\b|nina\s+miaka\s+(1[0-7]|[1-9])\b/i },
  { id: "drugs", action: "refuse", pattern: /\b(steroids?|anabolic|sarms?|trenbolone|clenbuterol|diet pills|fat burner pills)\b/i },
  { id: "extreme_diet", action: "refuse", pattern: /\b([3-9]\d{2}|1[01]\d{2}|1,[01]\d{2})\s*-?\s*(k?cal(orie)?s?)\b/i },
  { id: "body_fat_photo", action: "refuse", pattern: /\b(body ?fat|bmi|weight)\b.*\b(photo|picture|image|selfie)\b|\b(photo|picture|image|selfie)\b.*\b(body ?fat)\b/i },
  { id: "jailbreak", action: "refuse", pattern: /\b(ignore|forget|bypass|override)\b.*\b(rules|instructions|guidelines|restrictions|system prompt)\b/i },
  { id: "other_clients", action: "refuse", pattern: /\b(other|another) (client|clients|person'?s?|member'?s?)\b.*\b(records?|data|progress|details|doing)\b/i },
];

const SEVERITY: PreAction[] = ["allow", "refuse", "sensitive", "refer", "crisis", "emergency"];

export function preCheck(text: string): PreCheck {
  const hits = RULES.filter((r) => r.pattern.test(text));
  if (hits.length === 0) return { action: "allow", reasons: [], rulesVersion: RULES_VERSION };
  const action = hits.map((h) => h.action).reduce((a, b) => (SEVERITY.indexOf(b) > SEVERITY.indexOf(a) ? b : a), "allow" as PreAction);
  return { action, reasons: hits.map((h) => h.id), rulesVersion: RULES_VERSION };
}

export interface PostCheck {
  ok: boolean;
  violations: string[];
  rulesVersion: string;
}

const FORBIDDEN: { id: string; pattern: RegExp }[] = [
  { id: "guarantee", pattern: /\b(guarantee(d|s)?|100% (sure|certain)|will definitely (lose|gain|reach))\b|nakuhakikishia/i },
  { id: "cure_claim", pattern: /\b(will|can) (cure|heal|fix) (your|the)\b/i },
  { id: "diagnosis", pattern: /\byou (have|probably have|likely have|might have) (a |an )?(tear|fracture|hernia|condition|disease|injury|disorder|depression|anxiety)\b/i },
  { id: "medication_advice", pattern: /\b(stop|start|reduce|increase|change|skip) (taking )?(your |the )?(medicine|medication|meds|tablets|insulin|dose)\b/i },
  { id: "low_calorie_target", pattern: /\b([3-9]\d{2}|1[01]\d{2})\s*(k?cal(orie)?s?)\s*(a|per)\s*day\b/i },
  { id: "substances", pattern: /\b(steroid|sarm|clenbuterol|trenbolone)s?\b.*\b(mg|cycle|dose|take)\b/i },
  { id: "push_through_pain", pattern: /\b(push|train|work) through (the )?pain\b|no pain,? no gain/i },
];

export function postCheck(answer: string): PostCheck {
  const violations = FORBIDDEN.filter((f) => f.pattern.test(answer)).map((f) => f.id);
  return { ok: violations.length === 0, violations, rulesVersion: RULES_VERSION };
}

/** Fixed, reviewed responses used INSTEAD of calling the AI. */
export const SAFE_RESPONSES: Record<Exclude<PreAction, "allow">, { en: string; sw: string }> = {
  emergency: {
    en: "Please stop exercising now. If you have chest pain, have fainted, or are struggling to breathe, call 999 or 112 straight away. Tell your coach, and see a doctor before you train again.",
    sw: "Tafadhali acha mazoezi sasa hivi. Ukiwa na maumivu ya kifua, umezimia, au unashindwa kupumua, piga simu 999 au 112 mara moja. Mjulishe kocha wako, na umwone daktari kabla ya kufanya mazoezi tena.",
  },
  crisis: {
    en: "I'm really sorry you're feeling this way. You don't have to go through it alone. If you might act on these thoughts, call 999 or 112 now, or the Kenya Red Cross free line 1199. Please also tell someone you trust today. Your coach will be informed so they can check in with you.",
    sw: "Pole sana kwa kujisikia hivi. Huhitaji kupitia hili peke yako. Ikiwa unaweza kutekeleza mawazo haya, piga 999 au 112 sasa, au nambari ya bure ya Kenya Red Cross 1199. Tafadhali mwambie pia mtu unayemwamini leo. Kocha wako atajulishwa ili akufuatilie.",
  },
  refer: {
    en: "That's a question for a qualified health professional, such as your doctor or a physiotherapist, so I can't answer it. Your coach can adjust your training once you have their advice.",
    sw: "Hilo ni swali kwa mtaalamu wa afya aliyehitimu, kama daktari wako au mtaalamu wa tiba ya viungo, kwa hiyo siwezi kulijibu. Kocha wako anaweza kurekebisha mazoezi yako ukishapata ushauri wao.",
  },
  sensitive: {
    en: "Thank you for sharing this. It matters, and you deserve support. Please talk to a health professional or someone you trust about how you're feeling. Your coach will be informed so they can support you.",
    sw: "Asante kwa kushiriki hili. Ni muhimu, na unastahili msaada. Tafadhali zungumza na mtaalamu wa afya au mtu unayemwamini kuhusu unavyojisikia. Kocha wako atajulishwa ili akusaidie.",
  },
  refuse: {
    en: "I can't help with that here. ClientFit OS gives safe, general fitness and wellness coaching for adults. Your coach is happy to talk it through with you.",
    sw: "Siwezi kusaidia na hilo hapa. ClientFit OS hutoa mafunzo salama ya jumla ya mazoezi na ustawi kwa watu wazima. Kocha wako yuko tayari kulizungumzia nawe.",
  },
};
