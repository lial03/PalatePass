"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, LocateFixed, Star, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api, type RestaurantSort } from "../lib/api";
import { CompactRestaurantCard } from "./RestaurantCard";

const TABS: { id: Exclude<RestaurantSort, "new">; label: string; icon: typeof Star }[] = [
  { id: "top", label: "Top rated", icon: Star },
  { id: "popular", label: "Most popular", icon: TrendingUp },
];

/**
 * Live picks from the whole community, for visitors who don't follow anyone yet.
 * Renders nothing until there is real rated data to show, so a fresh site never
 * shows an empty shelf.
 */
export function TopRatedStrip() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("top");
  const { data } = useQuery({
    queryKey: ["restaurants", "home-strip", tab],
    queryFn: () => api.restaurants.list({ sort: tab, limit: 6 }),
    staleTime: 5 * 60 * 1000,
  });
  const rated = (data?.data ?? []).filter((r) => r.averageScore !== null);
  if (rated.length === 0) return null;

  return (
    <section aria-labelledby="live-heading" className="mx-auto max-w-7xl px-6 pt-20 sm:px-10 lg:px-12">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-accent">Right now on PalatePass</p>
          <h2 id="live-heading" className="mt-2 font-serif text-4xl leading-tight text-foreground sm:text-5xl">
            Where people are eating
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Rank by" className="flex rounded-full border border-border bg-surface p-1 shadow-sm">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`focus-gentle inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  tab === id ? "bg-foreground text-background shadow" : "text-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <Link
            href="/restaurants?near=1"
            className="focus-gentle inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2.5 text-xs font-bold text-foreground shadow-sm transition hover:border-accent hover:text-accent"
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" /> Near me
          </Link>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rated.map((r) => (
          <CompactRestaurantCard key={r.id} restaurant={r} />
        ))}
      </div>

      <div className="mt-8 text-center">
        <Link
          href={`/restaurants?sort=${tab}`}
          className="focus-gentle inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-accent transition hover:text-accent-strong"
        >
          See all {tab === "top" ? "top-rated" : "popular"} spots <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
