/** How to use the official paper PAR-Q+ while the digital version is switched off (licence). */
export function ParqInstructions({ name }: { name: string }) {
  return (
    <section className="theme-fixed rounded-2xl bg-zinc-950 p-5 text-white">
      <h2 className="display text-2xl">The questions are on the official form</h2>
      <p className="mt-2 text-sm text-zinc-300">
        The PAR-Q+ licence does not allow its wording inside ClientFit OS until the PAR-Q+ Collaboration gives permission. Until then the client reads
        and answers the questions on the official form.
      </p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-zinc-200">
        <li>Open the official 2025 PAR-Q+ and print it, or show it to {name} on screen.</li>
        <li>{name} answers all four pages, unchanged, and signs page 4.</li>
        <li>Copy each YES or NO below by page and question number, then photograph the signed form.</li>
      </ol>
      <a
        href="https://eparmedx.com"
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-orange-600 px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-zinc-950 hover:bg-orange-500"
      >
        Get the official PAR-Q+ at eparmedx.com ↗
      </a>
      <p className="mt-3 text-xs text-zinc-400">Do not type condition or medication names into ClientFit OS: they stay on the paper form only.</p>
    </section>
  );
}
