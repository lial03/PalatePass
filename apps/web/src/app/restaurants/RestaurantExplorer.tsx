"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { APIProvider, useMapsLibrary } from "@vis.gl/react-google-maps";
import { AnimatePresence, motion } from "framer-motion";
import {
  Clock,
  Flame,
  LayoutGrid,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  Star,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LocationMap, type MapMarkerProps } from "../../components/Map";
import { api, type NearbyRestaurant, type Restaurant, type RestaurantSort } from "../../lib/api";
import { formatDistance } from "../../lib/format";
import { getRestaurantImage } from "../../lib/images";
import { useDebounced } from "../../lib/use-debounced";
import { UserSearch } from "../discover/UserSearch";

const POPULAR_CUISINES = [
  "Italian",
  "Japanese",
  "Mexican",
  "French",
  "Chinese",
  "Indian",
  "American",
  "Thai",
  "Mediterranean",
  "Greek",
  "Spanish",
  "Vietnamese",
  "Korean",
  "Middle Eastern",
  "Steakhouse",
  "Seafood",
  "Vegan",
  "Bakery",
  "Swahili",
  "West African",
  "Caribbean",
  "Ethiopian",
].sort();

function CuisineAutocomplete({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = value
    ? POPULAR_CUISINES.filter((c) =>
        c.toLowerCase().includes(value.toLowerCase()),
      )
    : POPULAR_CUISINES;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative group w-full sm:w-auto sm:flex-1 sm:min-w-40 sm:max-w-56">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted group-focus-within:text-accent transition-colors" />
      <input
        id="search-cuisine"
        type="text"
        placeholder="Cuisine"
        aria-label="Filter by cuisine"
        autoComplete="off"
        value={value}
        onFocus={() => setShowSuggestions(true)}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-full border border-border bg-background pl-10 pr-4 py-2.5 text-sm outline-none transition-all focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20 placeholder:text-muted/70 focus-gentle"
      />
      <AnimatePresence>
        {showSuggestions && filtered.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute left-0 right-0 top-full z-50 mt-2 max-h-60 overflow-auto rounded-ui border border-border bg-surface p-2 shadow-premium backdrop-blur-xl"
          >
            {filtered.map((cuisine) => (
              <button
                key={cuisine}
                type="button"
                onClick={() => {
                  onChange(cuisine);
                  setShowSuggestions(false);
                }}
                className="w-full rounded-xl px-4 py-2 text-left text-sm hover:bg-accent/10 hover:text-accent transition-colors"
              >
                {cuisine}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CityAutocomplete({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const placesLib = useMapsLibrary("places");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!placesLib || !inputRef.current) return;

    const autocomplete = new placesLib.Autocomplete(inputRef.current, {
      types: ["(cities)"],
      fields: ["name", "formatted_address"],
    });

    autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace();
      if (place.name) onChange(place.name);
    });

    return () => {
      google.maps.event.clearInstanceListeners(autocomplete);
    };
  }, [placesLib, onChange]);

  // Keep the uncontrolled input in sync when filters are cleared.
  useEffect(() => {
    if (inputRef.current && value === "") inputRef.current.value = "";
  }, [value]);

  return (
    <div className="relative group w-full sm:w-auto sm:flex-1 sm:min-w-40 sm:max-w-56">
      <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted group-focus-within:text-accent transition-colors" />
      <input
        ref={inputRef}
        type="text"
        placeholder="City"
        aria-label="Filter by city"
        defaultValue={value}
        // Typed text works too, not only Google suggestions (and without a Maps key).
        onKeyDown={(e) => {
          if (e.key === "Enter") onChange(e.currentTarget.value.trim());
        }}
        onBlur={(e) => onChange(e.currentTarget.value.trim())}
        className="w-full rounded-full border border-border bg-background pl-10 pr-4 py-2.5 text-sm outline-none transition-all focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20 placeholder:text-muted/70 focus-gentle"
      />
    </div>
  );
}

const PAGE_SIZE = 20;

type CardRestaurant = Pick<
  Restaurant,
  "id" | "name" | "cuisine" | "city" | "address" | "averageScore" | "ratingCount" | "sponsored" | "coverPhotoUrl" | "lat" | "lng"
> & { distanceKm?: number };

const SORTS: { id: RestaurantSort; label: string; icon: typeof Star }[] = [
  { id: "top", label: "Top rated", icon: Star },
  { id: "popular", label: "Most popular", icon: TrendingUp },
  { id: "new", label: "Newest", icon: Clock },
];

const RADII = [5, 15, 50];

type GeoState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "ready"; lat: number; lng: number }
  | { status: "error"; message: string };

type ExplorerCardProps = {
  restaurant: CardRestaurant;
  index: number;
  isHovered: boolean;
  onHover: (id: string | null) => void;
};

/**
 * Memoised so hovering one card re-renders only the two cards whose hover state
 * changed, not the whole grid. Entrance stagger lives on the wrapper; the hover
 * lift is plain CSS, so it never inherits the entrance delay.
 */
const ExplorerCard = memo(function ExplorerCard({ restaurant, index, isHovered, onHover }: ExplorerCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index % PAGE_SIZE, 8) * 0.04, duration: 0.35 }}
      onMouseEnter={() => onHover(restaurant.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div
        className={`spotlight-card relative group overflow-hidden rounded-card border shadow-premium transition-[transform,border-color,background-color,box-shadow] duration-300 ${
          isHovered ? "-translate-y-2 scale-[1.01] border-accent ring-2 ring-accent/20 bg-surface-strong" : "border-border bg-surface"
        }`}
      >
        <div
          className="pointer-events-none absolute -inset-px z-20 rounded-[inherit] opacity-0 transition duration-300 group-hover:opacity-100 mix-blend-overlay"
          style={{ background: "radial-gradient(400px circle at var(--mouse-x, 0) var(--mouse-y, 0), rgba(255,255,255,0.6), transparent 40%)" }}
        />
        <Link href={`/restaurants/${restaurant.id}`} className="focus-gentle block rounded-card">
          <div className="relative aspect-4/3 overflow-hidden">
            <Image
              src={getRestaurantImage(restaurant)}
              alt={restaurant.name}
              fill
              sizes="(min-width: 1280px) 384px, (min-width: 640px) 45vw, 100vw"
              priority={index < 2}
              className="object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent" />
            <div
              className="absolute left-5 top-5 flex h-12 min-w-12 items-center justify-center rounded-full bg-background px-2 shadow-xl"
              aria-label={restaurant.averageScore != null ? `Rated ${restaurant.averageScore.toFixed(1)} out of 10` : "Not rated yet"}
            >
              <span className={`font-serif text-sm font-black ${restaurant.averageScore != null ? "text-accent" : "text-muted"}`}>
                {restaurant.averageScore?.toFixed(1) ?? "New"}
              </span>
            </div>
            {restaurant.distanceKm != null && (
              <span className="absolute bottom-4 left-5 inline-flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                <Navigation className="h-3 w-3" aria-hidden="true" /> {formatDistance(restaurant.distanceKm)}
              </span>
            )}
            {restaurant.sponsored && (
              <span className="absolute right-6 top-6 rounded-full bg-white/95 px-3 py-1 text-[0.6rem] font-black uppercase tracking-widest text-amber-700 shadow">
                Sponsored
              </span>
            )}
          </div>
          <div className="p-8">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-black uppercase tracking-widest text-accent/80">{restaurant.cuisine}</span>
              <span className="h-1 w-1 rounded-full bg-border" />
              <span className="text-xs font-black uppercase tracking-widest text-muted">{restaurant.city}</span>
            </div>
            <h2 className="font-serif text-3xl font-bold text-foreground group-hover:text-accent transition-colors leading-tight">
              {restaurant.name}
            </h2>
            <p className="mt-2 flex items-center justify-between gap-3 text-sm text-muted font-medium">
              <span className="line-clamp-1">{restaurant.address}</span>
              <span className="shrink-0 text-xs font-bold">
                {restaurant.ratingCount} {restaurant.ratingCount === 1 ? "rating" : "ratings"}
              </span>
            </p>
          </div>
        </Link>
      </div>
    </motion.div>
  );
});

export default function RestaurantExplorer({
  initialQuery = "",
  initialCuisine = "",
  initialCity = "",
  initialSort = "top",
  initialNear = false,
}: {
  initialQuery?: string;
  initialCuisine?: string;
  initialCity?: string;
  initialSort?: RestaurantSort;
  initialNear?: boolean;
} = {}) {
  const [hoveredRestaurantId, setHoveredRestaurantId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"spots" | "people">("spots");
  const [view, setView] = useState<"grid" | "map">("grid");
  const [search, setSearch] = useState(initialQuery);
  const [cuisine, setCuisine] = useState(initialCuisine);
  const [city, setCity] = useState(initialCity);
  const [sort, setSort] = useState<RestaurantSort>(initialSort);
  const [nearMe, setNearMe] = useState(initialNear);
  const [radiusKm, setRadiusKm] = useState(15);
  const [geo, setGeo] = useState<GeoState>({ status: "idle" });

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGeo({ status: "error", message: "Your browser can't share your location." });
      return;
    }
    setGeo({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => setGeo({ status: "ready", lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        setGeo({
          status: "error",
          message:
            err.code === err.PERMISSION_DENIED
              ? "Location access is off. Allow it in your browser settings to see places near you."
              : "We couldn't find your location. Please try again.",
        }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }, []);

  const toggleNearMe = () => {
    if (nearMe) {
      setNearMe(false);
      return;
    }
    setNearMe(true);
    if (geo.status !== "ready") locate();
  };

  // Arriving with ?near=1 (e.g. from the home page) asks for location once.
  const askedOnMount = useRef(false);
  useEffect(() => {
    if (initialNear && !askedOnMount.current) {
      askedOnMount.current = true;
      const t = setTimeout(locate, 0);
      return () => clearTimeout(t);
    }
  }, [initialNear, locate]);

  const nearbyQuery = useQuery({
    queryKey: [
      "recommendations",
      "nearby",
      "explore",
      geo.status === "ready" ? geo.lat.toFixed(3) : null,
      geo.status === "ready" ? geo.lng.toFixed(3) : null,
      radiusKm,
    ],
    queryFn: () =>
      geo.status === "ready"
        ? api.recommendations.nearby({ lat: geo.lat, lng: geo.lng, radiusKm, limit: 30 })
        : Promise.resolve({ data: [] as NearbyRestaurant[], meta: { radiusKm, total: 0 } }),
    enabled: nearMe && geo.status === "ready",
    placeholderData: keepPreviousData,
  });

  // Don't hit the API on every keystroke.
  const debouncedSearch = useDebounced(search.trim(), 300);
  const debouncedCuisine = useDebounced(cuisine.trim(), 300);

  const {
    data,
    isLoading: loading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["restaurants", debouncedSearch, debouncedCuisine, city, sort],
    queryFn: ({ pageParam }) =>
      api.restaurants.list({
        query: debouncedSearch || undefined,
        cuisine: debouncedCuisine || undefined,
        city: city || undefined,
        sort,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled: !nearMe,
  });

  const listRestaurants = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);
  // Near-me results are filtered client-side by the same search/cuisine inputs.
  const nearbyRestaurants = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    const c = debouncedCuisine.toLowerCase();
    return (nearbyQuery.data?.data ?? []).filter(
      (r) =>
        (!q || r.name.toLowerCase().includes(q) || r.address.toLowerCase().includes(q)) &&
        (!c || r.cuisine.toLowerCase() === c),
    );
  }, [nearbyQuery.data, debouncedSearch, debouncedCuisine]);
  const restaurants: CardRestaurant[] = nearMe ? nearbyRestaurants : listRestaurants;
  const total = nearMe ? nearbyRestaurants.length : data?.pages[0]?.total ?? 0;
  const isLoadingResults = nearMe
    ? geo.status === "locating" || (geo.status === "ready" && nearbyQuery.isLoading)
    : loading;
  const resultsError = nearMe ? nearbyQuery.isError : isError;
  const hasFilters = !!(search || cuisine || city);

  const markers = useMemo<MapMarkerProps[]>(
    () =>
      restaurants
        .filter((r) => r.lat != null && r.lng != null)
        .map((r) => ({ id: r.id, lat: r.lat!, lng: r.lng!, title: r.name })),
    [restaurants],
  );

  const clearFilters = useCallback(() => {
    setSearch("");
    setCuisine("");
    setCity("");
  }, []);

  const userCenter = nearMe && geo.status === "ready" ? { lat: geo.lat, lng: geo.lng } : undefined;

  return (
    <APIProvider
      apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ""}
      libraries={["places"]}
    >
      <main className="min-h-screen bg-background pb-20 pt-10">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <header className="mb-14 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <span className="rounded-full bg-accent/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-accent">
                Explore
              </span>
              <h1 className="mt-6 font-serif text-5xl font-bold tracking-tight text-foreground md:text-7xl leading-[1.1]">
                Find your next <span className="text-accent italic">table</span>
              </h1>
              <p className="mt-4 text-lg text-muted font-medium">
                Explore great places to eat and the people who recommend them.
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 rounded-full border border-border bg-surface p-1.5 shadow-premium" role="tablist">
                <button
                  role="tab"
                  aria-selected={activeTab === "spots"}
                  onClick={() => setActiveTab("spots")}
                  className={`focus-gentle flex items-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase tracking-widest transition-all ${activeTab === "spots" ? "bg-foreground text-background shadow-lg" : "text-muted hover:text-foreground"}`}
                >
                  <Flame className="h-4 w-4" /> Spots
                </button>
                <button
                  role="tab"
                  aria-selected={activeTab === "people"}
                  onClick={() => setActiveTab("people")}
                  className={`focus-gentle flex items-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase tracking-widest transition-all ${activeTab === "people" ? "bg-foreground text-background shadow-lg" : "text-muted hover:text-foreground"}`}
                >
                  <Users className="h-4 w-4" /> People
                </button>
              </div>

              <Link
                href="/restaurants/add"
                aria-label="Add a restaurant"
                title="Add a restaurant"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-premium shadow-accent/20 transition hover:bg-accent-strong hover:-translate-y-1 focus-gentle"
              >
                <Plus className="h-6 w-6" />
              </Link>
            </div>
          </header>

          <AnimatePresence mode="wait">
            {activeTab === "spots" ? (
              <motion.div
                key="spots"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <div className="mb-10 flex flex-wrap items-center gap-4">
                  <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative group w-full sm:w-auto sm:flex-[2] sm:min-w-52">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted group-focus-within:text-accent transition-colors" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search restaurants"
                        aria-label="Search restaurants by name, city or address"
                        className="w-full rounded-full border border-border bg-background pl-10 pr-4 py-2.5 text-sm outline-none transition-all focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20 placeholder:text-muted/70 focus-gentle"
                      />
                    </div>
                    <CuisineAutocomplete value={cuisine} onChange={setCuisine} />
                    <CityAutocomplete value={city} onChange={setCity} />
                    {hasFilters && (
                      <button
                        onClick={clearFilters}
                        aria-label="Clear filters"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:rotate-90 focus-gentle"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex md:hidden rounded-full border border-border bg-surface p-1 shadow-sm">
                    <button
                      onClick={() => setView("grid")}
                      aria-label="Switch to grid view"
                      aria-pressed={view === "grid"}
                      className={`flex h-10 w-10 items-center justify-center rounded-full transition-all focus-gentle ${view === "grid" ? "bg-background text-accent shadow-sm" : "text-muted hover:text-foreground"}`}
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setView("map")}
                      aria-label="Switch to map view"
                      aria-pressed={view === "map"}
                      className={`flex h-10 w-10 items-center justify-center rounded-full transition-all focus-gentle ${view === "map" ? "bg-background text-accent shadow-sm" : "text-muted hover:text-foreground"}`}
                    >
                      <MapIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="-mt-4 mb-10 flex flex-wrap items-center gap-3">
                  <div
                    role="radiogroup"
                    aria-label="Sort restaurants"
                    className={`flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-sm ${nearMe ? "opacity-50" : ""}`}
                  >
                    {SORTS.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        role="radio"
                        aria-checked={!nearMe && sort === id}
                        disabled={nearMe}
                        onClick={() => setSort(id)}
                        className={`focus-gentle inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                          !nearMe && sort === id ? "bg-foreground text-background shadow" : "text-muted hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={toggleNearMe}
                    aria-pressed={nearMe}
                    className={`focus-gentle inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-bold transition ${
                      nearMe ? "border-accent bg-accent text-white shadow-md shadow-accent/20" : "border-border bg-surface text-foreground hover:border-accent hover:text-accent"
                    }`}
                  >
                    {geo.status === "locating" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Near me
                  </button>
                  {nearMe && geo.status === "ready" && (
                    <div role="radiogroup" aria-label="Distance" className="flex items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-sm">
                      {RADII.map((r) => (
                        <button
                          key={r}
                          role="radio"
                          aria-checked={radiusKm === r}
                          onClick={() => setRadiusKm(r)}
                          className={`focus-gentle rounded-full px-3 py-1.5 text-xs font-bold transition ${radiusKm === r ? "bg-foreground text-background" : "text-muted hover:text-foreground"}`}
                        >
                          {r} km
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {nearMe && geo.status === "error" && (
                  <div role="alert" className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                    <span>{geo.message}</span>
                    <button onClick={locate} className="focus-gentle rounded-full bg-amber-900 px-4 py-1.5 text-xs font-bold text-white">
                      Try again
                    </button>
                  </div>
                )}

                <div className="flex flex-col md:flex-row gap-10">
                  {/* Discovery list */}
                  <div className={`flex-1 md:w-3/5 ${view === "map" ? "hidden md:block" : "block"}`}>
                    {!isLoadingResults && restaurants.length > 0 && (
                      <p className="mb-5 text-xs font-bold uppercase tracking-widest text-muted" aria-live="polite">
                        {total} {total === 1 ? "spot" : "spots"}
                        {nearMe ? ` within ${radiusKm} km` : hasFilters ? " match" : ""}
                        {!nearMe && ` · ${SORTS.find((x) => x.id === sort)?.label.toLowerCase()}`}
                      </p>
                    )}
                    {nearMe && geo.status === "error" ? null : isLoadingResults ? (
                      <div className="grid gap-8 sm:grid-cols-2" aria-busy="true">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <div key={i} className="overflow-hidden rounded-card border border-border bg-surface">
                            <div className="aspect-4/3 animate-pulse bg-surface-strong" />
                            <div className="space-y-3 p-8">
                              <div className="h-3 w-1/3 animate-pulse rounded-full bg-surface-strong" />
                              <div className="h-7 w-3/4 animate-pulse rounded-full bg-surface-strong" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : resultsError ? (
                      <p role="alert" className="rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-700">
                        Couldn&apos;t load restaurants. Please refresh to try again.
                      </p>
                    ) : restaurants.length > 0 ? (
                      <>
                        <div className="grid gap-8 sm:grid-cols-2">
                          {restaurants.map((restaurant, i) => (
                            <ExplorerCard
                              key={restaurant.id}
                              restaurant={restaurant}
                              index={i}
                              isHovered={hoveredRestaurantId === restaurant.id}
                              onHover={setHoveredRestaurantId}
                            />
                          ))}
                        </div>
                        {!nearMe && hasNextPage && (
                          <button
                            onClick={() => void fetchNextPage()}
                            disabled={isFetchingNextPage}
                            className="focus-gentle mx-auto mt-12 flex items-center gap-2 rounded-full border border-border bg-surface px-8 py-3.5 text-xs font-black uppercase tracking-[0.2em] text-muted shadow-sm transition hover:border-accent hover:text-accent disabled:opacity-60"
                          >
                            {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                            {isFetchingNextPage ? "Loading" : `Show more (${total - restaurants.length} left)`}
                          </button>
                        )}
                      </>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative overflow-hidden rounded-section border border-border bg-linear-to-b from-surface to-background px-6 py-24 text-center shadow-premium"
                      >
                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/30 to-transparent" />
                        <div className="relative z-10 flex flex-col items-center">
                          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-accent/5 text-accent shadow-inner ring-1 ring-accent/10">
                            <Search className="h-8 w-8" />
                          </div>
                          <h3 className="font-serif text-3xl font-bold tracking-tight text-foreground md:text-4xl">
                            {nearMe
                              ? `Nothing rated within ${radiusKm} km yet.`
                              : hasFilters
                                ? "No spots match those filters."
                                : "No spots yet."}
                          </h3>
                          <p className="mt-4 max-w-md text-base text-muted">
                            {nearMe
                              ? radiusKm < 50
                                ? "Try a wider distance, or add a place you love nearby."
                                : "Be the first to put your area on the map."
                              : hasFilters
                                ? "Try a different search, or add the place yourself so others can find it."
                                : "Be the first to add a place you love."}
                          </p>
                          <div className="mt-8 flex flex-wrap justify-center gap-3">
                            {nearMe && radiusKm < 50 && (
                              <button
                                onClick={() => setRadiusKm(radiusKm === 5 ? 15 : 50)}
                                className="focus-gentle rounded-full border border-border px-6 py-3 text-sm font-bold text-foreground transition hover:border-foreground"
                              >
                                Search {radiusKm === 5 ? 15 : 50} km
                              </button>
                            )}
                            {!nearMe && hasFilters && (
                              <button
                                onClick={clearFilters}
                                className="focus-gentle rounded-full border border-border px-6 py-3 text-sm font-bold text-foreground transition hover:border-foreground"
                              >
                                Clear filters
                              </button>
                            )}
                            <Link
                              href="/restaurants/add"
                              className="focus-gentle rounded-full bg-accent px-6 py-3 text-sm font-bold text-white shadow-md shadow-accent/20 transition hover:bg-accent-strong"
                            >
                              Add a restaurant
                            </Link>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Discovery map */}
                  <div className={`flex-1 md:w-2/5 ${view === "grid" ? "hidden md:block" : "block"} md:sticky md:top-32 md:h-[calc(100vh-16rem)]`}>
                    <div className="h-[60vh] md:h-full overflow-hidden rounded-section border border-border shadow-2xl">
                      <LocationMap
                        markers={markers}
                        center={userCenter}
                        hoveredMarkerId={hoveredRestaurantId}
                        onMarkerHover={setHoveredRestaurantId}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="people"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <UserSearch />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </APIProvider>
  );
}
