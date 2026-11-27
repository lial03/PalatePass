"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { authUrl } from "../lib/navigation";
import { api } from "../lib/api";
import { Avatar } from "./Avatar";

/**
 * Cold-start helper: the community's most active reviewers, one tap to follow.
 * Hidden when there's nobody to suggest.
 */
export function PeopleToFollow({ title = "People to follow", limit = 6 }: { title?: string; limit?: number }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const pathname = usePathname() ?? "/";
  const [followed, setFollowed] = useState<Set<string>>(new Set());
  const { data, isLoading } = useQuery({
    queryKey: ["users", "suggested", limit, user?.id ?? "guest"],
    queryFn: () => api.users.suggested(limit),
    staleTime: 5 * 60 * 1000,
  });

  const follow = useMutation({
    mutationFn: (id: string) => api.users.follow(id),
    onSuccess: (_res, id) => {
      setFollowed((prev) => new Set(prev).add(id));
      // New follows change what the feed and activity tabs can show.
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      void queryClient.invalidateQueries({ queryKey: ["activity-feed"] });
    },
  });

  const people = data?.data ?? [];
  if (!isLoading && people.length === 0) return null;

  return (
    <section aria-labelledby="ptf-heading" className="mb-10 rounded-section border border-border bg-surface p-6 shadow-sm sm:p-8">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/10 text-accent">
          <Users className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 id="ptf-heading" className="font-serif text-2xl font-bold text-foreground">{title}</h2>
          <p className="text-sm text-muted">The community&apos;s most active reviewers. Follow a few to fill your feed.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-surface-strong" />
          ))}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => {
            const isFollowed = followed.has(p.id);
            const pending = follow.isPending && follow.variables === p.id;
            return (
              <li key={p.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-background/60 p-3">
                <Link href={`/users/${p.id}`} className="focus-gentle flex min-w-0 flex-1 items-center gap-3 rounded-xl">
                  <Avatar name={p.displayName} src={p.avatarUrl} size={44} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">{p.displayName}</p>
                    <p className="text-xs text-muted">
                      {p.ratingCount} {p.ratingCount === 1 ? "rating" : "ratings"} · {p.followerCount}{" "}
                      {p.followerCount === 1 ? "follower" : "followers"}
                    </p>
                  </div>
                </Link>
                {!user ? (
                  <Link
                    href={authUrl("/register", pathname)}
                    className="focus-gentle inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-accent/20 transition hover:bg-accent-strong"
                    aria-label={`Sign up to follow ${p.displayName}`}
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Follow
                  </Link>
                ) : (
                <button
                  onClick={() => follow.mutate(p.id)}
                  disabled={isFollowed || pending}
                  aria-label={isFollowed ? `Following ${p.displayName}` : `Follow ${p.displayName}`}
                  className={`focus-gentle inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    isFollowed ? "bg-surface-strong text-muted" : "bg-accent text-white shadow-sm shadow-accent/20 hover:bg-accent-strong"
                  }`}
                >
                  {pending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : isFollowed ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isFollowed ? "Following" : "Follow"}
                </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {follow.isError && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-600">
          Couldn&apos;t follow right now. Please try again.
        </p>
      )}
    </section>
  );
}
