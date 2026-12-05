import { NewClientForm } from "./NewClientForm";

export default function NewClientPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <h1 className="text-2xl font-bold text-zinc-900">Add a client</h1>
      <p className="text-sm text-zinc-600">
        Adults only (18+). Record only what you need to coach them. Next you will record their consent and PAR-Q+.
      </p>
      <NewClientForm />
    </div>
  );
}
