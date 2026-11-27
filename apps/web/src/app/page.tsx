"use client";

import { motion, useScroll, useTransform, type Variants } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Compass,
  LocateFixed,
  MapPin,
  QrCode,
  Search,
  Sparkles,
  Star,
  Tag,
  Trophy,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { TopRatedStrip } from "../components/TopRatedStrip";
import { useAuth } from "../context/AuthContext";

const QUICK_CUISINES = ["Japanese", "Italian", "Thai", "Mexican", "Indian", "French"];

const rise: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 180, damping: 24 } },
};

const stagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: React.ReactNode; body?: string }) {
  return (
    <motion.div variants={rise} className="mx-auto mb-14 max-w-2xl text-center">
      <span className="rounded-full bg-accent/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-accent">
        {eyebrow}
      </span>
      <h2 className="mt-6 font-serif text-4xl leading-[1.1] text-foreground sm:text-5xl">{title}</h2>
      {body && <p className="mt-5 text-lg leading-relaxed text-muted">{body}</p>}
    </motion.div>
  );
}

/** Illustrative product UI. Labelled as a preview so nobody mistakes it for live data. */
function PreviewLabel({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`absolute right-5 top-5 rounded-full px-2.5 py-1 text-[0.6rem] font-black uppercase tracking-widest ${
        dark ? "bg-white/10 text-white/60" : "bg-foreground/5 text-muted/80"
      }`}
    >
      Preview
    </span>
  );
}

function TasteMatchMock() {
  const score = 86;
  const circumference = 2 * Math.PI * 52;
  return (
    <div className="flex items-center gap-6">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
          <motion.circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="url(#tm-grad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            whileInView={{ strokeDashoffset: circumference * (1 - score / 100) }}
            viewport={{ once: true }}
            transition={{ duration: 1.4, ease: "easeOut", delay: 0.2 }}
          />
          <defs>
            <linearGradient id="tm-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f5b7a8" />
              <stop offset="100%" stopColor="#c0392b" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-serif text-4xl leading-none text-white">{score}%</span>
          <span className="mt-1 text-[0.6rem] font-black uppercase tracking-widest text-white/50">match</span>
        </div>
      </div>
      <div className="space-y-2 text-sm">
        {[
          ["Both love", "spicy · natural wine"],
          ["Rated alike", "12 shared spots"],
          ["They'd send you to", "3 places you haven't tried"],
        ].map(([k, v]) => (
          <div key={k}>
            <p className="text-[0.65rem] font-black uppercase tracking-widest text-white/40">{k}</p>
            <p className="font-medium text-white/85">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecommendationMock() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-premium">
      <div className="flex gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl">
          <Image
            src="https://images.unsplash.com/photo-1569718212165-3a8278d5f624?q=80&w=300&auto=format&fit=crop"
            alt=""
            fill
            sizes="80px"
            className="object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[0.65rem] font-black uppercase tracking-widest text-accent">
            <Sparkles className="h-3 w-3" /> Because you loved a ramen bar
          </p>
          <p className="mt-1 truncate font-serif text-xl text-foreground">A tonkotsu spot nearby</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["rich broth", "late night"].map((t) => (
              <span key={t} className="rounded-full bg-surface-strong px-2.5 py-0.5 text-[0.65rem] font-bold text-muted">
                #{t}
              </span>
            ))}
          </div>
        </div>
        <div className="self-start rounded-full bg-foreground px-2.5 py-1 text-xs font-black text-white">9.1</div>
      </div>
    </div>
  );
}

function RatingMock() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-premium">
      <p className="text-[0.65rem] font-black uppercase tracking-widest text-muted/80">Your score</p>
      <div className="mt-3 grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }, (_, i) => (
          <motion.div
            key={i}
            initial={{ scaleY: 0.3, opacity: 0.4 }}
            whileInView={{ scaleY: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.05 * i, type: "spring", stiffness: 260, damping: 18 }}
            className={`h-9 origin-bottom rounded-md text-center text-xs font-black leading-9 ${
              i + 1 === 8 ? "bg-accent text-white shadow-lg shadow-accent/30" : "bg-surface-strong text-muted/80"
            }`}
          >
            {i + 1}
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {["cozy", "date night", "worth the wait"].map((t) => (
          <span key={t} className="rounded-full border border-accent/20 bg-accent/5 px-2.5 py-1 text-[0.65rem] font-bold text-accent">
            #{t}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const { user, ready } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const { scrollY } = useScroll();
  const heroImageY = useTransform(scrollY, [0, 1000], [0, 200]);
  const heroOpacity = useTransform(scrollY, [0, 450], [1, 0]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/restaurants?q=${encodeURIComponent(q)}` : "/restaurants");
  };

  const primaryCta = ready && user
    ? { href: "/feed", label: "Open your feed" }
    : { href: "/register", label: "Create your free account" };

  return (
    <main className="w-full">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative -mt-24 flex min-h-svh w-full flex-col items-center justify-center overflow-hidden bg-black pb-24 pt-32 text-white">
        <motion.div style={{ y: heroImageY }} className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?q=80&w=2000&auto=format&fit=crop"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-80"
          />
        </motion.div>
        <div className="absolute inset-0 z-0 bg-linear-to-b from-black/60 via-black/40 to-black/90" />
        <div className="absolute inset-0 z-0 bg-linear-to-t from-background via-transparent to-transparent" />

        <motion.div style={{ opacity: heroOpacity }} className="relative z-10 flex w-full max-w-5xl flex-col items-center px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: "easeOut" }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.25em] backdrop-blur-md">
              <Star className="h-3.5 w-3.5 fill-white" /> Restaurant discovery, rated by people you trust
            </span>
            <h1 className="mt-8 max-w-4xl font-serif text-5xl leading-[1.05] sm:text-7xl lg:text-8xl">
              Eat where your <br className="hidden sm:block" />
              <span className="italic text-[#f5b7a8]">people</span> eat.
            </h1>
            <p className="mx-auto mt-8 max-w-2xl text-lg font-medium text-white/80 sm:text-xl">
              Rate every meal from 1 to 10, follow friends whose taste you trust, and get picks
              that explain themselves. No anonymous star averages.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15, ease: "easeOut" }}
            className="mt-12 w-full max-w-2xl"
          >
            <form
              onSubmit={handleSearch}
              role="search"
              className="group relative flex items-center overflow-hidden rounded-full border border-white/20 bg-white/10 shadow-2xl backdrop-blur-xl transition-all focus-within:border-white/50 focus-within:bg-white/20 hover:bg-white/15"
            >
              <div className="pl-6 pr-3 text-white/60 group-focus-within:text-white">
                <Search className="h-6 w-6" aria-hidden="true" />
              </div>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search a restaurant…"
                aria-label="Search restaurants"
                className="w-full bg-transparent py-5 pr-36 text-lg text-white placeholder:text-white/60 outline-none"
              />
              <button
                type="submit"
                className="absolute right-2 rounded-full bg-accent px-6 py-3.5 font-bold text-white transition hover:bg-accent-strong focus-gentle sm:px-8"
              >
                Explore
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-sm font-medium text-white/80">
              <Link
                href="/restaurants?near=1"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/15 px-4 py-1.5 font-semibold text-white transition hover:bg-white/25 focus-gentle"
              >
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" /> Near me
              </Link>
              {QUICK_CUISINES.map((c) => (
                <Link
                  key={c}
                  href={`/restaurants?cuisine=${encodeURIComponent(c)}`}
                  className="rounded-full border border-white/20 bg-white/5 px-4 py-1.5 transition hover:bg-white/20 hover:text-white focus-gentle"
                >
                  {c}
                </Link>
              ))}
            </div>

            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={primaryCta.href}
                className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-black text-foreground shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl focus-gentle"
              >
                {primaryCta.label} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-white/10 focus-gentle"
              >
                <Trophy className="h-4 w-4" /> See the rankings
              </Link>
            </div>
          </motion.div>
        </motion.div>
      </section>

      <TopRatedStrip />

      {/* ── How it works ─────────────────────────────────────── */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={stagger}
        className="mx-auto max-w-6xl px-6 py-24 sm:px-10"
      >
        <SectionHeading
          eyebrow="How it works"
          title={<>Three taps from <span className="italic text-accent">meal</span> to <span className="italic text-accent">map</span>.</>}
        />
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: Star, title: "Rate it", body: "Score each visit from 1 to 10, tag what made it ('cozy', 'spicy', 'worth the wait') and add photos." },
            { icon: Users, title: "Follow your people", body: "Follow friends and critics. PalatePass shows how closely your taste lines up with each of them." },
            { icon: Compass, title: "Get picks that explain themselves", body: "See what they loved that you haven't tried, the best spots near you, and why each one was picked." },
          ].map(({ icon: Icon, title, body }, i) => (
            <motion.div
              key={title}
              variants={rise}
              className="relative rounded-card border border-border bg-surface p-8 shadow-sm transition hover:-translate-y-1 hover:shadow-premium"
            >
              <span className="absolute right-8 top-7 font-serif text-6xl leading-none text-foreground/5">{i + 1}</span>
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="font-serif text-2xl text-foreground">{title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{body}</p>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* ── Feature bento ────────────────────────────────────── */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={stagger}
        className="mx-auto max-w-7xl px-6 pb-24 sm:px-10 lg:px-12"
      >
        <SectionHeading
          eyebrow="Built for taste"
          title={<>Everything a star rating <span className="italic text-accent">can&apos;t</span> tell you.</>}
          body="Strangers' averages flatten everything. PalatePass is built around the people whose opinion you'd actually take."
        />

        <div className="grid gap-6 md:grid-cols-12">
          {/* Taste match */}
          <motion.div variants={rise} className="relative overflow-hidden rounded-card bg-[#161210] p-8 text-white shadow-premium sm:p-10 md:col-span-7">
            <PreviewLabel dark />
            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
            <div className="relative">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[#f5b7a8]">
                <Users className="h-4 w-4" /> Taste match
              </p>
              <h3 className="mt-4 max-w-md font-serif text-4xl leading-tight">Know whose advice to take.</h3>
              <p className="mt-3 max-w-md text-white/65">
                Every profile shows how closely their scores track yours across the places you&apos;ve both been.
              </p>
              <div className="mt-10">
                <TasteMatchMock />
              </div>
            </div>
          </motion.div>

          {/* 1-10 rating + tags */}
          <motion.div variants={rise} className="relative overflow-hidden rounded-card border border-border bg-surface-strong p-8 sm:p-10 md:col-span-5">
            <PreviewLabel />
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
              <Tag className="h-4 w-4" /> Ten-point scores and tags
            </p>
            <h3 className="mt-4 font-serif text-3xl leading-tight text-foreground">More room than five stars.</h3>
            <p className="mt-3 text-muted">An 8 and a 9 mean different things. Tags record the reason for the score.</p>
            <div className="mt-8">
              <RatingMock />
            </div>
          </motion.div>

          {/* Recommendations */}
          <motion.div variants={rise} className="relative overflow-hidden rounded-card border border-border bg-surface p-8 sm:p-10 md:col-span-5">
            <PreviewLabel />
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
              <Sparkles className="h-4 w-4" /> Picks with reasons
            </p>
            <h3 className="mt-4 font-serif text-3xl leading-tight text-foreground">Never a black box.</h3>
            <p className="mt-3 text-muted">
              Every suggestion says why it&apos;s there: a friend&apos;s 9, a cuisine you love, or a place two minutes away.
            </p>
            <div className="mt-8">
              <RecommendationMock />
            </div>
          </motion.div>

          {/* Scan to rate */}
          <motion.div variants={rise} className="relative overflow-hidden rounded-card border border-border bg-surface p-8 sm:p-10 md:col-span-7">
            <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-accent">
                  <QrCode className="h-4 w-4" /> Scan to rate
                </p>
                <h3 className="mt-4 font-serif text-3xl leading-tight text-foreground">A QR code for every table.</h3>
                <p className="mt-3 text-muted">
                  Restaurants print a code, and guests scan it to rate the meal before the bill arrives. Profiles,
                  spots and reviews each get a shareable code too.
                </p>
              </div>
              <div className="mx-auto shrink-0 rotate-2 rounded-3xl border border-border bg-white p-5 shadow-premium transition hover:rotate-0">
                <QRCodeSVG value="https://palatepass.vercel.app/register" size={128} fgColor="#1c1917" level="M" />
                <p className="mt-3 text-center text-[0.65rem] font-black uppercase tracking-widest text-muted">Rate your meal</p>
              </div>
            </div>
          </motion.div>

          {/* Small feature tiles */}
          {[
            { icon: MapPin, title: "Nearby", body: "The best-rated spots within walking distance, ranked by quality and distance." },
            { icon: Trophy, title: "City rankings", body: "Leaderboards per city and cuisine, weighted so one lucky 10 can't top the list." },
            { icon: Bookmark, title: "Lists and saved spots", body: "Save places to try later and build lists worth sharing." },
          ].map(({ icon: Icon, title, body }) => (
            <motion.div
              key={title}
              variants={rise}
              className="rounded-card border border-border bg-surface p-8 transition hover:-translate-y-1 hover:shadow-premium md:col-span-4"
            >
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-foreground text-white">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-2xl text-foreground">{title}</h3>
              <p className="mt-2 text-muted">{body}</p>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* ── Comparison ───────────────────────────────────────── */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={stagger}
        className="mx-auto max-w-4xl px-6 pb-24 sm:px-10"
      >
        <SectionHeading eyebrow="Why it's different" title="Signal, not noise." />
        <motion.div variants={rise} className="overflow-hidden rounded-card border border-border bg-surface shadow-sm">
          <div className="grid grid-cols-[1.4fr_1fr_1fr] border-b border-border bg-surface-strong px-6 py-4 text-xs font-black uppercase tracking-widest text-muted sm:px-8">
            <span />
            <span className="text-center">Review sites</span>
            <span className="text-center text-accent">PalatePass</span>
          </div>
          {[
            ["Whose opinion", "Anonymous strangers", "People you choose"],
            ["Score", "1–5 stars", "1–10, plus tags"],
            ["Recommendations", "Popularity", "Your taste, explained"],
            ["Rankings", "Raw averages", "Weighted, so they're hard to game"],
            ["At the table", "Nothing", "Scan to rate"],
          ].map(([label, them, us]) => (
            <div key={label} className="grid grid-cols-[1.4fr_1fr_1fr] items-center border-b border-border/60 px-6 py-4 text-sm last:border-0 sm:px-8">
              <span className="font-bold text-foreground">{label}</span>
              <span className="text-center text-muted/80">{them}</span>
              <span className="text-center font-bold text-foreground">{us}</span>
            </div>
          ))}
        </motion.div>
      </motion.section>

      {/* ── Final CTA ────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pb-12 sm:px-10 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 160, damping: 24 }}
          className="relative overflow-hidden rounded-section bg-foreground px-8 py-20 text-center text-white sm:px-16"
        >
          <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-accent/40 blur-3xl" />
          <div className="absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl font-serif text-4xl leading-tight sm:text-6xl">
              Your next favourite meal is in someone&apos;s profile.
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-lg text-white/70">
              Start with one rating. PalatePass learns your taste from there.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={primaryCta.href}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-8 py-4 text-sm font-black text-white shadow-xl shadow-accent/30 transition hover:-translate-y-0.5 hover:bg-accent-strong focus-gentle"
              >
                {primaryCta.label} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/restaurants"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-8 py-4 text-sm font-bold text-white transition hover:bg-white/10 focus-gentle"
              >
                Browse restaurants
              </Link>
            </div>
          </div>
        </motion.div>
      </section>
    </main>
  );
}
