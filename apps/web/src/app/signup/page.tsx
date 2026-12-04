"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthCard, buttonClass, inputClass, labelClass } from "@/components/AuthCard";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signUp(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 10) {
      setError("Use at least 10 characters for your password.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/pending` },
    });
    setBusy(false);
    if (error) {
      setError("We couldn't create the account. Try again in a moment.");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <AuthCard title="Check your email" subtitle="Confirm your email address from the link we sent. Your account then waits for approval before it can see anything.">
        <Link href="/login" className="text-sm font-medium text-emerald-800 underline">Back to sign in</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create an account" subtitle="New accounts have no access until the ClientFit OS owner approves them.">
      <form onSubmit={signUp} className="flex flex-col gap-4">
        <div>
          <label htmlFor="email" className={labelClass}>Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>Password (at least 10 characters)</label>
          <input id="password" type="password" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </div>
        <button type="submit" disabled={busy} className={buttonClass}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      <Link href="/login" className="text-sm font-medium text-emerald-800 underline">I already have an account</Link>
    </AuthCard>
  );
}
