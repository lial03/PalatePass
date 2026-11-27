"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo } from "react";
import type { UserProfile } from "../../../lib/api";

export type ProfileRating = NonNullable<UserProfile["ratings"]>[number];

export type ReviewFilterState = {
  query: string;
  cuisine: string;
  tag: string;
  minScore: number;
  sort: "newest" | "highest" | "lowest";
};

export const DEFAULT_REVIEW_FILTERS: ReviewFilterState = {
  query: "",
  cuisine: "",
  tag: "",
  minScore: 1,
  sort: "newest",
};

export function applyReviewFilters(ratings: ProfileRating[], f: ReviewFilterState) {
  const q = f.query.trim().toLowerCase();
  const filtered = ratings.filter(
    (r) =>
      r.score >= f.minScore &&
      (!f.cuisine || r.restaurant.cuisine === f.cuisine) &&
      (!f.tag || r.tags.includes(f.tag)) &&
      (!q ||
        r.restaurant.name.toLowerCase().includes(q) ||
        r.restaurant.city.toLowerCase().includes(q) ||
        (r.notes ?? "").toLowerCase().includes(q)),
  );
  return filtered.sort((a, b) =>
    f.sort === "highest"
      ? b.score - a.score
      : f.sort === "lowest"
        ? a.score - b.score
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

const selectClass =
  "focus-gentle cursor-pointer appearance-none rounded-full border border-border bg-surface px-4 py-2.5 text-xs font-bold text-foreground outline-none transition hover:border-accent/40";

export function ReviewFilters({
  ratings,
  value,
  onChange,
  resultCount,
}: {
  ratings: ProfileRating[];
  value: ReviewFilterState;
  onChange: (next: ReviewFilterState) => void;
  resultCount: number;
}) {
  const cuisines = useMemo(() => [...new Set(ratings.map((r) => r.restaurant.cuisine))].sort(), [ratings]);
  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of ratings) for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  }, [ratings]);

  const active =
    value.query !== "" || value.cuisine !== "" || value.tag !== "" || value.minScore > 1 || value.sort !== "newest";
  const set = <K extends keyof ReviewFilterState>(k: K, v: ReviewFilterState[K]) => onChange({ ...value, [k]: v });

  return (
    <div className="mb-8 space-y-4 rounded-card border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search reviews</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/80" />
          <input aria-label="Search your reviews"
            value={value.query}
            onChange={(e) => set("query", e.target.value)}
            placeholder="Search by restaurant, city or notes"
            className="w-full rounded-full border border-border bg-background py-2.5 pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted/70 focus:border-accent/50 focus:ring-4 focus:ring-accent/5"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="hidden h-4 w-4 text-muted md:block" aria-hidden />
          <select aria-label="Cuisine" value={value.cuisine} onChange={(e) => set("cuisine", e.target.value)} className={selectClass}>
            <option value="">All cuisines</option>
            {cuisines.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Minimum score"
            value={value.minScore}
            onChange={(e) => set("minScore", Number(e.target.value))}
            className={selectClass}
          >
            <option value={1}>Any score</option>
            {[5, 7, 8, 9].map((s) => (
              <option key={s} value={s}>
                {s}+ only
              </option>
            ))}
          </select>
          <select
            aria-label="Sort"
            value={value.sort}
            onChange={(e) => set("sort", e.target.value as ReviewFilterState["sort"])}
            className={selectClass}
          >
            <option value="newest">Newest</option>
            <option value="highest">Highest score</option>
            <option value="lowest">Lowest score</option>
          </select>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by tag">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={value.tag === t}
              onClick={() => set("tag", value.tag === t ? "" : t)}
              className={`focus-gentle rounded-full border px-3 py-1.5 text-[0.7rem] font-bold capitalize transition ${
                value.tag === t ? "border-accent bg-accent text-white" : "border-border bg-background text-muted hover:border-accent/40 hover:text-accent"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs font-bold text-muted">
        <span aria-live="polite">
          Showing {resultCount} of {ratings.length} {ratings.length === 1 ? "review" : "reviews"}
        </span>
        {active && (
          <button
            type="button"
            onClick={() => onChange(DEFAULT_REVIEW_FILTERS)}
            className="focus-gentle inline-flex items-center gap-1 rounded-full px-2 py-1 text-accent transition hover:bg-accent/5"
          >
            <X className="h-3 w-3" /> Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
