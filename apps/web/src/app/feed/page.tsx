"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Activity, Bookmark, Compass, Loader2, LocateFixed, MapPin, Sparkles, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "../../components/Avatar";
import { PeopleToFollow } from "../../components/PeopleToFollow";
import { CardGridSkeleton, CompactRestaurantCard } from "../../components/RestaurantCard";
import { useAuth } from "../../context/AuthContext";
import { api, type Recommendation } from "../../lib/api";
import { getRestaurantImage } from "../../lib/images";
import { authUrl } from "../../lib/navigation";

const tabButton = (active: boolean) =>
  `focus-gentle flex flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-[0.7rem] font-black uppercase tracking-wider transition-all sm:flex-none sm:flex-row sm:gap-2 sm:px-5 sm:py-2.5 sm:text-xs sm:tracking-[0.15em] ${
    active ? "bg-foreground text-background shadow-xl" : "text-muted hover:text-foreground"
  }`;

const gridItem = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 26 } },
};

/* ------------------------------------------------------------------------ */

function RecommendationCard({ rec, wishlistIds }: { rec: Recommendation; wishlistIds: string[] }) {
  const queryClient = useQueryClient();
  const isWishlisted = wishlistIds.includes(rec.restaurantId);

  const wishlistMutation = useMutation({
    mutationFn: (): Promise<unknown> =>
      isWishlisted ? api.wishlist.remove(rec.restaurantId) : api.wishlist.add(rec.restaurantId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
  });

  return (
    <div className="spotlight-card group relative flex h-[28rem] flex-col justify-end overflow-hidden rounded-[2rem] border border-border/60 bg-surface shadow-md transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-2 hover:border-accent/40 hover:shadow-[0_25px_50px_rgba(192,57,43,0.15)]">
      <Link href={`/restaurants/${rec.restaurantId}`} className="absolute inset-0 z-[5]" aria-label={rec.name} />
      <div
        className="pointer-events-none absolute -inset-px z-20 rounded-[inherit] opacity-0 mix-blend-overlay transition duration-300 group-hover:opacity-100"
        style={{ background: "radial-gradient(400px circle at var(--mouse-x, 0) var(--mouse-y, 0), rgba(255,255,255,0.8), transparent 40%)" }}
      />
      <Image
        src={getRestaurantImage({ id: rec.restaurantId, name: rec.name, cuisine: rec.cuisine })}
        alt=""
        fill
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/10" />

      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        <button
          onClick={(e) => {
            e.preventDefault();
            wishlistMutation.mutate();
          }}
          disabled={wishlistMutation.isPending}
          aria-pressed={isWishlisted}
          aria-label={isWishlisted ? "Remove from saved" : "Save for later"}
          className={`flex h-8 w-8 items-center justify-center rounded-full shadow-md backdrop-blur transition ${
            isWishlisted ? "bg-accent text-white" : "bg-white/95 text-muted hover:text-accent"
          }`}
        >
          {wishlistMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Bookmark className={`h-3.5 w-3.5 ${isWishlisted ? "fill-white" : ""}`} />
          )}
        </button>
        <div className="flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 shadow-md backdrop-blur">
          <Star className="h-4 w-4 fill-accent text-accent" />
          <span className="text-sm font-bold text-accent">{rec.networkAverageScore.toFixed(1)}</span>
        </div>
      </div>

      <div className="absolute left-4 top-4 z-10">
        <span className="rounded-full border border-white/30 bg-black/40 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-white shadow-sm backdrop-blur-md">
          {rec.cuisine}
        </span>
      </div>

      <div className="pointer-events-none relative z-10 p-6">
        <h2 className="font-serif text-3xl font-semibold leading-tight text-white">{rec.name}</h2>
        <div className="mt-2 flex items-center justify-between text-xs font-medium text-white/80">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {rec.city}
          </span>
          <span className="shrink-0">
            {rec.endorsementCount} {rec.endorsementCount === 1 ? "endorsement" : "endorsements"}
          </span>
        </div>

        {rec.endorsedBy.length > 0 && (
          <div className="mt-4 flex -space-x-2">
            {rec.endorsedBy.map((name) => (
              <div
                key={name}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface-strong bg-accent text-xs font-bold text-white shadow-sm"
                title={name}
              >
                {name.substring(0, 1).toUpperCase()}
              </div>
            ))}
          </div>
        )}

        {rec.sampleNotes[0] && (
          <div className="mt-4 rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-md">
            <p className="line-clamp-2 font-serif text-sm italic text-white/90">&ldquo;{rec.sampleNotes[0]}&rdquo;</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function SimilarRow() {
  const { data, isLoading } = useQuery({
    queryKey: ["recommendations", "similar"],
    queryFn: () => api.recommendations.similar(6),
  });
  const items = data?.data ?? [];
  if (isLoading || items.length === 0) return null;

  return (
    <section className="mt-20" aria-labelledby="similar-heading">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.25em] text-accent">
            <Sparkles className="h-3.5 w-3.5" /> Tuned to your palate
          </p>
          <h2 id="similar-heading" className="mt-2 font-serif text-3xl font-bold text-foreground md:text-4xl">
            Because you liked…
          </h2>
        </div>
        <p className="hidden max-w-xs text-right text-xs text-muted sm:block">
          Based on the cuisines and tags of the {data?.meta.basedOn} {data?.meta.basedOn === 1 ? "place" : "places"} you rated 7+.
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => (
          <CompactRestaurantCard key={r.id} restaurant={r} caption={r.reason} chips={r.sharedTags} />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */

type Coords = { lat: number; lng: number };
const RADII = [5, 15, 50] as const;

function NearbyTab() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [radiusKm, setRadiusKm] = useState<(typeof RADII)[number]>(15);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["recommendations", "nearby", coords?.lat.toFixed(3), coords?.lng.toFixed(3), radiusKm],
    queryFn: () => api.recommendations.nearby({ ...coords!, radiusKm, limit: 18 }),
    enabled: !!coords,
    staleTime: 5 * 60 * 1000,
  });

  function locate() {
    if (!("geolocation" in navigator)) {
      setGeoError("Your browser doesn't support location.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location access was blocked. Allow it in your browser settings to see places near you."
            : "We couldn't get your location. Please try again.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60 * 1000 },
    );
  }

  if (!coords) {
    return (
      <div className="relative overflow-hidden rounded-section border border-border bg-surface p-12 text-center shadow-premium md:p-16">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/10 text-accent ring-8 ring-accent/5">
          <Compass className="h-8 w-8" />
        </div>
        <h2 className="font-serif text-3xl font-bold text-foreground md:text-4xl">What&apos;s great near you?</h2>
        <p className="mx-auto mt-4 max-w-md text-base font-medium text-muted">
          Share your location to see the best-rated tables around you, ranked by the community. We only use it for this search.
        </p>
        <button
          onClick={locate}
          disabled={locating}
          className="focus-gentle mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-8 py-3.5 text-sm font-bold text-white shadow-md shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent-strong disabled:opacity-60"
        >
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          {locating ? "Finding you…" : "Use my location"}
        </button>
        {geoError && (
          <p role="alert" className="mx-auto mt-5 max-w-md text-sm font-medium text-red-600">
            {geoError}
          </p>
        )}
      </div>
    );
  }

  const items = data?.data ?? [];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-full border border-border bg-surface-strong p-1" role="group" aria-label="Search radius">
          {RADII.map((r) => (
            <button
              key={r}
              onClick={() => setRadiusKm(r)}
              aria-pressed={radiusKm === r}
              className={`rounded-full px-4 py-2 text-xs font-black transition ${
                radiusKm === r ? "bg-foreground text-background shadow" : "text-muted hover:text-foreground"
              }`}
            >
              {r} km
            </button>
          ))}
        </div>
        <button
          onClick={locate}
          disabled={locating}
          className="focus-gentle inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-bold text-muted transition hover:border-accent hover:text-accent"
        >
          {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />} Refresh location
        </button>
      </div>

      {isLoading ? (
        <CardGridSkeleton />
      ) : isError ? (
        <p className="rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-700">Couldn&apos;t load nearby places. Please try again.</p>
      ) : items.length === 0 ? (
        <div className="rounded-section border border-dashed border-border bg-surface px-6 py-20 text-center">
          <MapPin className="mx-auto mb-4 h-10 w-10 text-muted/20" />
          <p className="font-serif text-xl text-muted">Nothing on PalatePass within {radiusKm} km yet.</p>
          <p className="mt-2 text-sm text-muted/80">
            {radiusKm < 50 ? "Try a wider radius, or " : ""}
            <Link href="/restaurants/add" className="font-bold text-accent hover:underline">
              add a spot you love
            </Link>
            .
          </p>
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.05 } }, hidden: {} }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((r) => (
            <motion.div key={r.id} variants={gridItem}>
              <CompactRestaurantCard restaurant={r} distanceKm={r.distanceKm} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function timeAgo(dateStr: string) {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000));
  if (mins < 1) return "just now";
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
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border border-border bg-surface-strong" />
        ))}
      </div>
    );
  }

  if (followingCount === 0 || events.length === 0) {
    return (
      <>
        <PeopleToFollow />
        <div className="rounded-section border border-dashed border-border bg-surface py-20 text-center">
          <Activity className="mx-auto mb-4 h-10 w-10 text-muted/40" aria-hidden="true" />
          <p className="font-serif text-xl text-muted">
            {followingCount === 0 ? "Follow people to see their activity here." : "No recent activity from the people you follow."}
          </p>
        </div>
      </>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.04 } }, hidden: {} }}
      className="space-y-3"
    >
      {events.map((event) => (
        <motion.div
          key={event.id}
          variants={{ hidden: { opacity: 0, x: -12 }, visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 300, damping: 28 } } }}
          className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 transition-colors hover:bg-surface-strong"
        >
          <Link href={`/users/${event.user.id}`} aria-label={event.user.displayName}>
            <Avatar name={event.user.displayName} src={event.user.avatarUrl} size={40} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-foreground">
              <Link href={`/users/${event.user.id}`} className="transition-colors hover:text-accent">
                {event.user.displayName}
              </Link>
              {event.type === "rating" ? (
                <>
                  {" "}
                  rated{" "}
                  <Link href={`/restaurants/${event.restaurant.id}`} className="transition-colors hover:text-accent">
                    {event.restaurant.name}
                  </Link>
                  <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-accent px-2 py-0.5 text-xs font-black text-white">
                    <Star className="h-2.5 w-2.5 fill-white" /> {event.score}
                  </span>
                </>
              ) : (
                <>
                  {" "}
                  wants to visit{" "}
                  <Link href={`/restaurants/${event.restaurant.id}`} className="transition-colors hover:text-accent">
                    {event.restaurant.name}
                  </Link>
                  <Bookmark className="ml-1 inline h-3.5 w-3.5 text-accent" />
                </>
              )}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {event.restaurant.cuisine} · {event.restaurant.city}
              {event.type === "rating" && event.notes && (
                <span className="ml-2 italic">
                  &ldquo;{event.notes.slice(0, 60)}
                  {event.notes.length > 60 ? "…" : ""}&rdquo;
                </span>
              )}
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium text-muted/80">{timeAgo(event.timestamp)}</span>
        </motion.div>
      ))}
    </motion.div>
  );
}

/* ------------------------------------------------------------------------ */

function PicksTab() {
  const { data: feedData, isLoading, error } = useQuery({
    queryKey: ["recommendations", "feed"],
    queryFn: () => api.recommendations.feed(),
  });
  const { data: wishlistData } = useQuery({
    queryKey: ["wishlist", "ids"],
    queryFn: () => api.wishlist.ids(),
  });

  const recs = feedData?.data ?? [];
  const meta = feedData?.meta ?? null;
  const isFallback = (meta as { isDiscoveryFallback?: boolean } | null)?.isDiscoveryFallback === true;
  const wishlistIds = wishlistData?.ids ?? [];

  return (
    <>
      {!isLoading && (meta?.followingCount ?? 0) < 3 && <PeopleToFollow />}

      {error && (
        <div role="alert" className="mb-6 rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Couldn't load your feed."}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[28rem] animate-pulse rounded-[2rem] border border-border bg-surface-strong" />
          ))}
        </div>
      ) : recs.length === 0 ? (
        <div className="relative overflow-hidden rounded-section border border-accent/10 bg-white p-12 text-center shadow-premium md:p-20">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/10 text-accent ring-8 ring-accent/5">
            <Star className="h-8 w-8" />
          </div>
          <h2 className="font-serif text-3xl font-bold text-foreground md:text-4xl">
            {meta?.followingCount === 0 ? "Your feed starts with who you follow" : "Nothing new to recommend yet"}
          </h2>
          <p className="mx-auto mt-4 max-w-md text-base font-medium text-muted">
            {meta?.followingCount === 0
              ? "Follow a few people above to see their favourite spots here. Rating places you love also sharpens your picks."
              : "You've already rated everything the people you follow loved. Follow a few more people to see new picks."}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/restaurants"
              className="focus-gentle inline-flex items-center rounded-full bg-accent px-8 py-3.5 text-sm font-bold text-white shadow-md shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent-strong"
            >
              Explore restaurants
            </Link>
            <Link
              href="/leaderboard"
              className="focus-gentle inline-flex items-center rounded-full border border-border px-8 py-3.5 text-sm font-bold text-foreground transition hover:border-foreground"
            >
              See top rankings
            </Link>
          </div>
        </div>
      ) : (
        <>
          <p className="mb-4 text-xs font-medium text-muted">
            {isFallback
              ? `${recs.length} top-rated community ${recs.length === 1 ? "pick" : "picks"}`
              : `${recs.length} ${recs.length === 1 ? "pick" : "picks"} from ${meta?.followingCount} ${meta?.followingCount === 1 ? "person" : "people"} you follow`}
          </p>
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.06 } }, hidden: {} }}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {recs.map((rec) => (
              <motion.div key={rec.restaurantId} variants={gridItem}>
                <RecommendationCard rec={rec} wishlistIds={wishlistIds} />
              </motion.div>
            ))}
          </motion.div>
        </>
      )}

      <SimilarRow />
    </>
  );
}

/* ------------------------------------------------------------------------ */

export default function FeedPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"picks" | "nearby" | "activity">("picks");

  useEffect(() => {
    if (ready && !user) router.replace(authUrl("/login", "/feed"));
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" aria-label="Loading" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-10">
      <header className="mb-10 max-w-2xl">
        <span className="rounded-full bg-accent/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-accent">
          Your feed
        </span>
        <h1 className="mt-6 font-serif text-5xl font-bold leading-[1.1] tracking-tight text-foreground md:text-6xl">
          Your daily <span className="italic text-accent">feed</span>
        </h1>
        <p className="mt-4 text-lg font-medium text-muted">
          Hi {user.displayName.split(" ")[0]}. Here&apos;s what the people you follow loved, what&apos;s good nearby, and picks based on your taste.
        </p>
      </header>

      <div className="mb-10 flex w-full items-center gap-1 rounded-[1.75rem] border border-border bg-surface-strong p-1.5 shadow-inner sm:w-fit sm:rounded-full" role="tablist" aria-label="Feed sections">
        <button role="tab" aria-selected={activeTab === "picks"} onClick={() => setActiveTab("picks")} className={tabButton(activeTab === "picks")}>
          <Star className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" /> For you
        </button>
        <button role="tab" aria-selected={activeTab === "nearby"} onClick={() => setActiveTab("nearby")} className={tabButton(activeTab === "nearby")}>
          <Compass className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" /> Nearby
        </button>
        <button role="tab" aria-selected={activeTab === "activity"} onClick={() => setActiveTab("activity")} className={tabButton(activeTab === "activity")}>
          <Activity className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" /> Activity
        </button>
      </div>

      {activeTab === "picks" ? <PicksTab /> : activeTab === "nearby" ? <NearbyTab /> : <ActivityFeed />}
    </main>
  );
}
