/**
 * Does an exercise fit what the client has in a training environment?
 * - the exercise must be suitable for that environment
 * - every item in `equipment` must be available
 * - if `equipmentAny` is not empty, at least one of them must be available
 */
export interface MatchableExercise {
  environments: string[];
  equipment: string[];
  equipmentAny: string[];
}

export interface MatchResult {
  fits: boolean;
  missing: string[]; // what the client lacks, for the coach to see
}

export function matchExercise(ex: MatchableExercise, environment: string, available: string[]): MatchResult {
  const have = new Set(available.map((a) => a.toLowerCase()));
  const missing: string[] = [];
  if (!ex.environments.includes(environment)) missing.push(`not suited to ${environment}`);
  for (const item of ex.equipment) if (!have.has(item.toLowerCase())) missing.push(item);
  if (ex.equipmentAny.length && !ex.equipmentAny.some((i) => have.has(i.toLowerCase()))) {
    missing.push(`one of: ${ex.equipmentAny.join(" / ")}`);
  }
  return { fits: missing.length === 0, missing };
}
