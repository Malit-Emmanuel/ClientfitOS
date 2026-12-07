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
