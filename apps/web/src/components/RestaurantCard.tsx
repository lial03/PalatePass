import { MapPin, Navigation, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDistance } from "../lib/format";
import { getRestaurantImage } from "../lib/images";

type CompactRestaurantCardProps = {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    averageScore: number | null;
    ratingCount: number;
    sponsored?: boolean;
    coverPhotoUrl?: string | null;
  };
  /** Small line under the name, e.g. "Because you loved X". */
  caption?: string;
  distanceKm?: number;
  chips?: string[];
};

/** Compact, image-led card used by recommendation rows (nearby, similar). */
export function CompactRestaurantCard({ restaurant, caption, distanceKm, chips }: CompactRestaurantCardProps) {
  return (
    <Link
      href={`/restaurants/${restaurant.id}`}
      className="focus-gentle group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface shadow-sm transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-premium"
    >
      <div className="relative aspect-16/10 overflow-hidden">
        <Image
          src={getRestaurantImage(restaurant)}
          alt=""
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent" />
        <span className="absolute left-3 top-3 rounded-full border border-white/30 bg-black/40 px-3 py-1 text-[0.6rem] font-bold uppercase tracking-widest text-white backdrop-blur-md">
          {restaurant.cuisine}
        </span>
        {restaurant.averageScore !== null && (
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-black text-accent shadow">
            <Star className="h-3 w-3 fill-accent" aria-hidden="true" /> {restaurant.averageScore.toFixed(1)}
          </span>
        )}
        {distanceKm !== undefined && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-foreground shadow">
            <Navigation className="h-3 w-3 text-accent" />
            {formatDistance(distanceKm)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-serif text-xl font-bold leading-tight text-foreground transition-colors group-hover:text-accent">
          {restaurant.name}
        </h3>
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-muted">
          <MapPin className="h-3 w-3" aria-hidden="true" /> {restaurant.city}
          <span className="mx-1 text-muted/80" aria-hidden="true">·</span>
          {restaurant.ratingCount} {restaurant.ratingCount === 1 ? "rating" : "ratings"}
          {restaurant.sponsored && <span className="ml-auto text-[0.6rem] font-black uppercase tracking-widest text-amber-700">Sponsored</span>}
        </p>
        {caption && <p className="mt-3 text-xs font-semibold italic text-accent">{caption}</p>}
        {chips && chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <span key={c} className="rounded-full bg-accent/5 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-accent">
                {c}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="aspect-16/10 animate-pulse bg-surface-strong" />
          <div className="space-y-2 p-5">
            <div className="h-5 w-2/3 animate-pulse rounded-full bg-surface-strong" />
            <div className="h-3 w-1/3 animate-pulse rounded-full bg-surface-strong" />
          </div>
        </div>
      ))}
    </div>
  );
}
