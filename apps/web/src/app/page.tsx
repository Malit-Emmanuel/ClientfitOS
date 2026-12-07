import { FuegoLogo } from "@/components/Brand";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <FuegoLogo width={260} priority />
      <p className="text-sm font-bold uppercase tracking-widest text-zinc-950">ClientFit <span className="text-orange-700">OS</span> · FUEGO Group of Companies</p>
      <h1 className="text-3xl font-bold leading-tight text-zinc-900">
        Evidence-grounded coaching records for fitness &amp; wellness.
      </h1>
      <p className="text-base leading-relaxed text-zinc-700">
        Stage 1 is in development: a coach workspace for recording client screening, assessments,
        programmes, sessions and progress. This environment holds synthetic test data only.
      </p>
      <a href="/login" className="w-fit rounded-lg bg-orange-700 px-5 py-3 font-semibold text-white hover:bg-orange-800">
        Coach sign in
      </a>
      <p className="text-sm text-zinc-600">
        ClientFit OS supports general fitness and wellness coaching. It does not diagnose, treat or
        monitor any medical condition and does not replace advice from a qualified health professional.
      </p>
    </main>
  );
}
