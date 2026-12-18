"use client";
import dynamic from "next/dynamic";
import Sidebar from "../components/Sidebar";
import AeroBrandWordmark from "../components/AeroBrandWordmark";
import LoadingWidget from "../components/LoadingWidget";
import TopBarUserPill from "../components/TopBarUserPill";
import { useTravelerAuth } from "../lib/useTravelerAuth";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { collection, onSnapshot, query, orderBy, where, doc, updateDoc, getDoc } from "firebase/firestore";
import { onAuthStateChanged, User as FirebaseUser, signOut } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { cleanupTripDocumentsOnExpiry, deleteTripCompletely, isTripExpired } from "../lib/tripCleanup";
import { Map, Calendar, CreditCard, Settings, PlaneTakeoff, Users, LogOut, BedDouble, Menu, X, ArrowRight, Trash2, Archive, Plane, MessageSquare, Info, History, Check, RefreshCcw, Loader2, AlertTriangle, Play } from "lucide-react";

const TripWrappedModal = dynamic(() => import("../components/TripWrappedModal"), { ssr: false });

interface Trip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  inviteCode: string;
  members: string[];
  adminId?: string;
  imageUrl?: string;
  status?: string;
  docsCleanedOnExpiry?: boolean;
}

const TRAVEL_IMAGES = [
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&q=80",
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=800&q=80",
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80",
  "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800&q=80",
  "https://images.unsplash.com/photo-1504150558240-0b4fd8946624?w=800&q=80",
  "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&q=80",
  "https://images.unsplash.com/photo-1488085061387-422e29b40080?w=800&q=80",
  "https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=800&q=80",
];

const getTripImage = (id: string) => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash += id.charCodeAt(i);
  return TRAVEL_IMAGES[hash % TRAVEL_IMAGES.length];
};

export default function HistoryPage() {
  const router = useRouter();
  const { user, isAuthLoading } = useTravelerAuth();
  const [wrapId, setWrapId] = useState<string | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Bulk Selection State
  const [selectedTrips, setSelectedTrips] = useState<Set<string>>(new Set());

  // ✨ CUSTOM DIALOG STATE
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: "info" | "warning" | "danger";
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    type: "info",
  });

  const showDialog = (title: string, message: string, type: "info" | "warning" | "danger" = "info", onConfirm?: () => void, confirmText = "OK", cancelText?: string) => {
    setDialog({ isOpen: true, title, message, type, confirmText, cancelText, onConfirm });
  };

  const closeDialog = () => setDialog(prev => ({ ...prev, isOpen: false }));

  useEffect(() => {
    if (!user) return;

    // Fetches ONLY Archived Trips
    const q = query(
      collection(db, "trips"),
      where("members", "array-contains", user.uid),
      where("status", "==", "archived"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tripsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Trip, 'id'>),
      }));
      setTrips(tripsData);
      setIsLoading(false);

      // Ensure expired trips sitting in History also have their uploaded docs cleaned
      tripsData.forEach((t) => {
        if (isTripExpired(t.endDate) && !t.docsCleanedOnExpiry) {
          cleanupTripDocumentsOnExpiry(t.id);
        }
      });
      
      // Clean up selected trips if they get deleted/restored externally
      setSelectedTrips(prev => {
        const newSet = new Set(prev);
        const currentIds = new Set(tripsData.map(t => t.id));
        for (const id of newSet) {
          if (!currentIds.has(id)) newSet.delete(id);
        }
        return newSet;
      });
    });
    return () => unsubscribe();
  }, [user]);

  // Derived state to know which trips the user has permission to delete/restore
  const adminTrips = trips.filter(t => t.adminId === user?.uid);

  // Toggle Individual Selection
  const handleToggleSelect = (e: React.MouseEvent, tripId: string) => {
    e.stopPropagation();
    const newSet = new Set(selectedTrips);
    if (newSet.has(tripId)) newSet.delete(tripId);
    else newSet.add(tripId);
    setSelectedTrips(newSet);
  };

  // Toggle Select All
  const handleSelectAll = () => {
    if (selectedTrips.size === adminTrips.length && adminTrips.length > 0) {
      setSelectedTrips(new Set()); // Deselect all
    } else {
      setSelectedTrips(new Set(adminTrips.map(t => t.id))); // Select all
    }
  };

  // Bulk Delete Engine
  const handleBulkDelete = async () => {
    if (selectedTrips.size === 0) return;
    
    showDialog(
      "Delete Selected Trips?",
      `Are you sure you want to permanently delete ${selectedTrips.size} trips along with all their chats, vault documents, and itinerary data? This cannot be undone.`,
      "danger",
      async () => {
        closeDialog();
        try {
          await Promise.all(Array.from(selectedTrips).map(id => deleteTripCompletely(id)));
          setSelectedTrips(new Set());
        } catch (error) {
          console.error("Error during bulk delete:", error);
          showDialog("Error", "Failed to delete some trips.", "danger");
        }
      },
      "Delete Permanently",
      "Cancel"
    );
  };

  // Single Delete Engine
  const handleDeleteTrip = async (e: React.MouseEvent, tripId: string, tripTitle: string) => {
    e.stopPropagation();
    
    showDialog(
      "Delete Trip History?",
      `Are you sure you want to permanently delete "${tripTitle}" along with all its chats, vault documents, and itinerary data? This cannot be undone.`,
      "danger",
      async () => {
        closeDialog();
        try {
          await deleteTripCompletely(tripId);
          // Remove from selection if it was selected
          if (selectedTrips.has(tripId)) {
            const newSet = new Set(selectedTrips);
            newSet.delete(tripId);
            setSelectedTrips(newSet);
          }
        } catch (error) {
          console.error("Error deleting trip:", error);
          showDialog("Error", "Failed to delete trip.", "danger");
        }
      },
      "Delete Permanently",
      "Cancel"
    );
  };

  // Single Restore Engine
  const handleRestoreTrip = async (e: React.MouseEvent, tripId: string, tripTitle: string) => {
    e.stopPropagation();
    
    showDialog(
      "Restore Trip?",
      `Do you want to restore "${tripTitle}" back to your active dashboard?`,
      "info",
      async () => {
        closeDialog();
        try {
          await updateDoc(doc(db, "trips", tripId), {
            status: "active"
          });
          // Remove from selection if it was selected
          if (selectedTrips.has(tripId)) {
            const newSet = new Set(selectedTrips);
            newSet.delete(tripId);
            setSelectedTrips(newSet);
          }
        } catch (error) {
          console.error("Error restoring trip:", error);
          showDialog("Error", "Failed to restore trip.", "danger");
        }
      },
      "Restore Trip",
      "Cancel"
    );
  };

  // 🛡️ LOADING SCREEN: Hide page until verified
  if (isAuthLoading) {
    return <LoadingWidget fullScreen />;
  }

  if (!user) return null;

  // ✨ DYNAMIC AVATAR GENERATION
  let rawName = user.displayName || "";
  let avatarName = (rawName.trim() === "" || rawName.trim().toLowerCase() === "traveler") 
    ? (user.email?.charAt(0).toUpperCase() || "U") 
    : rawName;
  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(avatarName)}&background=10b981&color=fff&length=1`;

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-zinc-950 font-sans text-zinc-900 dark:text-zinc-100 overflow-hidden transition-colors duration-300 selection:bg-emerald-500/20">

      {/* MOBILE MENU BLUR */}
      <Sidebar isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">

        {/* MOBILE TOP BAR */}
        <div className="md:hidden h-16 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between px-4 shrink-0 z-40 sticky top-0 transition-colors">
          <div className="flex items-center">
            <div className="h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center mr-2 shadow-sm">
              <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-900" />
            </div>
            <AeroBrandWordmark className="h-[18px] w-auto text-zinc-900 dark:text-white" />
          </div>
          <div className="flex items-center gap-1.5">
            <TopBarUserPill compact onLogout={() => signOut(auth)} />
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-1.5 text-zinc-600 dark:text-zinc-400 rounded-full transition-colors"><Menu className="h-5 w-5" /></button>
          </div>
        </div>

        {/* DESKTOP HEADER */}
        <header className="hidden md:flex h-24 items-center justify-between px-10 z-40 shrink-0 sticky top-0 transition-all bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl border-b border-zinc-200/80 dark:border-white/10">
          <div>
            <h2 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tighter">Trip History</h2>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mt-1">Archived journeys &amp; memories</p>
          </div>
          <TopBarUserPill onLogout={() => signOut(auth)} />
        </header>

        <main className="flex-1 overflow-y-auto p-6 pb-28 md:p-12 custom-scrollbar relative z-10">
          <div className="max-w-[1200px] mx-auto pb-24">

            {/* EDITORIAL WELCOME AREA */}
            <div className="mb-12 mt-4 md:mt-0 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <p className="text-zinc-500 dark:text-zinc-400 font-bold tracking-widest uppercase text-[11px] mb-3">Memory Lane</p>
              <h1 className="text-4xl md:text-6xl font-black text-zinc-900 dark:text-white tracking-tighter leading-tight flex items-center gap-4">
                Past Adventures <Archive className="h-10 w-10 text-zinc-300 dark:text-zinc-700" />
              </h1>
              <p className="text-zinc-500 mt-4 font-medium max-w-xl">
                Your archived trips are preserved here. You can still view your past itineraries, group chats, and settled expenses.
              </p>
            </div>

            {/* SELECTION TOOLBAR */}
            {!isLoading && adminTrips.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-zinc-100 dark:bg-zinc-900/40 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 p-4 rounded-[1.5rem] mb-8 animate-in fade-in duration-500 gap-4">
                <div className="flex items-center gap-4">
                  <button onClick={handleSelectAll} className="flex items-center gap-3 text-sm font-bold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors group">
                    <div className={`h-6 w-6 rounded-md border flex items-center justify-center transition-all ${selectedTrips.size === adminTrips.length && adminTrips.length > 0 ? 'bg-emerald-500 border-emerald-500 text-zinc-950 shadow-sm' : 'bg-white dark:bg-black/50 border-zinc-300 dark:border-zinc-600 group-hover:border-zinc-400 dark:group-hover:border-zinc-400 text-transparent'}`}>
                      <Check className="h-4 w-4" />
                    </div>
                    {selectedTrips.size === adminTrips.length && adminTrips.length > 0 ? 'Deselect All' : 'Select All'}
                  </button>
                  <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                    ({selectedTrips.size} Selected)
                  </span>
                </div>
                
                <button 
                  onClick={handleBulkDelete}
                  disabled={selectedTrips.size === 0}
                  className={`flex items-center justify-center px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all ${selectedTrips.size > 0 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-500 border border-rose-500/20 hover:bg-rose-500 hover:text-zinc-50 shadow-sm active:scale-95' : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-400 border border-transparent cursor-not-allowed opacity-50'}`}
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Delete Selected
                </button>
              </div>
            )}

            {/* TRIPS GRID (DESATURATED ARCHIVE DESIGN) */}
            {isLoading ? (
              <div className="flex justify-center py-20"><div className="animate-spin h-8 w-8 border-4 border-zinc-900 dark:border-white border-t-transparent rounded-full"></div></div>
            ) : trips.length === 0 ? (
              <div className="text-center py-32 bg-transparent rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 animate-in zoom-in-95 duration-500">
                <div className="h-16 w-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                  <Archive className="h-6 w-6 text-zinc-400 dark:text-zinc-500" />
                </div>
                <h3 className="text-xl font-bold text-zinc-900 dark:text-white tracking-tight">No archived trips yet</h3>
                <p className="text-zinc-500 dark:text-zinc-400 font-medium mt-2 mb-8 text-sm">When your active trips expire, they will be automatically moved here.</p>
                <Link href="/" className="bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 px-8 py-3 rounded-full font-bold shadow-md hover:opacity-90 transition-opacity active:scale-95 text-sm">Return to Dashboard</Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
                {trips.map((trip) => {
                  
                  const isExpired = isTripExpired(trip.endDate);

                  return (
                    <div key={trip.id} onClick={() => router.push(`/trips/${trip.id}`)} className={`group relative h-80 rounded-[2rem] overflow-hidden hover:-translate-y-2 transition-all duration-500 cursor-pointer bg-zinc-200 dark:bg-zinc-800 border-2 ${selectedTrips.has(trip.id) ? 'border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.2)]' : 'border-transparent shadow-sm hover:shadow-2xl hover:shadow-zinc-500/20 dark:hover:shadow-black/50'}`}>
                      
                      {/* Full Cover Image - Filtered to look "Past" */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={trip.imageUrl || getTripImage(trip.id)} alt={trip.title} className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out filter ${selectedTrips.has(trip.id) ? 'grayscale-0 opacity-100 scale-105' : 'grayscale-[0.6] opacity-70 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-105'}`} />
                      
                      {/* Dark Gradient Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10 opacity-90 transition-opacity duration-500"></div>

                      {/* Checkbox & Archived Badge Container */}
                      <div className="absolute top-5 left-5 z-20 flex items-center gap-3">
                        {trip.adminId === user.uid && (
                          <div 
                            onClick={(e) => handleToggleSelect(e, trip.id)}
                            className={`h-7 w-7 rounded-md backdrop-blur-md border flex items-center justify-center transition-all shadow-lg cursor-pointer ${selectedTrips.has(trip.id) ? 'bg-emerald-500 border-emerald-500 text-zinc-950 scale-110' : 'bg-black/50 border-white/30 text-transparent hover:border-white/60 hover:bg-black/70'}`}
                          >
                            <Check className="h-4 w-4" />
                          </div>
                        )}
                        
                        <div className="bg-zinc-950/80 backdrop-blur-md border border-zinc-700/50 text-zinc-300 px-3 py-1.5 rounded-full flex items-center text-[10px] font-bold uppercase tracking-widest shadow-lg pointer-events-none">
                          <Archive className="h-3 w-3 mr-1.5" /> Archived
                        </div>
                      </div>

                      {/* ✨ UPDATED: Top Right Admin Actions - Only show Restore if NOT expired */}
                      {trip.adminId === user.uid && (
                        <div className="absolute top-5 right-5 z-20 flex flex-col gap-2">
                          {!isExpired && (
                            <button
                              onClick={(e) => handleRestoreTrip(e, trip.id, trip.title)}
                              className="h-10 w-10 bg-emerald-500 text-zinc-950 hover:bg-emerald-400 backdrop-blur-md border border-emerald-400/50 rounded-full flex items-center justify-center transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 shadow-[0_0_15px_rgba(16,185,129,0.3)] scale-100 md:scale-90 md:group-hover:scale-100"
                              title="Restore to Dashboard"
                            >
                              <RefreshCcw className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={(e) => handleDeleteTrip(e, trip.id, trip.title)}
                            className="h-10 w-10 bg-white/10 hover:bg-rose-500/90 backdrop-blur-md border border-white/20 text-white rounded-full flex items-center justify-center transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 shadow-lg scale-100 md:scale-90 md:group-hover:scale-100"
                            title="Permanently Delete History"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}

                      {/* Floating Pill Info Box */}
                      <button
                        type="button"
                        aria-label={`Play Trip Wrapped for ${trip.title}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setWrapId(trip.id);
                        }}
                        className="absolute left-5 top-20 z-20 flex items-center gap-2 rounded-full bg-emerald-200 px-4 py-2.5 text-sm font-bold text-emerald-950 shadow-lg transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <Play className="h-4 w-4 fill-current" /> Trip Wrapped
                      </button>

                      <div className="absolute bottom-5 left-5 right-5 bg-zinc-950/60 backdrop-blur-xl border border-white/10 p-5 rounded-3xl flex justify-between items-center shadow-2xl transform translate-y-0 md:translate-y-2 md:group-hover:translate-y-0 transition-transform duration-500">
                        <div className="min-w-0 pr-4">
                          <h3 className="text-xl font-bold text-white truncate drop-shadow-md mb-1.5">{trip.title}</h3>
                          <div className="flex items-center gap-3">
                            <span className="flex items-center text-zinc-400 text-xs font-bold">
                              <Calendar className="h-3.5 w-3.5 mr-1 opacity-80" /> {new Date(trip.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                            <span className="h-1 w-1 bg-zinc-600 rounded-full"></span>
                            <span className="flex items-center text-zinc-400 text-xs font-bold">
                              <Users className="h-3.5 w-3.5 mr-1 opacity-80" /> {trip.members?.length || 1}
                            </span>
                          </div>
                        </div>
                        
                        {/* Enter Button */}
                        <div className="h-10 w-10 shrink-0 bg-white/10 border border-white/20 text-white rounded-full flex items-center justify-center shadow-lg group-hover:bg-white group-hover:text-zinc-950 transition-colors duration-300">
                          <ArrowRight className="h-4 w-4" />
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {wrapId && trips.some((t) => t.id === wrapId && t.members?.includes(user.uid)) && (
        <TripWrappedModal isOpen tripId={wrapId} onClose={() => setWrapId(null)} />
      )}

      {/* ✨ CUSTOM ALERT DIALOG MODAL */}
      {dialog.isOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-zinc-900/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-950 rounded-[2.5rem] p-8 md:p-10 max-w-md w-full shadow-2xl border border-zinc-200 dark:border-zinc-800 animate-in zoom-in-95 duration-200 relative">
            <button onClick={closeDialog} className="absolute top-6 right-6 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors active:scale-95">
              <X className="h-4 w-4" />
            </button>
            
            <div className="flex items-center gap-4 mb-6">
              <div className={`h-14 w-14 rounded-full flex items-center justify-center shrink-0 border shadow-sm ${
                dialog.type === 'danger' ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-500 border-rose-200 dark:border-rose-500/20' :
                dialog.type === 'warning' ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-500 border-amber-200 dark:border-amber-500/20' :
                'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 border-emerald-200 dark:border-emerald-500/20'
              }`}>
                {dialog.type === 'danger' ? <AlertTriangle className="h-6 w-6" /> : 
                 dialog.type === 'warning' ? <AlertTriangle className="h-6 w-6" /> : 
                 <Info className="h-6 w-6" />}
              </div>
              <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">{dialog.title}</h3>
            </div>
            
            <p className="text-zinc-600 dark:text-zinc-400 font-medium mb-10 leading-relaxed text-sm">
              {dialog.message}
            </p>
            
            <div className="flex flex-col sm:flex-row gap-3 justify-end">
              {dialog.cancelText && (
                <button onClick={closeDialog} className="px-8 py-4 rounded-full font-bold text-[10px] uppercase tracking-widest text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors w-full sm:w-auto text-center active:scale-95">
                  {dialog.cancelText}
                </button>
              )}
              <button 
                onClick={dialog.onConfirm || closeDialog} 
                className={`px-8 py-4 rounded-full font-bold text-[10px] uppercase tracking-widest transition-all w-full sm:w-auto text-center active:scale-95 ${
                  dialog.type === 'danger' ? 'bg-rose-500 hover:bg-rose-400 text-zinc-950 shadow-[0_0_15px_rgba(244,63,94,0.2)]' : 
                  'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}