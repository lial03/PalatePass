"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Star, MapPin, Bookmark, Loader2, Activity } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { api, type Recommendation } from "../../lib/api";

function getPlaceholderImage(id: string) {
  return `https://picsum.photos/seed/${id}/800/600`;
}

function RecommendationCard({ rec, wishlistIds }: { rec: Recommendation; wishlistIds: string[] }) {
  const queryClient = useQueryClient();
  const isWishlisted = wishlistIds.includes(rec.restaurantId);

  const wishlistMutation = useMutation({
    mutationFn: (): Promise<unknown> =>
      isWishlisted ? api.wishlist.remove(rec.restaurantId) : api.wishlist.add(rec.restaurantId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
  });

  return (
    <div className="spotlight-card group relative flex h-[28rem] flex-col justify-end overflow-hidden rounded-[2rem] border border-border/60 bg-surface shadow-md transition-all duration-300 hover:-translate-y-2 hover:border-accent/40 hover:shadow-[0_25px_50px_rgba(192,57,43,0.15)]">
      <Link href={`/restaurants/${rec.restaurantId}`} className="absolute inset-0 z-[5]" aria-label={rec.name} />
      <div
        className="pointer-events-none absolute -inset-px z-20 rounded-[inherit] opacity-0 transition duration-300 group-hover:opacity-100 mix-blend-overlay"
        style={{ background: "radial-gradient(400px circle at var(--mouse-x, 0) var(--mouse-y, 0), rgba(255,255,255,0.8), transparent 40%)" }}
      />
      {/* Background Image Overlay */}
      <div 
        className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
        style={{ backgroundImage: `url(${getPlaceholderImage(rec.restaurantId)})` }}
      />
      <div className="absolute inset-x-0 bottom-0 top-0 bg-gradient-to-t from-black via-black/50 to-black/10 transition-opacity duration-300 group-hover:opacity-90" />

      {/* Top badges */}
      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        <button
          onClick={(e) => { e.preventDefault(); wishlistMutation.mutate(); }}
          disabled={wishlistMutation.isPending}
          className={`flex h-8 w-8 items-center justify-center rounded-full shadow-md backdrop-blur transition ${isWishlisted ? "bg-accent text-white" : "bg-white/95 text-muted hover:text-accent"}`}
          title={isWishlisted ? "Remove from Want to Visit" : "Want to Visit"}
        >
          {wishlistMutation.isPending
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <Bookmark className={`h-3.5 w-3.5 ${isWishlisted ? "fill-white" : ""}`} />}
        </button>
        <div className="flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 shadow-md backdrop-blur">
           <Star className="h-4 w-4 fill-accent text-accent" />
           <span className="text-sm font-bold text-accent">{rec.networkAverageScore.toFixed(1)}</span>
        </div>
      </div>

      <div className="absolute left-4 top-4 z-10 flex gap-2">
        <span className="rounded-full border border-white/30 bg-black/40 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-white shadow-sm backdrop-blur-md">
          {rec.cuisine}
        </span>
      </div>

      {/* Content */}
      <div className="pointer-events-none relative z-10 p-6">
        <h2 className="font-serif text-3xl font-semibold leading-tight text-white transition-colors group-hover:text-[#fdfbfa]">
          {rec.name}
        </h2>
        <div className="mt-2 flex items-center justify-between text-xs font-medium text-white/80">
          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {rec.city}</span>
          <span className="shrink-0">{rec.endorsementCount} {rec.endorsementCount === 1 ? "friend" : "friends"}</span>
        </div>

        {rec.endorsedBy.length > 0 && (
          <div className="mt-4 flex -space-x-2">
            {rec.endorsedBy.map((name, i) => (
               <div key={i} className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface-strong bg-accent text-xs font-bold text-white shadow-sm" title={name}>
                 {name.substring(0, 1).toUpperCase()}
               </div>
            ))}
          </div>
        )}

        {rec.sampleNotes[0] && (
          <div className="mt-4 rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-md">
             <p className="line-clamp-2 font-serif text-sm italic text-white/90">
               &ldquo;{rec.sampleNotes[0]}&rdquo;
             </p>
          </div>
        )}
      </div>
    </div>
  );
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function ActivityFeed() {
  const { data, isLoading } = useQuery({
    queryKey: ["activity-feed"],
    queryFn: () => api.activity.feed(40),
  });

  const events = data?.data ?? [];
  const followingCount = data?.meta.followingCount ?? 0;

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border border-border bg-surface-strong" />
        ))}
      </div>
    );
  }

  if (followingCount === 0 || events.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-section border border-dashed border-border bg-surface py-20 text-center"
      >
        <Activity className="mx-auto mb-4 h-10 w-10 text-muted/20" />
        <p className="font-serif text-xl text-muted/60">
          {followingCount === 0
            ? "Follow people to see their activity here."
            : "No recent activity from the people you follow."}
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.06 } }, hidden: {} }}
      className="space-y-3"
    >
      {events.map((event) => (
        <motion.div
          key={event.id}
          variants={{ hidden: { opacity: 0, x: -16 }, visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 300, damping: 28 } } }}
          className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 transition hover:bg-surface-strong"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white text-sm font-black">
            {event.user.displayName[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-foreground">
              <Link href={`/users/${event.user.id}`} className="hover:text-accent transition-colors">
                {event.user.displayName}
              </Link>
              {event.type === "rating" ? (
                <>
                  {" "}rated{" "}
                  <Link href={`/restaurants/${event.restaurant.id}`} className="hover:text-accent transition-colors">
                    {event.restaurant.name}
                  </Link>
                  <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-accent px-2 py-0.5 text-xs font-black text-white">
                    <Star className="h-2.5 w-2.5 fill-white" /> {event.score}
                  </span>
                </>
              ) : (
                <>
                  {" "}wants to visit{" "}
                  <Link href={`/restaurants/${event.restaurant.id}`} className="hover:text-accent transition-colors">
                    {event.restaurant.name}
                  </Link>
                  <Bookmark className="ml-1 inline h-3.5 w-3.5 text-accent" />
                </>
              )}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {event.restaurant.cuisine} · {event.restaurant.city}
              {event.type === "rating" && event.notes && (
                <span className="ml-2 italic">&ldquo;{event.notes.slice(0, 60)}{event.notes.length > 60 ? "…" : ""}&rdquo;</span>
              )}
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium text-muted/60">{timeAgo(event.timestamp)}</span>
        </motion.div>
      ))}
    </motion.div>
  );
}

export default function FeedPage() {
  const { user, ready } = useAuth();
  const [activeTab, setActiveTab] = useState<"picks" | "activity">("picks");

  const { data: feedData, isLoading, error: queryError } = useQuery({
    queryKey: ["feed"],
    queryFn: () => api.recommendations.feed(),
    enabled: ready && !!user,
  });

  const { data: wishlistData } = useQuery({
    queryKey: ["wishlist", "ids"],
    queryFn: () => api.wishlist.ids(),
    enabled: ready && !!user,
  });

  const recs = feedData?.data ?? [];
  const meta = feedData?.meta ?? null;
  const isFallback = (meta as { isDiscoveryFallback?: boolean })?.isDiscoveryFallback === true;
  const wishlistIds = wishlistData?.ids ?? [];
  const loading = isLoading;
  const error = queryError instanceof Error ? queryError.message : null;

  if (!ready || (ready && !user)) return null;

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-10">
      <header className="mb-10 max-w-2xl">
        <span className="rounded-full bg-accent/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-accent">
          {isFallback ? "Tastemakers' Picks" : "Curated Network"}
        </span>
        <h1 className="mt-6 font-serif text-5xl font-bold tracking-tight text-foreground md:text-6xl leading-[1.1]">
          {isFallback ? "Discover Great Tables" : <>Your Daily <span className="text-accent italic">Feed</span></>}
        </h1>
        {user && (
          <p className="mt-4 text-lg text-muted font-medium">
            {isFallback
              ? "You aren't following anyone yet! Explore these editor picks and start building your trust graph."
              : `Hi ${user.displayName} — discover world-class tables recommended by the people you trust.`}
          </p>
        )}
      </header>

      {/* Tab switcher */}
      <div className="mb-10 flex items-center gap-2 rounded-full bg-surface-strong p-1.5 border border-border shadow-inner w-fit">
        <button
          onClick={() => setActiveTab("picks")}
          className={`flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-[0.15em] transition-all ${activeTab === "picks" ? "bg-foreground text-background shadow-xl" : "text-muted hover:text-foreground"}`}
        >
          <Star className="h-3.5 w-3.5" /> Picks
        </button>
        <button
          onClick={() => setActiveTab("activity")}
          className={`flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-[0.15em] transition-all ${activeTab === "activity" ? "bg-foreground text-background shadow-xl" : "text-muted hover:text-foreground"}`}
        >
          <Activity className="h-3.5 w-3.5" /> Activity
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {activeTab === "activity" ? (
        <ActivityFeed />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl border border-border bg-surface-strong" />
          ))}
        </div>
      ) : recs.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-section border border-accent/10 bg-white p-12 text-center shadow-premium md:p-20"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-accent/5 via-transparent to-transparent pointer-events-none" />
          <div className="relative z-10 flex flex-col items-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/10 text-accent ring-8 ring-accent/5">
              <Star className="h-8 w-8" />
            </div>
            <h2 className="font-serif text-3xl font-bold text-foreground md:text-4xl">
              {meta?.followingCount === 0 ? "Unlock your curated feed" : "No high-rated picks yet"}
            </h2>
            <p className="mt-4 max-w-md text-base font-medium text-muted">
              {meta?.followingCount === 0
                ? "Follow friends, chefs, and tastemakers to discover their favorite dining spots right here."
                : "The people you follow haven't endorsed anything yet. Be the first to share a great table!"}
            </p>
            <Link
              href="/restaurants"
              className="mt-8 inline-flex items-center rounded-full bg-accent px-8 py-3.5 text-sm font-bold text-white shadow-md shadow-accent/20 transition-all duration-300 hover:-translate-y-1 hover:bg-accent-strong hover:shadow-lg hover:shadow-accent/40 focus-gentle cursor-pointer"
            >
              Explore Restaurants
            </Link>
          </div>
        </motion.div>
      ) : (
        <>
          {meta && !isFallback && (
            <p className="mb-4 text-xs text-muted">
              {recs.length} picks from {meta.followingCount}{" "}
              {meta.followingCount === 1 ? "person" : "people"} you follow
            </p>
          )}
          {meta && isFallback && (
            <p className="mb-4 text-xs text-muted">
              Showing {recs.length} global top-rated community picks.
            </p>
          )}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.1 } }, hidden: {} }}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {recs.map((rec) => (
              <motion.div
                key={rec.restaurantId}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
                }}
              >
                <RecommendationCard rec={rec} wishlistIds={wishlistIds} />
              </motion.div>
            ))}
          </motion.div>
        </>
      )}
    </main>
  );
}
