"use client";

import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-accent/10 text-accent">
        <TriangleAlert className="h-9 w-9" />
      </div>
      <h1 className="font-serif text-5xl leading-tight text-foreground">Something went wrong.</h1>
      <p className="mt-4 text-lg text-muted">
        Try again in a moment. If the problem continues, refresh the page.
      </p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <button
          onClick={reset}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-accent/20 transition hover:bg-accent-strong"
        >
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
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
