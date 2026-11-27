"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import { useState } from "react";
import { Compass, Home, LogOut, Plus, Settings, Trophy, User as UserIcon } from "lucide-react";

export function NavBar() {
  const { user, logout, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "";

  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 60);
  });

  const isCompact = scrolled && !hovered;

  function handleLogout() {
    logout();
    router.push("/");
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const navLink = (href: string, label: string) => (
    <Link
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className={`relative focus-gentle rounded-md px-1 transition-colors duration-200 ${
        isActive(href) ? "text-foreground after:absolute after:-bottom-1.5 after:left-1 after:right-1 after:h-0.5 after:rounded-full after:bg-accent" : "text-muted hover:text-foreground"
      }`}
    >
      {label}
    </Link>
  );

  const navLinksNode = (
    <div className="flex items-center gap-6 text-sm font-medium whitespace-nowrap">
      {ready && user && navLink("/feed", "Feed")}
      {navLink("/restaurants", "Explore")}
      {navLink("/leaderboard", "Rankings")}
      {!ready ? null : user ? (
        <>
          {navLink(`/users/${user.id}`, "Profile")}
          {navLink("/settings", "Settings")}
          <button onClick={handleLogout} className="rounded-full border border-border px-4 py-1.5 transition-colors duration-200 hover:bg-surface-strong/80 hover:text-accent focus-gentle cursor-pointer">
            Log out
          </button>
        </>
      ) : (
        <>
          {navLink("/login", "Log in")}
          <Link href="/register" className="rounded-full bg-accent px-5 py-2 text-white shadow-md shadow-accent/20 transition-all duration-300 hover:bg-accent-strong hover:shadow-lg hover:shadow-accent/30 focus-gentle cursor-pointer">
            Sign up
          </Link>
        </>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile: slim top bar + thumb-reach bottom tab bar */}
      <nav aria-label="Primary" className="md:hidden fixed inset-x-0 top-3 z-50 px-3">
        <div className="flex items-center justify-between rounded-full border border-glass-border bg-glass-bg px-5 py-2.5 shadow-premium backdrop-blur-xl">
          <Link href="/" className="font-serif text-xl font-bold tracking-tight text-foreground">
            PalatePass
          </Link>
          {!ready ? (
            <span className="h-8" />
          ) : user ? (
            <div className="flex items-center gap-1">
              <Link
                href="/settings"
                aria-label="Settings"
                aria-current={isActive("/settings") ? "page" : undefined}
                className={`rounded-full p-2 transition ${isActive("/settings") ? "bg-accent/10 text-accent" : "text-muted hover:text-foreground"}`}
              >
                <Settings className="h-5 w-5" />
              </Link>
              <button onClick={handleLogout} aria-label="Log out" className="rounded-full p-2 text-muted transition hover:text-accent">
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Link href="/login" className="rounded-full px-3 py-1.5 text-muted hover:text-foreground">Log in</Link>
              <Link href="/register" className="rounded-full bg-accent px-4 py-1.5 text-white shadow-md shadow-accent/20">Sign up</Link>
            </div>
          )}
        </div>
      </nav>

      <nav
        aria-label="Tabs"
        className="md:hidden fixed inset-x-0 bottom-0 z-50 border-t border-glass-border bg-[rgba(250,247,242,0.92)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-md items-stretch justify-around px-2">
          {(ready && user
            ? [
                { href: "/feed", label: "Feed", icon: Home },
                { href: "/restaurants", label: "Explore", icon: Compass, exact: true },
                { href: "/restaurants/add", label: "Add", icon: Plus, primary: true },
                { href: "/leaderboard", label: "Rankings", icon: Trophy },
                { href: `/users/${user.id}`, label: "Profile", icon: UserIcon },
              ]
            : [
                { href: "/", label: "Home", icon: Home, exact: true },
                { href: "/restaurants", label: "Explore", icon: Compass, exact: true },
                { href: "/leaderboard", label: "Rankings", icon: Trophy },
                { href: "/login", label: "Log in", icon: UserIcon },
              ]
          ).map(({ href, label, icon: Icon, primary, exact }) => {
            const active = exact ? pathname === href : isActive(href);
            return primary ? (
              <Link key={href} href={href} aria-label={label} className="flex flex-1 items-center justify-center py-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/30 transition active:scale-95">
                  <Icon className="h-5 w-5" />
                </span>
              </Link>
            ) : (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[0.65rem] font-bold transition ${active ? "text-accent" : "text-muted/70"}`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.5]" : ""}`} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop Dynamic Island Nav */}
      <motion.nav 
        className="hidden md:flex fixed left-0 right-0 z-50 mx-auto px-4 justify-center"
        initial={false}
        animate={{ top: isCompact ? "1.5rem" : "2rem" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        <motion.div
           onMouseEnter={() => setHovered(true)}
           onMouseLeave={() => setHovered(false)}
           animate={{
             width: isCompact ? "180px" : "1024px",
             backgroundColor: isCompact ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.4)"
           }}
           transition={{ type: "spring", stiffness: 350, damping: 25 }}
           className="relative flex items-center justify-between rounded-full border border-white/40 px-6 py-3 shadow-premium backdrop-blur-xl overflow-hidden"
        >
          <Link href="/" className="font-serif text-2xl font-bold tracking-tight text-foreground transition-colors z-10 shrink-0">
            PalatePass
          </Link>

          <motion.div 
            animate={{ 
              opacity: isCompact ? 0 : 1, 
              y: isCompact ? -10 : 0,
              filter: isCompact ? "blur(4px)" : "blur(0px)" 
            }}
            transition={{ duration: 0.2 }}
            className={`flex items-center gap-6 text-sm font-medium whitespace-nowrap ${isCompact ? "pointer-events-none" : ""}`}
          >
            {navLinksNode}
          </motion.div>
        </motion.div>
      </motion.nav>
    </>
  );
}
