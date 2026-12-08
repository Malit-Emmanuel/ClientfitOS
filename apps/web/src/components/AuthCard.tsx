import Image from "next/image";
import type { ReactNode } from "react";
import gymPhoto from "../../public/photos/gym-preacher-curl.webp";
import { AppLogo, Copyright } from "./Brand";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Sign-in style screens: a giant poster headline on the left and a black card on the right.
 * On a phone the headline sits above the card.
 */
export function AuthCard({
  title,
  subtitle,
  headline = ["Move", "with", "purpose"],
  children,
}: {
  title: string;
  subtitle?: string;
  headline?: string[];
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-100">
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5">
        <AppLogo flame={34} />
        <ThemeToggle className="border-zinc-300 text-zinc-900 hover:border-zinc-950" />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-wrap items-center gap-8 px-5 pb-10 pt-2 lg:gap-16">
        <section className="relative min-w-0 flex-[999_1_30rem]">
          <h2 className="display text-[clamp(4.5rem,11vw,9.5rem)] [--split:44%]">
            {headline.map((word, i) => (
              <span key={i} className="split-text table">{word}</span>
            ))}
          </h2>
          <p className="mt-6 max-w-xs text-base leading-relaxed text-zinc-800">
            Evidence-based coaching. Every client, every session, every number in one place.
          </p>
          {/* Brand photo only: these screens show no client records. */}
          <figure className="theme-fixed relative mt-8 aspect-[3/2] max-h-80 w-full max-w-xl overflow-hidden rounded-3xl bg-zinc-950 shadow-lg sm:aspect-[16/9]">
            <Image
              src={gymPhoto}
              alt="A coach doing preacher curls on a machine in a gym"
              fill
              preload
              placeholder="blur"
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 70vw, 576px"
              className="object-cover object-[60%_40%]"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/10 to-transparent" />
            <figcaption className="theme-fixed absolute bottom-4 left-4 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em] text-white">
              <span className="theme-fixed h-2 w-2 rounded-full bg-orange-600" />
              Strength · Form · Progress
            </figcaption>
          </figure>
        </section>

        <section className="theme-fixed flex w-full max-w-md flex-[1_1_20rem] flex-col gap-5 rounded-3xl bg-zinc-950 p-6 sm:p-8 text-white">
          <div>
            <h1 className="theme-fixed display text-4xl text-white">{title}</h1>
            <div className="theme-fixed mt-3 h-1 w-14 rounded bg-orange-600" />
            {subtitle ? <p className="mt-4 text-sm leading-relaxed text-zinc-300">{subtitle}</p> : null}
          </div>
          {children}
        </section>
      </main>

      <footer className="theme-fixed bg-zinc-950 text-sm text-zinc-200">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <span><Copyright /> · English · Kiswahili</span>
          <span className="theme-fixed rounded-full bg-orange-600 px-4 py-2 font-bold text-zinc-950">Train smart. Train safe.</span>
        </div>
      </footer>
    </div>
  );
}

export const inputClass =
  "theme-fixed w-full rounded-xl border border-zinc-700 !bg-zinc-900 px-3.5 py-3 text-base !text-white outline-none placeholder:text-zinc-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30";
export const buttonClass =
  "theme-fixed w-full rounded-full bg-orange-600 px-4 py-3.5 text-base font-bold uppercase tracking-wider text-zinc-950 hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60";
export const labelClass = "mb-1.5 block text-sm font-semibold text-zinc-100";
