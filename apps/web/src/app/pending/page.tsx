import { AuthCard } from "@/components/AuthCard";

export default function PendingPage() {
  return (
    <AuthCard
      title="Your account is waiting for approval"
      subtitle="Thanks for signing up. The ClientFit OS owner needs to approve your account before you can see anything. You'll be able to sign in normally once that's done."
    >
      <form action="/auth/signout" method="post">
        <button type="submit" className="text-sm font-medium text-emerald-800 underline">Sign out</button>
      </form>
    </AuthCard>
  );
}
