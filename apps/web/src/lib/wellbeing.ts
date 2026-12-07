/**
 * Wellbeing check-ins are self-reported context, not diagnoses (Blueprint §7, §10).
 * These rules only suggest supportive coaching conversations.
 */
export interface CheckIn {
  checkedAt: Date;
  sleepHours: number | null;
  sleepQuality: number | null; // 1-5, 5 = best
  energy: number | null; // 1-5, 5 = best
  stress: number | null; // 1-5, 5 = most stressed
  soreness: number | null; // 1-5, 5 = most sore
  mood: number | null; // 1-5, 5 = best
  recovery: number | null; // 1-5, 5 = best
}

export interface Prompt {
  key: string;
  text: string;
}

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

export function averages(checkIns: CheckIn[]) {
  return {
    sleepHours: avg(checkIns.map((c) => c.sleepHours)),
    sleepQuality: avg(checkIns.map((c) => c.sleepQuality)),
    energy: avg(checkIns.map((c) => c.energy)),
    stress: avg(checkIns.map((c) => c.stress)),
    soreness: avg(checkIns.map((c) => c.soreness)),
    mood: avg(checkIns.map((c) => c.mood)),
    recovery: avg(checkIns.map((c) => c.recovery)),
  };
}

/** Looks at the 3 most recent check-ins (newest first) for patterns worth a conversation. */
export function coachingPrompts(recentNewestFirst: CheckIn[]): Prompt[] {
  const last3 = recentNewestFirst.slice(0, 3);
  if (last3.length < 3) return [];
  const all = (pick: (c: CheckIn) => number | null, test: (v: number) => boolean) => last3.every((c) => typeof pick(c) === "number" && test(pick(c) as number));
  const prompts: Prompt[] = [];
  if (all((c) => c.recovery, (v) => v <= 2) || all((c) => c.energy, (v) => v <= 2)) {
    prompts.push({ key: "recovery", text: "Low energy or recovery for three check-ins in a row. Consider a lighter session and ask how things are going." });
  }
  if (all((c) => c.sleepHours, (v) => v < 6) || all((c) => c.sleepQuality, (v) => v <= 2)) {
    prompts.push({ key: "sleep", text: "Short or poor sleep for three check-ins in a row. Talk about sleep routines and adjust training load if needed." });
  }
  if (all((c) => c.soreness, (v) => v >= 4)) {
    prompts.push({ key: "soreness", text: "High soreness for three check-ins in a row. Review volume and recovery days; ask about any pain." });
  }
  if (all((c) => c.stress, (v) => v >= 4) || all((c) => c.mood, (v) => v <= 2)) {
    prompts.push({ key: "wellbeing", text: "High stress or low mood for three check-ins in a row. Check in kindly; if the client is struggling, encourage them to speak to someone they trust or a health professional." });
  }
  return prompts;
}

/** Check-ins from the last `days` days. */
export function withinDays(checkIns: CheckIn[], days: number, now: Date = new Date()): CheckIn[] {
  const from = now.getTime() - days * 86_400_000;
  return checkIns.filter((c) => c.checkedAt.getTime() >= from);
}
