"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AeroBrandWordmark from "./AeroBrandWordmark";
import MobileBottomNav from "./MobileBottomNav";
import { AnimatePresence, motion } from "framer-motion";
import {
  BedDouble,
  Calendar,
  ChevronRight,
  Compass,
  CreditCard,
  FolderLock,
  History,
  Info,
  Map,
  MessageSquare,
  Plane,
  PlaneTakeoff,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";

const PRIMARY_NAV = [
  { href: "/", label: "Dashboard", icon: Map },
  { href: "/pitstop", label: "Pitstop Finder", icon: Compass },
  { href: "/guardian", label: "Guardian Safety", icon: ShieldCheck },
  { href: "/itineraries", label: "Itineraries", icon: Calendar },
  { href: "/chat", label: "Group Chat", icon: MessageSquare },
  { href: "/vault", label: "Travel Vault", icon: FolderLock },
  { href: "/expenses", label: "Expenses", icon: CreditCard },
  { href: "/flights", label: "Book Flights", icon: Plane },
  { href: "/hotels", label: "Book Hotels", icon: BedDouble },
  { href: "/history", label: "Trip History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({
  isMobileMenuOpen,
  setIsMobileMenuOpen,
}: {
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (v: boolean) => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMobileMenuOpen, setIsMobileMenuOpen]);

  const isRouteActive = (path: string) =>
    pathname === path || (path !== "/" && pathname?.startsWith(path + "/"));

  const getDesktopLinkClasses = (path: string) =>
    isRouteActive(path)
      ? "flex items-center px-4 py-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-xl text-sm font-bold tracking-wide transition-all border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]"
      : "flex items-center px-4 py-3 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white rounded-xl text-sm font-medium tracking-wide transition-all border border-transparent hover:border-zinc-200 dark:hover:border-white/5";

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex w-64 bg-white/90 dark:bg-zinc-950/80 backdrop-blur-2xl border-r border-zinc-200 dark:border-white/5 flex-col shrink-0 print:hidden">
        <div className="h-24 flex items-center px-8 border-b border-zinc-200 dark:border-white/5 shrink-0">
          <div className="h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center mr-3 shadow-sm">
            <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
          </div>
          <AeroBrandWordmark className="h-[18px] w-auto text-zinc-900 dark:text-white" />
        </div>

        <nav className="flex-1 px-4 py-8 overflow-y-auto custom-scrollbar flex flex-col gap-1.5">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={getDesktopLinkClasses(item.href)}
              >
                <Icon className="h-4 w-4 mr-3" /> {item.label}
              </Link>
            );
          })}

          <div className="mt-auto pt-6 border-t border-zinc-200 dark:border-white/5">
            <Link href="/about" className={getDesktopLinkClasses("/about")}>
              <Info className="h-4 w-4 mr-3" /> About Us
            </Link>
          </div>
        </nav>
      </aside>

      {/* MOBILE FLOATING GLASS DRAWER (MATCHES LANDING MENU) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 print:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed top-4 left-4 right-4 z-50 rounded-3xl border border-zinc-200 dark:border-white/15 bg-white/95 dark:bg-[#090D14]/95 backdrop-blur-2xl shadow-2xl overflow-hidden max-h-[calc(100dvh-2rem)] flex flex-col"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80 dark:border-white/10 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center shadow-sm">
                    <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
                  </div>
                  <AeroBrandWordmark className="h-[17px] w-auto text-zinc-900 dark:text-white" />
                </div>

                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-full bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="p-4 overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-1 divide-y divide-zinc-100 dark:divide-white/5">
                  {[...PRIMARY_NAV, { href: "/about", label: "About Us", icon: Info }].map(
                    (item) => {
                      const Icon = item.icon;
                      const active = isRouteActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`flex items-center justify-between py-3 px-3 rounded-2xl transition-colors ${
                            active
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold"
                              : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-white/5 font-semibold"
                          }`}
                        >
                          <span className="flex items-center gap-3 text-sm">
                            <span
                              className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                                active
                                  ? "bg-emerald-500 text-white dark:text-zinc-950"
                                  : "bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            {item.label}
                          </span>
                          <ChevronRight
                            className={`h-4 w-4 ${
                              active ? "text-emerald-500" : "text-zinc-400"
                            }`}
                          />
                        </Link>
                      );
                    }
                  )}
                </div>
              </nav>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <MobileBottomNav />
    </>
  );
}
