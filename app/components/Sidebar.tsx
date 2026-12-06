"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Map, Calendar, CreditCard, Settings, PlaneTakeoff, Plane, MessageSquare, History, Info, BedDouble, X } from "lucide-react";

export default function Sidebar({ isMobileMenuOpen, setIsMobileMenuOpen }: { isMobileMenuOpen: boolean; setIsMobileMenuOpen: (v: boolean) => void }) {
  const pathname = usePathname();

  const getLinkClasses = (path: string) => {
    const isActive = pathname === path || (path !== "/" && pathname?.startsWith(path + '/'));
    return isActive 
      ? "flex items-center px-4 py-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-xl text-sm font-bold tracking-wide transition-all border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]" 
      : "flex items-center px-4 py-3 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white rounded-xl text-sm font-medium tracking-wide transition-all border border-transparent hover:border-zinc-200 dark:hover:border-white/5";
  };

  return (
    <>
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-md z-40 md:hidden transition-opacity" 
          onClick={() => setIsMobileMenuOpen(false)} 
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white/90 dark:bg-zinc-950/80 backdrop-blur-2xl border-r border-zinc-200 dark:border-white/5 flex flex-col transform transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] print:hidden ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0`}>
        <div className="h-24 flex items-center px-8 border-b border-zinc-200 dark:border-white/5 shrink-0">
          <div className="h-8 w-8 bg-emerald-500/10 rounded-full flex items-center justify-center mr-3 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
            <PlaneTakeoff className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <span className="text-xl font-black tracking-widest text-zinc-900 dark:text-white uppercase">AERO</span>
          <button onClick={() => setIsMobileMenuOpen(false)} className="ml-auto md:hidden p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white rounded-full transition-colors"><X className="h-5 w-5" /></button>
        </div>
        
        <nav className="flex-1 px-4 py-8 overflow-y-auto custom-scrollbar flex flex-col gap-1.5">
          <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/")}><Map className="h-4 w-4 mr-3" /> Dashboard</Link>
          <Link href="/itineraries" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/itineraries")}><Calendar className="h-4 w-4 mr-3" /> Itineraries</Link>
          <Link href="/chat" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/chat")}><MessageSquare className="h-4 w-4 mr-3" /> Group Chat</Link>
          <Link href="/expenses" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/expenses")}><CreditCard className="h-4 w-4 mr-3" /> Expenses</Link>
          <Link href="/flights" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/flights")}><Plane className="h-4 w-4 mr-3" /> Book Flights</Link>
          <Link href="/hotels" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/hotels")}><BedDouble className="h-4 w-4 mr-3" /> Book Hotels</Link>
          <Link href="/history" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/history")}><History className="h-4 w-4 mr-3" /> Trip History</Link>
          <Link href="/settings" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/settings")}><Settings className="h-4 w-4 mr-3" /> Settings</Link>
          
          <div className="mt-auto pt-6 border-t border-zinc-200 dark:border-white/5">
            <Link href="/about" onClick={() => setIsMobileMenuOpen(false)} className={getLinkClasses("/about")}>
              <Info className="h-4 w-4 mr-3" /> About Us
            </Link>
          </div>
        </nav>
      </aside>
    </>
  );
}
