"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Loader2, X } from "lucide-react";
import Link from "next/link";
import { CardGridSkeleton, CompactRestaurantCard } from "../../../components/RestaurantCard";
import { api } from "../../../lib/api";

/** The signed-in user's "want to try" list (wishlist). Only rendered on your own profile. */
export function SavedTab() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["wishlist", "items"],
    queryFn: () => api.wishlist.get(),
  });

  const remove = useMutation({
    mutationFn: (restaurantId: string) => api.wishlist.remove(restaurantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });

  const items = data?.data ?? [];

  if (isLoading) return <CardGridSkeleton count={3} />;

  if (isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-700">
        Couldn&apos;t load your saved places.
        <button onClick={() => void refetch()} className="focus-gentle rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white">
          Try again
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-section border border-dashed border-border bg-surface px-6 py-20 text-center">
        <Bookmark className="mx-auto mb-4 h-10 w-10 text-muted/40" aria-hidden="true" />
        <p className="font-serif text-2xl text-foreground">Nothing saved yet.</p>
        <p className="mx-auto mt-2 max-w-sm text-muted">
          Tap the bookmark on any restaurant to keep a list of places you want to try.
        </p>
        <Link
          href="/restaurants"
          className="focus-gentle mt-8 inline-flex rounded-full bg-accent px-6 py-3 text-sm font-bold text-white shadow-md shadow-accent/20 transition hover:bg-accent-strong"
        >
          Explore restaurants
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-6 text-xs font-bold uppercase tracking-widest text-muted">
        {items.length} {items.length === 1 ? "place" : "places"} to try
      </p>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className="relative">
            <CompactRestaurantCard restaurant={item.restaurant} />
            <button
              onClick={() => remove.mutate(item.restaurant.id)}
              disabled={remove.isPending && remove.variables === item.restaurant.id}
              aria-label={`Remove ${item.restaurant.name} from saved`}
              className="focus-gentle absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              {remove.isPending && remove.variables === item.restaurant.id ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <X className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
