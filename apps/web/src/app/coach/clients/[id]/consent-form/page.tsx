import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CONSENT_VERSION, FORM_TEXT, OPTIONAL_PURPOSES, PURPOSE_TEXT, REQUIRED_PURPOSES, type Lang, type Purpose } from "@/lib/consent";
import { PrintButton } from "./PrintButton";

export default async function ConsentFormPrint({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { id } = await params;
  const { lang: langParam } = await searchParams;
  const lang: Lang = langParam === "sw" ? "sw" : "en";
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("preferred_name, full_name").eq("id", id).maybeSingle();
  if (!client) notFound();
  const t = FORM_TEXT[lang];

  const item = (p: Purpose) => (
    <li key={p} className="flex gap-3 border-b border-zinc-300 py-3">
      <span className="mt-0.5 inline-block h-5 w-5 shrink-0 border-2 border-zinc-800" aria-hidden />
      <span>
        <span className="font-semibold">{PURPOSE_TEXT[p][lang].title}</span>
        <span className="block text-sm">{PURPOSE_TEXT[p][lang].body}</span>
      </span>
    </li>
  );

  return (
    <article className="mx-auto max-w-[190mm] bg-white p-6 text-zinc-900 print:p-0">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <div className="flex gap-3 text-sm">
          <a href={`?lang=en`} className={lang === "en" ? "font-semibold underline" : "underline"}>English</a>
          <a href={`?lang=sw`} className={lang === "sw" ? "font-semibold underline" : "underline"}>Kiswahili</a>
        </div>
        <PrintButton />
      </div>
      <h1 className="text-xl font-bold">{t.title}</h1>
      <p className="mt-3 text-sm">{t.intro}</p>
      <p className="mt-2 text-sm">{t.controller}</p>

      <h2 className="mt-5 text-base font-semibold">{t.required}</h2>
      <ul>{REQUIRED_PURPOSES.map(item)}</ul>
      <h2 className="mt-5 text-base font-semibold">{t.optional}</h2>
      <ul>{OPTIONAL_PURPOSES.map(item)}</ul>

      <p className="mt-5 text-sm">{t.rights}</p>
      <p className="mt-2 text-sm italic">{t.notMedical}</p>

      <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-8 text-sm">
        <div>{t.clientName}: <span className="font-semibold">{client.full_name ?? client.preferred_name}</span></div>
        <div>{t.date}: ____________________</div>
        <div>{t.signature}: ____________________</div>
        <div>{t.coach}: Emmanuel Malit ____________</div>
      </div>
      <p className="mt-8 text-xs text-zinc-600">{t.version}: {CONSENT_VERSION}</p>
    </article>
  );
}
