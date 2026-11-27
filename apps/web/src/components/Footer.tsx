"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const COLUMNS = [
  {
    title: "Discover",
    links: [
      { href: "/restaurants", label: "Explore" },
      { href: "/leaderboard", label: "City rankings" },
      { href: "/feed", label: "Your feed" },
    ],
  },
  {
    title: "Contribute",
    links: [
      { href: "/restaurants/add", label: "Add a restaurant" },
      { href: "/register", label: "Create an account" },
      { href: "/settings", label: "Settings" },
    ],
  },
];

// Full-screen auth pages draw their own chrome.
const HIDDEN_ON = ["/login", "/register"];

export function Footer() {
  const pathname = usePathname() ?? "";
  if (HIDDEN_ON.includes(pathname)) return null;

  return (
    <footer className="mt-24 border-t border-border bg-surface-strong/50">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-14 sm:px-10 md:grid-cols-[2fr_1fr_1fr] lg:px-12">
        <div>
          <Link href="/" className="font-serif text-3xl font-bold tracking-tight text-foreground">
            PalatePass
          </Link>
          <p className="mt-4 max-w-sm leading-relaxed text-muted">
            Restaurant discovery, rated by people you trust. Score meals from 1 to 10, follow great palates, and
            find your next favourite table.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="text-xs font-black uppercase tracking-widest text-muted/70">{col.title}</p>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="font-medium text-foreground/80 transition hover:text-accent">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-7xl px-6 py-6 text-xs font-medium text-muted/70 sm:px-10 lg:px-12">
          © {new Date().getFullYear()} PalatePass
        </p>
      </div>
    </footer>
  );
}
