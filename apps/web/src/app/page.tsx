import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";

export default function Home() {
  return (
    <AuthCard
      title="Welcome"
      subtitle="Stage 1 is in development: a coach workspace for recording client screening, assessments, programmes, sessions and progress. This environment holds synthetic test data only."
    >
      <Link href="/login" className="theme-fixed flex items-center justify-center rounded-full bg-orange-600 px-4 py-3.5 font-bold uppercase tracking-wider text-zinc-950 hover:bg-orange-500">
        Coach sign in
      </Link>
      <p className="text-xs leading-relaxed text-zinc-400">
        ClientFit OS supports general fitness and wellness coaching. It does not diagnose, treat or
        monitor any medical condition and does not replace advice from a qualified health professional.
      </p>
    </AuthCard>
  );
}
