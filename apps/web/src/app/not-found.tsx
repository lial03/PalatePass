import Link from "next/link";
import { Compass, UtensilsCrossed } from "lucide-react";

export const metadata = { title: "Page not found | PalatePass" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-accent/10 text-accent">
        <UtensilsCrossed className="h-9 w-9" />
      </div>
      <p className="text-xs font-black uppercase tracking-widest text-accent">404</p>
      <h1 className="mt-4 font-serif text-5xl leading-tight text-foreground">This table doesn&apos;t exist.</h1>
      <p className="mt-4 text-lg text-muted">The page may have moved, or the link has a typo.</p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/restaurants"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-accent/20 transition hover:bg-accent-strong"
        >
          <Compass className="h-4 w-4" /> Explore restaurants
        </Link>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full border border-border bg-surface px-7 py-3.5 text-sm font-bold text-foreground transition hover:bg-surface-strong"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
