import Link from "next/link";

export default async function StoppedPage({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id } = await params;
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="rounded-xl border-2 border-red-600 bg-red-50 p-5 text-red-950">
        <h1 className="text-2xl font-bold">Session stopped</h1>
        <p className="mt-2 font-semibold">If the client has chest pain, fainted, has severe breathlessness or seems seriously unwell:</p>
        <ul className="mt-2 list-disc pl-5">
          <li>Call emergency services now: <a href="tel:999" className="font-bold underline">999</a> or <a href="tel:112" className="font-bold underline">112</a>.</li>
          <li>Stay with the client. Do not let them continue exercising or leave alone.</li>
          <li>Follow your first-aid training and the facility&apos;s emergency procedure.</li>
        </ul>
        <p className="mt-3">Otherwise, advise the client to see a qualified health professional before training again. Do not diagnose.</p>
      </div>
      <p className="text-sm text-zinc-800">
        A safety incident has been recorded and the session is marked as stopped early. Training stays paused in your notes until you record the follow-up.
      </p>
      <Link href={`/coach/clients/${id}`} className="text-sm font-medium text-emerald-800 underline">Back to the client</Link>
    </div>
  );
}
