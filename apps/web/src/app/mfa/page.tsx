"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard, buttonClass, inputClass, labelClass } from "@/components/AuthCard";
import { createClient } from "@/lib/supabase/client";

type Mode = "loading" | "enrol" | "verify";

export default function MfaPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("loading");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === "aal2") {
        router.replace("/coach");
        return;
      }
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verified = factors?.totp?.[0];
      if (verified) {
        setFactorId(verified.id);
        setMode("verify");
        return;
      }
      // Remove any half-finished enrolment, then start a fresh one.
      for (const f of factors?.all ?? []) {
        if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app" });
      if (error || !data) {
        setError("Could not start two-step verification. Refresh the page to try again.");
        return;
      }
      setFactorId(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
      setMode("enrol");
    })();
  }, [router]);

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    setBusy(false);
    if (error) {
      setError("That code didn't work. Check the time on your phone and try the newest code.");
      return;
    }
    router.replace("/coach");
    router.refresh();
  }

  return (
    <AuthCard
      title={mode === "enrol" ? "Set up two-step verification" : "Enter your verification code"}
      subtitle={
        mode === "enrol"
          ? "Coaches must use an authenticator app (Google Authenticator, Microsoft Authenticator or similar). Scan the code, then enter the 6-digit number it shows."
          : "Open your authenticator app and enter the 6-digit code for ClientFit OS."
      }
    >
      {mode === "loading" ? <p className="text-sm text-zinc-400">Checking your account…</p> : null}
      {mode === "enrol" && qr ? (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-white p-4 text-zinc-700">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code to add ClientFit OS to your authenticator app" width={192} height={192} />
          {secret ? (
            <p className="break-all text-center text-xs text-zinc-600">
              Can&apos;t scan? Enter this key: <span className="font-mono text-zinc-900">{secret}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      {mode !== "loading" ? (
        <form onSubmit={verify} className="flex flex-col gap-4">
          <div>
            <label htmlFor="code" className={labelClass}>6-digit code</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className={`${inputClass} tracking-[0.4em]`} />
          </div>
          <button type="submit" disabled={busy} className={buttonClass}>{busy ? "Checking…" : "Verify"}</button>
        </form>
      ) : null}
      {error ? <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{error}</p> : null}
      <form action="/auth/signout" method="post">
        <button type="submit" className="text-sm font-medium text-zinc-400 underline">Sign out</button>
      </form>
    </AuthCard>
  );
}
