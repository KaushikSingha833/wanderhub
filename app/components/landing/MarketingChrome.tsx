"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import AeroBrandWordmark from "../AeroBrandWordmark";
import LiquidGlassSurface from "../LiquidGlassSurface";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Menu, PlaneTakeoff, X } from "lucide-react";

export interface MarketingChromeProps {
  onAuth?: (mode: "login" | "signup") => void;
}

/**
 * Shared floating glass navigation bar for AERO's public marketing and architecture pages.
 */
export function MarketingHeader({ onAuth }: MarketingChromeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const triggerAuth = (mode: "login" | "signup") => {
    setMobileMenuOpen(false);
    if (onAuth) {
      onAuth(mode);
    } else {
      router.push(`/?auth=${mode}`);
    }
  };

  const isLandingHome = pathname === "/" || pathname === "/landing";
  const featuresHref = isLandingHome ? "#capabilities" : "/landing#capabilities";
  const networkHref = isLandingHome ? "#network" : "/landing#network";

  const navLinkClass = (path: string) =>
    pathname === path
      ? "text-white font-semibold"
      : "text-zinc-300 hover:text-white transition-colors";

  return (
    <header className="fixed top-4 left-0 right-0 z-50 px-4 md:px-6">
      <div className="relative mx-auto max-w-7xl rounded-full px-4 md:px-6 py-3 flex items-center justify-between">
        <LiquidGlassSurface
          tone="dark"
          borderRadius={999}
          borderWidth={0.07}
          brightness={52}
          opacity={0.93}
          blur={11}
          distortionScale={-140}
          displace={0.55}
          saturation={1.35}
          className={`!absolute inset-0 h-full w-full pointer-events-none transition-colors duration-300 ${
            isScrolled ? "!bg-[#070B12]/75" : "!bg-[#070B12]/45"
          }`}
        />
        <Link href="/landing" className="relative z-10 flex items-center gap-3 shrink-0 group">
          <span className="h-9 w-9 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.25)] group-hover:scale-105 transition-transform">
            <PlaneTakeoff className="h-4 w-4 text-emerald-400" />
          </span>
          <AeroBrandWordmark className="h-[18px] md:h-[20px] w-auto text-white" />
        </Link>

        <nav className="relative z-10 hidden lg:flex items-center gap-7 text-sm font-medium">
          <Link href="/platform" className={navLinkClass("/platform")}>
            Platform
          </Link>
          <Link href={featuresHref} className="text-zinc-300 hover:text-white transition-colors">
            Features
          </Link>
          <Link href="/infrastructure" className={navLinkClass("/infrastructure")}>
            Infrastructure
          </Link>
          <Link href="/security" className={navLinkClass("/security")}>
            Security
          </Link>
          <Link
            href="/partner/join"
            className="text-emerald-400 hover:text-emerald-300 transition-colors font-semibold"
          >
            B2B Portal
          </Link>
        </nav>

        <div className="relative z-10 hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={() => triggerAuth("login")}
            className="px-4 py-2 text-sm font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => triggerAuth("signup")}
            className="inline-flex items-center gap-2 rounded-full bg-white text-zinc-950 px-5 py-2.5 text-sm font-bold hover:bg-emerald-400 transition-all shadow-[0_0_24px_rgba(255,255,255,0.18)] cursor-pointer active:scale-95 group"
          >
            Start Planning
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="relative z-10 md:hidden p-2 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="md:hidden mt-3 mx-auto max-w-7xl rounded-3xl border border-white/15 bg-[#090D14]/95 backdrop-blur-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex flex-col gap-3 text-sm font-semibold text-zinc-200">
              <Link
                href="/platform"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-white/5"
              >
                Platform
              </Link>
              <Link
                href={featuresHref}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-white/5"
              >
                Features
              </Link>
              <Link
                href="/infrastructure"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-white/5"
              >
                Infrastructure
              </Link>
              <Link
                href={networkHref}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-white/5"
              >
                Global Network
              </Link>
              <Link
                href="/security"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-white/5"
              >
                Security
              </Link>
              <Link
                href="/partner/join"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-emerald-400"
              >
                Partner Portal
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => triggerAuth("login")}
                className="rounded-full border border-white/15 py-3 text-sm font-bold text-white"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => triggerAuth("signup")}
                className="rounded-full bg-emerald-400 py-3 text-sm font-bold text-zinc-950"
              >
                Start Free
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

/**
 * Shared architectural footer for AERO's public marketing and architecture pages.
 */
export function MarketingFooter({ onAuth }: MarketingChromeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isLandingHome = pathname === "/" || pathname === "/landing";

  const triggerAuth = (mode: "login" | "signup") => {
    if (onAuth) {
      onAuth(mode);
    } else {
      router.push(`/?auth=${mode}`);
    }
  };

  return (
    <footer className="relative bg-[#030508] border-t border-white/10 pt-20 pb-14 px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-16 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <Link href="/landing" className="inline-flex items-center gap-3">
              <span className="h-9 w-9 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <PlaneTakeoff className="h-4 w-4 text-emerald-400" />
              </span>
              <AeroBrandWordmark className="h-[22px] w-auto text-white" />
            </Link>
            <p className="text-zinc-400 text-sm leading-relaxed max-w-sm">
              The unified operating system for AI route orchestration, zero-commission hospitality bookings, and real-time group expense ledgers.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                Product
              </p>
              <ul className="space-y-2.5 text-zinc-300">
                <li>
                  <Link href="/platform" className="hover:text-emerald-400 transition-colors">
                    Platform Overview
                  </Link>
                </li>
                <li>
                  <Link
                    href={isLandingHome ? "#capabilities" : "/landing#capabilities"}
                    className="hover:text-emerald-400 transition-colors"
                  >
                    Core Modules
                  </Link>
                </li>
                <li>
                  <Link href="/landing" className="hover:text-emerald-400 transition-colors">
                    Showcase
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                Architecture
              </p>
              <ul className="space-y-2.5 text-zinc-300">
                <li>
                  <Link href="/infrastructure" className="hover:text-emerald-400 transition-colors">
                    Global Infrastructure
                  </Link>
                </li>
                <li>
                  <Link href="/security" className="hover:text-emerald-400 transition-colors">
                    Security &amp; Zero-Trust
                  </Link>
                </li>
                <li>
                  <Link href="/partner/join" className="hover:text-emerald-400 transition-colors">
                    B2B Hotel Portal
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                Workspace
              </p>
              <ul className="space-y-2.5 text-zinc-300">
                <li>
                  <button
                    type="button"
                    onClick={() => triggerAuth("login")}
                    className="hover:text-emerald-400 transition-colors cursor-pointer"
                  >
                    Traveler Sign In
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => triggerAuth("signup")}
                    className="hover:text-emerald-400 transition-colors cursor-pointer"
                  >
                    Create Free Account
                  </button>
                </li>
                <li>
                  <Link href="/partner/join" className="hover:text-emerald-400 transition-colors">
                    List a Property
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono uppercase tracking-widest text-zinc-500">
          <p>© {new Date().getFullYear()} AERO TECHNOLOGIES. ALL RIGHTS RESERVED.</p>
          <div className="flex items-center gap-2.5">
            <span>All Systems Nominal</span>
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        </div>
      </div>
    </footer>
  );
}

