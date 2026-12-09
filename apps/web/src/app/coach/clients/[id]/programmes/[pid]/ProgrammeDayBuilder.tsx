"use client";
import { saveDay } from "@/app/coach/clients/programme-actions";
import { DayBuilder } from "./DayBuilder";
import type { ExerciseOption } from "./AddItemForm";

export function ProgrammeDayBuilder({ programmeId, options, defaultDay }: { programmeId: string; options: ExerciseOption[]; defaultDay: string }) {
  return <DayBuilder options={options} defaultDay={defaultDay} onSave={(dayLabel, items) => saveDay({ programmeId, dayLabel, items })} />;
}
