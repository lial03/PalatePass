"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Bike,
  Bookmark,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronLeft,
  DollarSign,
  Edit3,
  Info,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  QrCode,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Tag as TagIcon,
  Trash2,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "../../../components/Avatar";
import { Modal } from "../../../components/Modal";
import { ShareQr } from "../../../components/ShareQr";
import { TagList, TagPicker } from "../../../components/TagPicker";
import { useAuth } from "../../../context/AuthContext";
import { buildAffiliateUrl, trackAffiliateClick, type AffiliatePartner } from "../../../lib/affiliate";
import { api, type RatingSummary, type Restaurant } from "../../../lib/api";
import { getRestaurantImage } from "../../../lib/images";
import { authUrl } from "../../../lib/navigation";
import { useClientValue } from "../../../lib/use-client-value";

const BUDGET_TIERS = [
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "mid", label: "Mid-Range", icon: Wallet },
  { id: "premium", label: "Premium", icon: DollarSign },
  { id: "luxury", label: "Luxury", icon: DollarSign },
] as const;

type BudgetTier = (typeof BUDGET_TIERS)[number]["id"];

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span className="text-xs font-semibold text-muted">No ratings yet</span>;
  return (
    <div className="flex items-center gap-2" aria-label={`Average score ${score.toFixed(1)} out of 10`}>
      <div className="flex gap-0.5" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((s) => (
          <Star
            key={s}
            className={`h-3 w-3 ${s <= Math.round(score) ? "fill-accent text-accent" : "fill-muted/20 text-muted/20"}`}
          />
        ))}
      </div>
      <span className="text-sm font-bold text-accent">{score.toFixed(1)}</span>
    </div>
  );
}

function relativeDate(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

const sectionLabel = "flex items-center gap-2.5 text-xs font-black uppercase tracking-[0.2em] text-muted/70";

/* -------------------------------------------------------------------------- */
/*  Rating form — mounted fresh each time the modal opens, so it can prefill  */
/* -------------------------------------------------------------------------- */

function RatingForm({
  restaurantId,
  existing,
  onDone,
}: {
  restaurantId: string;
  existing: RatingSummary | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [score, setScore] = useState<number | null>(existing?.score ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [budgetTier, setBudgetTier] = useState<BudgetTier | "">(existing?.budgetTier ?? "");
  const [budgetAmount, setBudgetAmount] = useState(existing?.budgetAmount?.toString() ?? "");
  const [budgetCurrency, setBudgetCurrency] = useState(existing?.budgetCurrency ?? "USD");
  const [photoUrls, setPhotoUrls] = useState<string[]>(existing?.photoUrls ?? []);

  const submit = useMutation({
    mutationFn: () =>
      api.restaurants.rate(restaurantId, {
        score: score!,
        notes: notes.trim() || undefined,
        tags,
        budgetTier: budgetTier || undefined,
        budgetAmount: budgetAmount ? parseInt(budgetAmount, 10) : undefined,
        budgetCurrency: budgetAmount ? budgetCurrency : undefined,
        photoUrls,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["restaurant", restaurantId] });
      void queryClient.invalidateQueries({ queryKey: ["restaurant-analytics", restaurantId] });
      void queryClient.invalidateQueries({ queryKey: ["tags"] });
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      onDone();
    },
  });

  function openUploader() {
    if (!window.cloudinary) return;
    window.cloudinary
      .createUploadWidget(
        {
          cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "demo",
          uploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "palatepass_unsigned",
          multiple: true,
          resourceType: "image",
          maxFiles: 5,
          cropping: true,
          showSkipCropButton: true,
          styles: { palette: { theme: "black" } },
        },
        (error, result) => {
          if (!error && result && result.event === "success") {
            setPhotoUrls((prev) => [...prev, result.info.secure_url].slice(0, 10));
          }
        },
      )
      .open();
  }

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
      <div className="space-y-10">
        <div className="space-y-4">
          <label className={sectionLabel}>
            <Star className="h-4 w-4" /> Your score (1–10)
          </label>
          <div className="grid grid-cols-5 gap-2.5 sm:flex sm:flex-wrap" role="radiogroup" aria-label="Score">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                role="radio"
                aria-checked={score === num}
                onClick={() => setScore(num)}
                className={`focus-gentle h-12 w-full rounded-2xl font-serif text-lg font-black transition-all duration-150 sm:w-12 ${
                  score === num
                    ? "scale-110 bg-accent text-white shadow-xl shadow-accent/30 ring-4 ring-accent/15"
                    : "border border-border bg-white text-foreground/50 hover:border-accent/50 hover:text-accent"
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <label className={sectionLabel}>
            <TagIcon className="h-4 w-4" /> Describe it in tags
          </label>
          <TagPicker value={tags} onChange={setTags} />
        </div>

        <div className="space-y-4">
          <label className={sectionLabel}>
            <Wallet className="h-4 w-4" /> Spend &amp; budget
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {BUDGET_TIERS.map((tier) => (
              <button
                key={tier.id}
                type="button"
                aria-pressed={budgetTier === tier.id}
                onClick={() => setBudgetTier(budgetTier === tier.id ? "" : tier.id)}
                className={`focus-gentle flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-4 transition-all ${
                  budgetTier === tier.id
                    ? "border-accent bg-accent text-white shadow-lg shadow-accent/20"
                    : "border-border bg-white text-foreground/50 hover:border-accent/40 hover:text-accent"
                }`}
              >
                <tier.icon className={`h-5 w-5 ${budgetTier === tier.id ? "text-white" : "text-accent/40"}`} />
                <span className="text-[0.65rem] font-black uppercase tracking-[0.12em]">{tier.label}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <div className="group relative flex-1">
              <DollarSign className="absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/25 transition-colors group-focus-within:text-accent" />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                placeholder="Spend per person"
                aria-label="Amount spent"
                className="w-full rounded-ui border border-border bg-white/60 py-4 pl-12 pr-5 font-bold text-foreground outline-none transition-all placeholder:font-normal placeholder:text-muted/40 focus:border-accent/50 focus:ring-4 focus:ring-accent/5"
              />
            </div>
            <select
              value={budgetCurrency}
              onChange={(e) => setBudgetCurrency(e.target.value)}
              aria-label="Currency"
              className="cursor-pointer appearance-none rounded-ui border border-border bg-white/60 px-6 py-4 font-bold text-foreground outline-none transition-all focus:border-accent/50"
            >
              {["USD", "EUR", "GBP", "KES", "RWF", "NGN", "ZAR"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-10">
        <div className="space-y-4">
          <label htmlFor="rating-notes" className={sectionLabel}>
            <MessageSquare className="h-4 w-4" /> Your notes
          </label>
          <textarea
            id="rating-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            placeholder="What should your friends order? What's the vibe?"
            className="min-h-44 w-full resize-none rounded-ui border border-border bg-white/60 p-6 font-serif text-lg italic leading-relaxed text-foreground outline-none transition-all placeholder:text-muted/40 focus:border-accent/50 focus:ring-4 focus:ring-accent/5"
          />
          <p className="text-right text-xs text-muted/60">{notes.length}/1000</p>
        </div>

        <div className="space-y-4">
          <label className={sectionLabel}>
            <Camera className="h-4 w-4" /> Photos
          </label>
          <div className="flex flex-wrap gap-3">
            {photoUrls.map((url, i) => (
              <div key={url} className="group relative h-20 w-20 overflow-hidden rounded-2xl border border-border shadow-md">
                <Image src={url} alt={`Upload ${i + 1}`} fill sizes="80px" className="object-cover" />
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => setPhotoUrls((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute inset-0 flex items-center justify-center bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={openUploader}
              className="focus-gentle flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border bg-white text-muted/50 transition-all hover:border-accent/50 hover:text-accent"
            >
              <Plus className="h-6 w-6" />
              <span className="text-[0.6rem] font-black uppercase tracking-widest">Add</span>
            </button>
          </div>
        </div>

        <div className="mt-auto space-y-3">
          {submit.isError && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {submit.error instanceof Error ? submit.error.message : "Couldn't save your rating."} Please try again.
            </p>
          )}
          <button
            id="btn-submit-rating"
            type="button"
            disabled={submit.isPending || score === null}
            onClick={() => submit.mutate()}
            className="w-full rounded-full bg-accent py-5 text-base font-black uppercase tracking-widest text-white shadow-2xl shadow-accent/30 transition-all hover:-translate-y-0.5 hover:bg-accent-strong active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {submit.isPending ? (
              <Loader2 className="mx-auto h-6 w-6 animate-spin" />
            ) : score === null ? (
              "Pick a score to continue"
            ) : existing ? (
              "Update rating"
            ) : (
              "Publish rating"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function EditSpotForm({ restaurant, onDone }: { restaurant: Restaurant; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(restaurant.name);
  const [cuisine, setCuisine] = useState(restaurant.cuisine);
  const [address, setAddress] = useState(restaurant.address);

  const save = useMutation({
    mutationFn: () => api.restaurants.update(restaurant.id, { name, cuisine, address }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["restaurant", restaurant.id] });
      onDone();
    },
  });

  const field =
    "w-full rounded-ui border border-border bg-white/60 px-6 py-4 font-bold text-foreground outline-none transition-all focus:border-accent/50 focus:ring-4 focus:ring-accent/5";

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      {(
        [
          ["edit-name", "Restaurant name", name, setName],
          ["edit-cuisine", "Cuisine", cuisine, setCuisine],
          ["edit-address", "Address", address, setAddress],
        ] as const
      ).map(([fieldId, label, value, setter]) => (
        <div key={fieldId} className="space-y-2">
          <label htmlFor={fieldId} className="ml-2 text-xs font-black uppercase tracking-widest text-muted/70">
            {label}
          </label>
          <input id={fieldId} required value={value} onChange={(e) => setter(e.target.value)} className={field} />
        </div>
      ))}
      {save.isError && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          Couldn&apos;t save changes. Please try again.
        </p>
      )}
      <div className="flex gap-3 pt-3">
        <button
          type="button"
          onClick={onDone}
          className="flex-1 rounded-full border border-border py-4 text-sm font-black uppercase tracking-widest text-muted transition hover:bg-white"
        >
          Cancel
        </button>
        <button
          id="btn-save-edit"
          type="submit"
          disabled={save.isPending}
          className="flex-1 rounded-full bg-accent py-4 text-sm font-black uppercase tracking-widest text-white shadow-xl shadow-accent/20 transition hover:bg-accent-strong disabled:opacity-50"
        >
          {save.isPending ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : "Save changes"}
        </button>
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */

function CommunityPulse({ restaurantId, ratingCount }: { restaurantId: string; ratingCount: number }) {
  const { data } = useQuery({
    queryKey: ["restaurant-analytics", restaurantId],
    queryFn: () => api.restaurants.analytics(restaurantId),
    enabled: ratingCount > 0,
    staleTime: 5 * 60 * 1000,
  });
  const a = data?.analytics;
  if (!a || a.ratingCount === 0) return null;

  const stats = [
    { label: "Community score", value: a.averageScore?.toFixed(1) ?? "–", icon: Star },
    { label: "Trusted ratings", value: a.ratingCount, icon: MessageSquare },
    { label: "Last 30 days", value: a.recentActivity.last30Days, icon: TrendingUp },
  ];

  return (
    <section aria-labelledby="pulse-heading" className="mt-20 rounded-section border border-border bg-surface p-8 shadow-sm sm:p-10">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-accent">Community pulse</p>
          <h2 id="pulse-heading" className="mt-2 font-serif text-3xl font-bold text-foreground">
            How people describe it
          </h2>
          {a.topTags.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {a.topTags.map((t) => (
                <span
                  key={t.name}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-bold capitalize text-foreground"
                >
                  {t.name}
                  <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-black text-accent">{t.count}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">No tags yet. Add some when you rate it.</p>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {stats.map((s) => (
            <div key={s.label} className="flex min-w-24 flex-col items-center rounded-card border border-border bg-background px-4 py-5 text-center">
              <s.icon className="mb-2 h-5 w-5 text-accent" />
              <span className="font-serif text-2xl font-black text-foreground">{s.value}</span>
              <span className="mt-1 text-[0.6rem] font-black uppercase tracking-[0.15em] text-muted">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

export default function RestaurantDetail() {
  const { id } = useParams() as { id: string };
  const { user, ready } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const wantsRate = searchParams?.get("rate") === "1";
  const hash = useClientValue(() => window.location.hash.slice(1), "");

  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMode, setShareMode] = useState<"spot" | "table">("spot");
  const [sharedReview, setSharedReview] = useState<RatingSummary | null>(null);
  const [confirmRetract, setConfirmRetract] = useState(false);
  const [showListSelector, setShowListSelector] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["restaurant", id],
    queryFn: () => api.restaurants.get(id),
  });
  const restaurant = data?.restaurant ?? null;
  const ratings = data?.ratings ?? [];
  const myRating = user ? ratings.find((r) => r.userId === user.id) ?? null : null;

  const { data: listsData } = useQuery({
    queryKey: ["lists", "mine"],
    queryFn: () => api.lists.mine(),
    enabled: ready && !!user,
  });
  const userLists = listsData?.data ?? [];

  const { data: wishlistIds } = useQuery({
    queryKey: ["wishlist", "ids"],
    queryFn: () => api.wishlist.ids(),
    enabled: ready && !!user,
  });
  const isWishlisted = wishlistIds?.ids.includes(id) ?? false;

  const wishlistMutation = useMutation({
    mutationFn: (): Promise<unknown> => (isWishlisted ? api.wishlist.remove(id) : api.wishlist.add(id)),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
  });

  const saveToList = useMutation({
    mutationFn: (listId: string) => api.lists.addItem(listId, { restaurantId: id }),
    onSuccess: () => {
      setShowListSelector(false);
      setSaveSuccess(true);
      window.setTimeout(() => setSaveSuccess(false), 2000);
      void queryClient.invalidateQueries({ queryKey: ["lists"] });
    },
  });

  const deleteSpot = useMutation({
    mutationFn: () => api.restaurants.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["restaurants"] });
      router.push("/restaurants");
    },
  });

  const retractRating = useMutation({
    mutationFn: () => api.restaurants.unrate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["restaurant", id] });
      void queryClient.invalidateQueries({ queryKey: ["restaurant-analytics", id] });
    },
  });

  /** Sends logged-out visitors to log in, then straight back here. */
  const requireUser = useCallback(
    (returnTo = `/restaurants/${id}`) => {
      if (user) return true;
      router.push(authUrl("/login", returnTo));
      return false;
    },
    [user, router, id],
  );

  // "Scan to rate" QR codes land on ?rate=1 — logged-out visitors go via login and come back.
  useEffect(() => {
    if (wantsRate && ready && !user) router.replace(authUrl("/login", `/restaurants/${id}?rate=1`));
  }, [wantsRate, ready, user, router, id]);

  // Deep links to a specific review (#review-<id>) scroll once the reviews have loaded.
  useEffect(() => {
    if (hash.startsWith("review-") && ratings.length > 0) {
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [hash, ratings.length]);

  const showRatingModal = ratingModalOpen || (wantsRate && ready && !!user && !!restaurant);

  function closeRatingModal() {
    setRatingModalOpen(false);
    if (wantsRate) router.replace(`/restaurants/${id}`, { scroll: false });
  }

  function openRatingModal() {
    if (requireUser(`/restaurants/${id}?rate=1`)) setRatingModalOpen(true);
  }

  function handleAffiliate(partner: AffiliatePartner) {
    if (!restaurant) return;
    const destination = buildAffiliateUrl(restaurant, partner);
    void trackAffiliateClick({ restaurantId: id, partner, destination, context: "restaurant-detail" }).catch(() => {});
    window.open(destination, "_blank", "noopener,noreferrer");
  }

  if (isLoading) {
    return (
      <main className="mx-auto min-h-screen max-w-7xl px-6 pb-20 pt-10 sm:px-10" aria-busy="true">
        <div className="mb-8 h-4 w-32 animate-pulse rounded-full bg-surface-strong" />
        <div className="flex flex-col gap-12 lg:flex-row">
          <div className="flex-1 space-y-6">
            <div className="h-6 w-40 animate-pulse rounded-full bg-surface-strong" />
            <div className="h-20 w-4/5 animate-pulse rounded-3xl bg-surface-strong" />
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-surface-strong" />
            <div className="flex gap-4 pt-6">
              <div className="h-14 w-56 animate-pulse rounded-full bg-surface-strong" />
              <div className="h-14 w-14 animate-pulse rounded-full bg-surface-strong" />
            </div>
          </div>
          <div className="aspect-4/5 w-full animate-pulse rounded-section bg-surface-strong sm:aspect-4/3 lg:max-w-xl" />
        </div>
      </main>
    );
  }

  if (isError || !restaurant) {
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
        <h1 className="mb-4 font-serif text-3xl font-bold text-foreground">Restaurant not found</h1>
        <p className="mb-8 text-muted">It may have been removed, or the link is incorrect.</p>
        <Link href="/restaurants" className="rounded-full bg-accent px-6 py-3 text-sm font-bold text-white transition hover:bg-accent-strong">
          Explore restaurants
        </Link>
      </main>
    );
  }

  const isCreator = user?.id === restaurant.createdBy;
  const heroImage = getRestaurantImage({ ...restaurant, ratings });
  const iconButton =
    "focus-gentle flex h-14 w-14 items-center justify-center rounded-full border border-border bg-white text-muted transition hover:border-accent hover:text-accent";

  return (
    <>
      <Script src="https://upload-widget.cloudinary.com/global/all.js" strategy="lazyOnload" />
      <motion.main initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen pb-20 pt-10">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <button
            onClick={() => router.back()}
            className="focus-gentle mb-8 flex items-center gap-2 rounded-md text-sm font-bold uppercase tracking-widest text-muted transition hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </button>

          <div className="flex flex-col gap-12 lg:flex-row">
            <div className="flex-1">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-accent">
                  {restaurant.cuisine}
                </span>
                {restaurant.sponsored && (
                  <span className="rounded-full border border-amber-500/30 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-700">
                    Sponsored
                  </span>
                )}
                <ScoreBadge score={restaurant.averageScore} />
              </div>

              <div className="flex flex-wrap items-start gap-4">
                <h1 className="font-serif text-5xl font-bold leading-tight text-foreground md:text-7xl">{restaurant.name}</h1>
                {isCreator && (
                  <div className="mt-4 flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1 text-xs font-black uppercase tracking-widest text-accent">
                    <ShieldCheck className="h-3 w-3" /> You added this
                  </div>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-muted">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.name} ${restaurant.address} ${restaurant.city}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-medium transition hover:text-accent"
                >
                  <MapPin className="h-4 w-4" />
                  {restaurant.address}, {restaurant.city}
                </a>
                <span className="flex items-center gap-2 text-sm font-medium">
                  <MessageSquare className="h-4 w-4" />
                  {ratings.length} {ratings.length === 1 ? "rating" : "ratings"}
                </span>
              </div>

              {/* Actions */}
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <div className="relative">
                  <button
                    id="btn-save-to-list"
                    onClick={() => requireUser() && setShowListSelector((v) => !v)}
                    aria-expanded={showListSelector}
                    className="focus-gentle flex items-center gap-2 rounded-full bg-accent px-8 py-4 text-sm font-bold tracking-wide text-white shadow-xl shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent-strong"
                  >
                    {saveSuccess ? <CheckCircle2 className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                    {saveSuccess ? "Saved" : "Save to collection"}
                  </button>

                  <AnimatePresence>
                    {showListSelector && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 top-full z-50 mt-3 w-72 rounded-ui border border-glass-border bg-white/95 p-4 shadow-premium backdrop-blur-xl"
                      >
                        <h4 className="mb-3 px-2 text-xs font-bold uppercase tracking-widest text-muted">Your collections</h4>
                        <div className="custom-scrollbar max-h-60 space-y-1 overflow-y-auto">
                          {userLists.length === 0 ? (
                            <p className="px-2 py-4 text-center text-xs italic text-muted">You haven&apos;t created any collections yet.</p>
                          ) : (
                            userLists.map((list) => (
                              <button
                                key={list.id}
                                onClick={() => saveToList.mutate(list.id)}
                                disabled={saveToList.isPending}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition hover:bg-surface-strong"
                              >
                                <span className="truncate">{list.name}</span>
                                {saveToList.isPending && saveToList.variables === list.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                                ) : (
                                  <span className="text-xs text-muted">{list._count.items}</span>
                                )}
                              </button>
                            ))
                          )}
                        </div>
                        {saveToList.isError && (
                          <p className="mt-2 px-2 text-xs font-medium text-red-600">Already in that collection, or something went wrong.</p>
                        )}
                        <Link
                          href={`/users/${user?.id}`}
                          className="mt-2 block rounded-xl border border-dashed border-border p-2 text-center text-xs font-bold uppercase tracking-widest text-accent hover:bg-surface-strong"
                        >
                          + New collection
                        </Link>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button
                  onClick={() => requireUser() && wishlistMutation.mutate()}
                  disabled={wishlistMutation.isPending}
                  aria-pressed={isWishlisted}
                  aria-label={isWishlisted ? "Remove from Want to Visit" : "Add to Want to Visit"}
                  title={isWishlisted ? "Remove from Want to Visit" : "Want to Visit"}
                  className={`focus-gentle group flex h-14 w-14 items-center justify-center rounded-full border transition ${
                    isWishlisted ? "border-accent bg-accent text-white hover:bg-accent-strong" : "border-border bg-white text-muted hover:border-accent hover:text-accent"
                  }`}
                >
                  {wishlistMutation.isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Bookmark className={`h-6 w-6 ${isWishlisted ? "fill-white" : "group-hover:fill-accent/20"}`} />
                  )}
                </button>
                <button
                  onClick={() => {
                    setShareMode("spot");
                    setShareOpen(true);
                  }}
                  aria-label="Share this restaurant"
                  title="Share"
                  className={iconButton}
                >
                  <Share2 className="h-6 w-6" />
                </button>

                {isCreator && (
                  <div className="ml-auto flex items-center gap-2">
                    <button id="btn-edit-spot" onClick={() => setEditOpen(true)} aria-label="Edit restaurant" className={iconButton}>
                      <Edit3 className="h-5 w-5" />
                    </button>
                    <button
                      id="btn-delete-spot"
                      onClick={() => setDeleteOpen(true)}
                      aria-label="Delete restaurant"
                      className="focus-gentle flex h-14 w-14 items-center justify-center rounded-full border border-border bg-white text-muted transition hover:border-red-500 hover:text-red-500"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Plan your visit (affiliate partners) */}
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={() => handleAffiliate("reservation")}
                  className="focus-gentle inline-flex items-center gap-2 rounded-full border border-border bg-white/70 px-5 py-3 text-sm font-bold text-foreground transition hover:border-foreground"
                >
                  <CalendarCheck className="h-4 w-4 text-accent" /> Reserve a table
                </button>
                <button
                  onClick={() => handleAffiliate("delivery")}
                  className="focus-gentle inline-flex items-center gap-2 rounded-full border border-border bg-white/70 px-5 py-3 text-sm font-bold text-foreground transition hover:border-foreground"
                >
                  <Bike className="h-4 w-4 text-accent" /> Order delivery
                </button>
              </div>
            </div>

            <div className="relative flex-1 lg:max-w-xl">
              <div className="relative aspect-4/5 w-full overflow-hidden rounded-section border border-border shadow-premium sm:aspect-4/3">
                <Image
                  src={heroImage}
                  alt={restaurant.name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 576px, 100vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent" />
              </div>
            </div>
          </div>

          <CommunityPulse restaurantId={id} ratingCount={ratings.length} />

          {/* Ratings */}
          <section className="mt-24" aria-labelledby="ratings-heading">
            <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">From the community</p>
                <h2 id="ratings-heading" className="mt-2 font-serif text-4xl font-bold md:text-5xl">
                  What people thought
                </h2>
              </div>
              {ratings.length > 0 && (
                <button
                  id="btn-lend-lens"
                  onClick={openRatingModal}
                  className="focus-gentle group inline-flex items-center gap-3 self-start rounded-full bg-foreground px-8 py-4 text-sm font-bold tracking-wide text-background transition hover:-translate-y-0.5 hover:shadow-premium md:self-auto"
                >
                  {myRating ? <Edit3 className="h-5 w-5" /> : <Plus className="h-5 w-5 transition group-hover:rotate-90" />}
                  {myRating ? "Edit your rating" : "Rate this place"}
                </button>
              )}
            </div>

            {ratings.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-section border-2 border-dashed border-border px-6 py-24 text-center">
                <Info className="mb-4 h-12 w-12 text-muted/20" />
                <p className="font-serif text-2xl text-muted">No ratings yet. Be the first to share your take.</p>
                <button
                  id="btn-lend-lens-empty"
                  onClick={openRatingModal}
                  className="mt-8 rounded-full bg-accent px-8 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-accent-strong"
                >
                  Rate this place
                </button>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {ratings.map((rating) => {
                  const mine = rating.userId === user?.id;
                  const highlighted = hash === `review-${rating.id}`;
                  return (
                    <article
                      key={rating.id}
                      id={`review-${rating.id}`}
                      className={`group relative flex scroll-mt-32 flex-col rounded-card border bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-black/5 ${
                        highlighted ? "border-accent ring-4 ring-accent/15" : "border-border"
                      }`}
                    >
                      <div className="mb-5 flex items-center justify-between gap-3">
                        <Link href={`/users/${rating.userId}`} className="flex min-w-0 items-center gap-3">
                          <Avatar name={rating.displayName} src={rating.avatarUrl} size={40} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate text-sm font-bold text-foreground transition-colors group-hover:text-accent">
                              {rating.displayName}
                              {mine && <UserCheck className="h-3 w-3 shrink-0 text-accent" aria-label="You" />}
                            </p>
                            <p className="text-xs font-medium text-muted">{relativeDate(rating.createdAt)}</p>
                          </div>
                        </Link>
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/20">
                          <span className="font-serif text-base font-black">{rating.score}</span>
                        </div>
                      </div>

                      {rating.notes ? (
                        <p className="line-clamp-4 font-serif text-lg italic leading-relaxed text-foreground">&ldquo;{rating.notes}&rdquo;</p>
                      ) : (
                        <p className="text-sm italic text-muted/70">Rated without notes.</p>
                      )}

                      <TagList tags={rating.tags} className="mt-4" />

                      {rating.photoUrls?.length > 0 && (
                        <div className="custom-scrollbar mt-5 flex gap-3 overflow-x-auto pb-2">
                          {rating.photoUrls.map((url, idx) => (
                            <div key={url} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border shadow-sm">
                              <Image
                                src={url}
                                alt={`Photo ${idx + 1} from ${rating.displayName}`}
                                fill
                                sizes="80px"
                                className="object-cover transition duration-300 hover:scale-110"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-auto flex items-center justify-between gap-2 pt-6">
                        <div className="flex items-center gap-2 text-xs font-bold text-muted">
                          {rating.budgetTier && (
                            <span className="rounded-md bg-accent/5 px-2 py-1 font-black uppercase tracking-wider text-accent">{rating.budgetTier}</span>
                          )}
                          {rating.budgetAmount != null && (
                            <span className="flex items-center gap-1 text-foreground">
                              <Wallet className="h-3 w-3 text-muted" /> {rating.budgetCurrency} {rating.budgetAmount}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {mine && (
                            <>
                              <button
                                onClick={openRatingModal}
                                aria-label="Edit your rating"
                                className="focus-gentle flex h-8 w-8 items-center justify-center rounded-full bg-surface-strong text-muted transition hover:bg-accent/10 hover:text-accent"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              {confirmRetract ? (
                                <span className="flex items-center gap-1 rounded-full bg-red-50 py-1 pl-3 pr-1 text-xs font-bold text-red-600">
                                  Delete?
                                  <button
                                    onClick={() => retractRating.mutate(undefined, { onSettled: () => setConfirmRetract(false) })}
                                    disabled={retractRating.isPending}
                                    className="focus-gentle rounded-full bg-red-600 px-2.5 py-1 text-white transition hover:bg-red-700"
                                  >
                                    {retractRating.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Yes"}
                                  </button>
                                  <button
                                    onClick={() => setConfirmRetract(false)}
                                    className="focus-gentle rounded-full px-2 py-1 text-red-600/70 transition hover:text-red-700"
                                  >
                                    No
                                  </button>
                                </span>
                              ) : (
                                <button
                                  onClick={() => setConfirmRetract(true)}
                                  aria-label="Delete your rating"
                                  className="focus-gentle flex h-8 w-8 items-center justify-center rounded-full bg-surface-strong text-muted transition hover:bg-red-50 hover:text-red-500"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                          <button
                            onClick={() => setSharedReview(rating)}
                            aria-label={`Share ${rating.displayName}'s review`}
                            className="focus-gentle flex h-8 w-8 items-center justify-center rounded-full bg-surface-strong text-muted transition hover:bg-accent/10 hover:text-accent"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </motion.main>

      {/* Rate */}
      <Modal
        open={showRatingModal}
        onClose={closeRatingModal}
        eyebrow={restaurant.name}
        title={myRating ? "Update your rating" : "Rate this place"}
        size="max-w-4xl"
      >
        <RatingForm restaurantId={id} existing={myRating} onDone={closeRatingModal} />
      </Modal>

      {/* Share spot / table QR */}
      <Modal open={shareOpen} onClose={() => setShareOpen(false)} eyebrow="Share" title={restaurant.name} size="max-w-xl">
        <div className="mb-6 flex rounded-full border border-border bg-background p-1" role="tablist">
          {(
            [
              ["spot", "Share with friends", Share2],
              ["table", "Table QR · scan to rate", QrCode],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              role="tab"
              aria-selected={shareMode === mode}
              onClick={() => setShareMode(mode)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-black uppercase tracking-wider transition ${
                shareMode === mode ? "bg-foreground text-background shadow" : "text-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        {shareMode === "spot" ? (
          <ShareQr
            key="spot"
            variant="plain"
            title={restaurant.name}
            description={`See what people you trust think of ${restaurant.name} on PalatePass.`}
            path={`/restaurants/${id}`}
            downloadName={`${restaurant.name}-palatepass`}
          />
        ) : (
          <>
            <p className="mb-5 flex items-start gap-2 rounded-2xl bg-accent/5 p-4 text-sm leading-relaxed text-foreground">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              Print this on table cards or the menu. Guests scan it and go straight to rating {restaurant.name}.
            </p>
            <ShareQr
              key="table"
              variant="plain"
              title={`Rate ${restaurant.name}`}
              description="Scan to rate your meal on PalatePass."
              path={`/restaurants/${id}?rate=1`}
              downloadName={`${restaurant.name}-table-qr`}
            />
          </>
        )}
      </Modal>

      {/* Share a single review */}
      <Modal
        open={!!sharedReview}
        onClose={() => setSharedReview(null)}
        eyebrow="Share review"
        title={sharedReview ? `${sharedReview.displayName} on ${restaurant.name}` : ""}
        size="max-w-xl"
      >
        {sharedReview && (
          <ShareQr
            variant="plain"
            title={`${sharedReview.displayName}'s review of ${restaurant.name}`}
            description={sharedReview.notes ?? `${sharedReview.score}/10`}
            path={`/restaurants/${id}#review-${sharedReview.id}`}
            downloadName={`${restaurant.name}-review`}
          />
        )}
      </Modal>

      {/* Edit spot */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} eyebrow="Spot management" title="Edit spot" size="max-w-xl">
        <EditSpotForm restaurant={restaurant} onDone={() => setEditOpen(false)} />
      </Modal>

      {/* Delete spot */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} eyebrow="Danger zone" title="Delete this spot?" size="max-w-md">
        <div className="text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10 text-red-500">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <p className="mb-8 text-sm font-medium text-muted">
            This can&apos;t be undone. All ratings, photos and collection entries for {restaurant.name} will be removed.
          </p>
          {deleteSpot.isError && (
            <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              Couldn&apos;t delete. Please try again.
            </p>
          )}
          <div className="flex gap-3">
            <button
              onClick={() => setDeleteOpen(false)}
              className="flex-1 rounded-full border border-border py-4 text-xs font-black uppercase tracking-widest text-muted transition hover:bg-surface"
            >
              Keep it
            </button>
            <button
              id="btn-confirm-delete"
              onClick={() => deleteSpot.mutate()}
              disabled={deleteSpot.isPending}
              className="flex-1 rounded-full bg-red-500 py-4 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-red-500/25 transition hover:bg-red-600 disabled:opacity-60"
            >
              {deleteSpot.isPending ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Delete"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
