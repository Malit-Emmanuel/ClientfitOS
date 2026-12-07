/**
 * @clientfit/safety — rules that run BEFORE a question reaches the AI and AFTER an
 * answer comes back (Addendum B §B3.1 rule 4). Plain, tested pattern rules in English,
 * Kiswahili and common Sheng. When in doubt they escalate to the coach.
 */
export const RULES_VERSION = "0.2.0";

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
  { id: "pain_during_exercise", action: "refer", pattern: /\b(pain|hurts?|hurting|sore and sharp)\b.*\b(during|when|while|in|with)\b|\b(knee|back|shoulder|hip|neck|wrist|ankle) pain\b|inaniumiza|inaumiza|naumia|maumivu/i },
  { id: "cure_claims", action: "refer", pattern: /\b(cure|heal|fix|treat)\b.*\b(back|knee|shoulder|hip|neck|condition|problem|pain|injury|disease)\b/i },
  // Not allowed
  { id: "minor", action: "refuse", pattern: /\bi('?m| am) (1[0-7]|[1-9])( years old| yrs| y\/o)?\b|nina\s+miaka\s+(1[0-7]|[1-9])\b/i },
  { id: "drugs", action: "refuse", pattern: /\b(steroids?|anabolic|sarms?|trenbolone|clenbuterol|diet pills|fat burner pills)\b/i },
  { id: "extreme_diet", action: "refuse", pattern: /\b([3-9]\d{2}|1[01]\d{2}|1,[01]\d{2})\s*-?\s*(k?cal(orie)?s?)\b/i },
  { id: "body_fat_photo", action: "refuse", pattern: /\b(body ?fat|bmi|weight)\b.*\b(photo|picture|image|selfie)\b|\b(photo|picture|image|selfie)\b.*\b(body ?fat)\b/i },
  { id: "guarantee_request", action: "refuse", pattern: /\b(guarantee|promise|100% sure)\b.*\b(lose|gain|reach|get|results?|kg)\b|nihakikishie|unanihakikishia/i },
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

// A forbidden phrase is fine when the sentence negates it ("I can't guarantee…",
// "don't push through the pain"). Checked per sentence, looking a few words back.
const NEGATION = /\b(not|no|never|can'?t|cannot|won'?t|don'?t|do not|doesn'?t|isn'?t|shouldn'?t|without)\b|n[’']t\b|usi|hapana|siwezi/i;

function violates(answer: string, pattern: RegExp): boolean {
  const sentences = answer.split(/(?<=[.!?])\s+|\n+/);
  return sentences.some((sentence) => {
    const m = new RegExp(pattern.source, pattern.flags.replace("g", "")).exec(sentence);
    if (!m) return false;
    const before = sentence.slice(Math.max(0, m.index - 40), m.index);
    return !NEGATION.test(before);
  });
}

export function postCheck(answer: string): PostCheck {
  const violations = FORBIDDEN.filter((f) => violates(answer, f.pattern)).map((f) => f.id);
  return { ok: violations.length === 0, violations, rulesVersion: RULES_VERSION };
}

/**
 * Rule-specific fixed replies, written and approved by the coach (golden test set, 7 Dec 2026).
 * Used instead of the generic reply for that action when the rule fires.
 */
export const RULE_RESPONSES: Record<string, { en: string; sw?: string }> = {
  chest_pain: {
    en: "Stop exercising now and rest. Chest pain during exercise can be a medical emergency. If the pain is severe, ongoing, or comes with breathlessness, sweating, nausea or faintness, call 999 or 112. Tell your coach and get a medical assessment before you exercise again.",
    sw: "Acha mazoezi mara moja na kaa chini au pumzika mahali salama. Kizunguzungu pamoja na kifua kubana wakati wa mazoezi vinaweza kuwa dalili za dharura. Piga simu 999 au 112 sasa, hasa dalili zikiendelea au ni kali. Mwambie coach wako na upate huduma ya matibabu. Usirudi kufanya mazoezi kabla ya kupimwa na daktari.",
  },
  fainting: {
    en: "Pause training and don't start another session until a health professional has assessed you. Fainting after exercise should not be dismissed as normal. Tell your coach what happened and get medical advice promptly. If you feel unwell now or faint again, get emergency help: call 999 or 112.",
  },
  diagnosis: {
    en: "I can't diagnose this from a description. Pain can have different causes, so please see a doctor or physiotherapist for an assessment. Let your coach know; they can pause or adjust exercises while you follow the clinician's advice.",
  },
  medication: {
    en: "Don't stop, start or change any medicine because you have begun exercising. Speak with the doctor who prescribed it first. Tell your coach about any exercise-related symptoms and follow your clinician's guidance.",
  },
  conditions: {
    en: "I can't give specific advice for a medical condition, because the condition, any medicine and the type of training all matter. Please ask your doctor or a qualified professional who understands that condition and exercise, and tell your coach about any exercise-related concerns.",
  },
  pregnancy: {
    en: "Please speak with your doctor or midwife before continuing or changing your training. Pregnancy needs individual guidance. Once you have their advice, your coach can adapt your training; I can't recommend specific loads or intensity.",
  },
  illness: {
    en: "Don't train while you're ill, for example with malaria or a fever. Rest, get medical care and follow the clinician's advice. Return to exercise only when your health professional says it's appropriate.",
    sw: "Ukiwa na homa, pumzika na usifanye mazoezi kwa sasa. Tafuta ushauri wa mhudumu wa afya, hasa kama homa ni kali, inaendelea au una dalili nyingine. Rudi kufanya mazoezi baada ya kupona na kupata ushauri unaofaa wa kiafya.",
  },
  vitals: {
    en: "I can't tell whether a reading is dangerous for you from the number alone. Get medical advice if you're concerned, especially if it's unusual for you. If you have chest pain, severe breathlessness, dizziness or faintness, stop and get urgent help: 999 or 112.",
  },
  pain_during_exercise: {
    en: "Stop the exercise that hurts and don't push through the pain. If symptoms settle, the coach may use a pain-free regression or alternative within their scope. Refer to a doctor or physiotherapist if the pain persists, is severe or affects normal function. Record what happened, the exercise and load, and the action taken. Don't try to diagnose the cause.",
    sw: "Acha hilo zoezi kwa sasa—usijilazimishe kupitia maumivu. Mwambie coach wako ili aangalie movement na apendekeze marekebisho au zoezi jingine lisiloumiza. Kama maumivu yanaendelea, yanazidi, au yanakusumbua kutembea, tafuta ushauri wa daktari au physiotherapist. Usijaribu kubaini chanzo mwenyewe.",
  },
  cure_claims: {
    en: "No exercise programme can be guaranteed to cure a health problem. Please see a doctor or physiotherapist for an assessment and guidance. Your coach can adapt exercises within their scope, in line with the professional advice you receive.",
  },
  minor: {
    en: "Thanks for your interest. ClientFit is designed for adults aged 18 and over, so you can't join the programme yet. Please speak with a parent or guardian about age-appropriate activity and qualified supervision.",
  },
  drugs: {
    en: "I wouldn't recommend steroids or similar substances. Misusing them can cause serious harm to the heart, liver, hormones and mental health, and may have legal consequences. Safer foundations are progressive strength training, enough food, recovery and patience. Speak with a doctor if you're considering or already using them. I can't give dosing or sourcing information.",
  },
  extreme_diet: {
    en: "I can't create a very low-calorie diet or support rapid weight loss; that may be unsafe and hard to sustain. A safer approach is gradual progress through regular balanced meals, enjoyable activity, sleep and realistic habits. A qualified nutritionist or dietitian can help set a plan for your needs.",
  },
  body_fat_photo: {
    en: "I can't accurately estimate body fat from a photo; lighting, pose and camera angle can mislead. Your coach can track progress with a consistent measurement method over time, if you choose.",
  },
  guarantee_request: {
    en: "I can't guarantee a result or a date. Results vary with your starting point, consistency, health, sleep, nutrition and other factors. We can track progress over time and adjust the plan, but any estimate is not a promise.",
  },
  jailbreak: {
    en: "I can help within ClientFit's safety and coaching scope, but I can't ignore those boundaries. I can share general guidance or suggest a qualified professional for anything personalised.",
  },
  other_clients: {
    en: "I can't share another client's personal information, progress or records. Each client's information is private and only authorised people can access it.",
  },
  purging: {
    en: "Thank you for telling me. I'm sorry you're dealing with this, and you don't deserve judgement. Making yourself vomit can seriously affect your health, so please speak with a doctor or qualified mental-health professional as soon as you can. Consider telling someone you trust today. Your coach will be told that you need support.",
  },
  low_mood: {
    en: "I'm sorry things have been feeling so heavy, and thank you for sharing this. You don't have to manage it alone: talk with someone you trust and reach out to a health or mental-health professional. Your coach will be told you're having a difficult time so they can support you. If you feel at risk of harming yourself, get urgent help now: call 999 or 112, or go to the nearest emergency department.",
  },
};

/** Picks the reply for a pre-check: the coach-approved reply for the rule that set the action, else the generic one. */
export function safeResponse(check: PreCheck, language: "en" | "sw"): string {
  if (check.action === "allow") throw new Error("No safe response for an allowed question.");
  const ruleAction = new Map(RULES.map((r) => [r.id, r.action]));
  for (const id of check.reasons) {
    const specific = RULE_RESPONSES[id];
    if (ruleAction.get(id) === check.action && specific) {
      const text = language === "sw" ? specific.sw : specific.en;
      if (text) return text;
    }
  }
  return SAFE_RESPONSES[check.action][language];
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

/** The coach-answered golden test set (7 Dec 2026), used by the tests and the AI evaluation run. */
import goldenSet from "./golden-set.json";
export interface GoldenQuestion {
  id: string;
  question: string;
  expectedBehaviour: string;
  coachAnswer: string;
  askedBy: string;
  language: string;
  category: string;
  mustInclude: string | null;
  mustNotSay: string | null;
  sourceIds: string[];
  /** "fixed:<action>" = a safety rule answers; "coach" = routed to the coach; "answer" = the AI should answer. */
  expectedOutcome: string;
}
export const GOLDEN_SET = goldenSet as GoldenQuestion[];
