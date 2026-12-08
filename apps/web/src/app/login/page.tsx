"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard, buttonClass, inputClass, labelClass } from "@/components/AuthCard";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMessage("Sign-in failed. Check your email and password.");
      return;
    }
    router.replace("/mfa");
    router.refresh();
  }

  async function resetPassword() {
    if (!email) {
      setMessage("Enter your email above, then choose “Forgot password?” again.");
      return;
    }
    await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/mfa`,
    });
    setMessage("If an account exists for that email, a reset link has been sent.");
  }

  return (
    <AuthCard title="Coach sign in" subtitle="Coach workspace. You will confirm with your authenticator app next.">
      <form onSubmit={signIn} className="flex flex-col gap-4">
        <div>
          <label htmlFor="email" className={labelClass}>Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>Password</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </div>
        <button type="submit" disabled={busy} className={buttonClass}>{busy ? "Signing in…" : "Let’s go"}</button>
      </form>
      {message ? <p role="status" className="rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-100">{message}</p> : null}
      <div className="flex justify-between text-sm">
        <button type="button" onClick={resetPassword} className="font-medium text-orange-300 underline">Forgot password?</button>
        <Link href="/signup" className="font-medium text-orange-300 underline">Create an account</Link>
      </div>
    </AuthCard>
  );
}
