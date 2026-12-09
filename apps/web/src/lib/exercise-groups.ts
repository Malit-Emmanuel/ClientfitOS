/** How the exercise library is grouped: by the main body part worked, with Warm-up first. */
export const BODY_PARTS = {
  warm_up: { en: "Warm-up", sw: "Kupasha mwili joto" },
  chest: { en: "Chest", sw: "Kifua" },
  back: { en: "Back", sw: "Mgongo" },
  shoulders: { en: "Shoulders", sw: "Mabega" },
  arms: { en: "Arms", sw: "Mikono" },
  legs: { en: "Legs and glutes", sw: "Miguu na makalio" },
  core: { en: "Core", sw: "Kiini cha mwili" },
  full_body: { en: "Full body and conditioning", sw: "Mwili mzima" },
} as const;

export type BodyPart = keyof typeof BODY_PARTS;
export const BODY_PART_KEYS = Object.keys(BODY_PARTS) as BodyPart[];

export const isBodyPart = (v: unknown): v is BodyPart => typeof v === "string" && v in BODY_PARTS;

/** Groups items by body part in library order; items without one go last under "Not grouped yet". */
export function groupByBodyPart<T extends { body_part?: string | null }>(items: T[]): { key: BodyPart | "none"; items: T[] }[] {
  const groups: { key: BodyPart | "none"; items: T[] }[] = BODY_PART_KEYS.map((key) => ({ key, items: items.filter((i) => i.body_part === key) }));
  groups.push({ key: "none", items: items.filter((i) => !isBodyPart(i.body_part)) });
  return groups.filter((g) => g.items.length > 0);
}

/** Lower-case, accent-free text for forgiving search ("Prés" matches "press"). */
export const normalise = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * Exercises matching a typed search and an optional body part. Every typed word must appear somewhere
 * in the name, code, Kiswahili name or muscles, so "db press" finds "Dumbbell bench press" via "DB" codes or words.
 */
export function filterExercises<T extends { label: string; group: string | null; search?: string }>(items: T[], query: string, part: BodyPart | "all"): T[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  return items.filter((i) => {
    if (part !== "all" && i.group !== part) return false;
    if (words.length === 0) return true;
    const hay = normalise(`${i.label} ${i.search ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
}
