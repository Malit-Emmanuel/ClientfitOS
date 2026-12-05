const STYLES: Record<string, string> = {
  green: "bg-emerald-100 text-emerald-900",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-900",
  grey: "bg-zinc-100 text-zinc-800",
};

export function StatusBadge({ tone, children }: { tone: keyof typeof STYLES; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[tone]}`}>{children}</span>;
}

export function screeningBadge(s: string) {
  switch (s) {
    case "cleared":
      return <StatusBadge tone="green">PAR-Q+ cleared</StatusBadge>;
    case "refer":
      return <StatusBadge tone="red">Refer to health professional</StatusBadge>;
    case "restricted":
      return <StatusBadge tone="amber">Cleared with restrictions</StatusBadge>;
    case "pending":
      return <StatusBadge tone="amber">PAR-Q+ follow-up pending</StatusBadge>;
    case "expired":
      return <StatusBadge tone="amber">PAR-Q+ expired — repeat</StatusBadge>;
    default:
      return <StatusBadge tone="grey">No PAR-Q+ yet</StatusBadge>;
  }
}
