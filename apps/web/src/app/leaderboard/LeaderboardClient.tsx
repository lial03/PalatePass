"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Star, Trophy, Search, ChevronRight, Flame } from "lucide-react";
import { api, type LeaderboardEntry } from "../../lib/api";

/** Most common values first, so chips reflect where the community actually eats. */
function topValues(values: string[], max: number) {
  const counts = new Map<string, { label: string; n: number }>();
  for (const v of values) {
    const key = v.trim().toLowerCase();
    if (!key) continue;
    const prev = counts.get(key);
    counts.set(key, { label: prev?.label ?? v.trim(), n: (prev?.n ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, max).map((x) => x.label);
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFD700] shadow-lg shadow-yellow-400/40">
      <Trophy className="h-5 w-5 text-white" />
    </div>
  );
  if (rank === 2) return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#C0C0C0] shadow-md">
      <span className="font-serif text-sm font-black text-white">2</span>
    </div>
  );
  if (rank === 3) return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#CD7F32] shadow-md">
      <span className="font-serif text-sm font-black text-white">3</span>
    </div>
  );
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface">
      <span className="font-serif text-sm font-bold text-muted">{rank}</span>
    </div>
  );
}

function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, x: -20 },
        visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 280, damping: 26 } },
      }}
    >
      <Link
        href={`/restaurants/${entry.id}`}
        className={`group flex items-center gap-5 rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg ${entry.rank <= 3 ? "border-accent/20 bg-gradient-to-r from-accent/5 to-transparent hover:shadow-accent/10" : "border-border bg-surface hover:bg-surface-strong"}`}
      >
        <RankBadge rank={entry.rank} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="rounded-full border border-border bg-surface-strong px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-widest text-muted">
              {entry.cuisine}
            </span>
            {entry.sponsored && (
              <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-widest text-accent">
                Featured
              </span>
            )}
          </div>
          <h3 className="font-serif text-xl font-bold text-foreground group-hover:text-accent transition-colors truncate">
            {entry.name}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted">
            <MapPin className="h-3 w-3" /> {entry.city}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5">
            <Star className="h-3.5 w-3.5 fill-white text-white" />
            <span className="text-sm font-black text-white">{entry.averageScore.toFixed(1)}</span>
          </div>
          <span className="text-[0.65rem] font-medium text-muted">
            {entry.ratingCount} {entry.ratingCount === 1 ? "review" : "reviews"}
          </span>
        </div>

        <ChevronRight className="h-4 w-4 text-muted/80 group-hover:text-accent transition-colors shrink-0" />
      </Link>
    </motion.div>
  );
}

export default function LeaderboardClient() {
  const [city, setCity] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [cityInput, setCityInput] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["leaderboard", city, cuisine],
    queryFn: () => api.leaderboard.get({ city: city || undefined, cuisine: cuisine || undefined, limit: 25 }),
    staleTime: 60_000,
  });

  const entries = data?.data ?? [];

  // Unfiltered snapshot, used only to build filter chips that lead somewhere.
  const { data: overview } = useQuery({
    queryKey: ["leaderboard", "overview"],
    queryFn: () => api.leaderboard.get({ limit: 50 }),
    staleTime: 5 * 60_000,
  });
  const cityChips = topValues((overview?.data ?? []).map((e) => e.city), 12);
  const cuisineChips = topValues((overview?.data ?? []).map((e) => e.cuisine), 14);

  const handleCitySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCity(cityInput.trim());
  };

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 sm:px-10">
      {/* Header */}
      <div className="mb-12">
        <span className="rounded-full bg-accent/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-accent">
          Community Rankings
        </span>
        <h1 className="mt-6 font-serif text-5xl font-bold tracking-tight text-foreground md:text-6xl leading-[1.1]">
          City <span className="text-accent italic">rankings</span>
        </h1>
        <p className="mt-4 text-lg text-muted font-medium">
          The best-rated restaurants in each city, ranked by the community. One lucky 10 can&apos;t top the list.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-10 space-y-6">
        {/* City search */}
        <form onSubmit={handleCitySearch} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/80" />
            <input aria-label="City"
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Search a city..."
              className="w-full rounded-full border border-border bg-surface py-3.5 pl-11 pr-5 text-sm font-medium text-foreground outline-none focus:border-accent transition-colors"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-accent px-6 py-3.5 text-sm font-black text-white transition hover:bg-accent-strong"
          >
            Search
          </button>
          {city && (
            <button
              type="button"
              onClick={() => { setCity(""); setCityInput(""); }}
              className="rounded-full border border-border bg-surface px-5 py-3.5 text-sm font-bold text-muted transition hover:bg-surface-strong"
            >
              Clear
            </button>
          )}
        </form>

        {/* Quick city chips */}
        {cityChips.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cities">
          {cityChips.map((c) => (
            <button
              key={c}
              onClick={() => { const next = city === c ? "" : c; setCity(next); setCityInput(next); }}
              aria-pressed={city === c}
              className={`focus-gentle rounded-full border px-4 py-1.5 text-xs font-bold transition ${city === c ? "border-accent bg-accent text-white" : "border-border bg-surface text-muted hover:border-accent/50 hover:text-accent"}`}
            >
              {c}
            </button>
          ))}
        </div>
        )}

        {/* Cuisine filter */}
        {cuisineChips.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cuisines">
          <button
            onClick={() => setCuisine("")}
            aria-pressed={!cuisine}
            className={`focus-gentle rounded-full border px-4 py-1.5 text-xs font-bold transition ${!cuisine ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-muted hover:border-foreground/50"}`}
          >
            All cuisines
          </button>
          {cuisineChips.map((c) => (
            <button
              key={c}
              onClick={() => setCuisine(c === cuisine ? "" : c)}
              aria-pressed={cuisine === c}
              className={`focus-gentle rounded-full border px-4 py-1.5 text-xs font-bold transition ${cuisine === c ? "border-accent bg-accent text-white" : "border-border bg-surface text-muted hover:border-accent/50 hover:text-accent"}`}
            >
              {c}
            </button>
          ))}
        </div>
        )}
      </div>

      {/* Results header */}
      {(city || cuisine) && (
        <div className="mb-6 flex items-center gap-3">
          <Flame className="h-5 w-5 text-accent" />
          <p className="text-sm font-bold text-foreground">
            {city && <span>Top spots in <span className="text-accent">{city}</span></span>}
            {city && cuisine && <span> · </span>}
            {cuisine && <span className="text-accent">{cuisine}</span>}
            {entries.length > 0 && <span className="ml-2 text-muted font-medium">({entries.length} results)</span>}
          </p>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-surface-strong" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-section border border-dashed border-border bg-surface py-24 text-center"
        >
          <Trophy className="mx-auto mb-4 h-12 w-12 text-muted/20" />
          <p className="font-serif text-2xl font-bold text-foreground">
            No ranked spots yet{city ? ` in ${city}` : ""}.
          </p>
          <p className="mt-2 text-muted">
            Be the first to add and rate a restaurant here.
          </p>
          <Link
            href="/restaurants/add"
            className="focus-gentle mt-6 inline-flex items-center rounded-full bg-accent px-6 py-3 text-sm font-bold text-white shadow-md shadow-accent/20 transition hover:bg-accent-strong"
          >
            Add a restaurant
          </Link>
        </motion.div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${city}-${cuisine}`}
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.05 } }, hidden: {} }}
            className="space-y-3"
          >
            {entries.map((entry) => (
              <LeaderboardRow key={entry.id} entry={entry} />
            ))}
          </motion.div>
        </AnimatePresence>
      )}
    </main>
  );
}
