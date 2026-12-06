"use client";
import Sidebar from "../components/Sidebar";
import ChatTextureBackground from "../components/ChatTextureBackground";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { 
  Map, Calendar, CreditCard, Settings, PlaneTakeoff, Menu, X, 
  BedDouble, Plane, MessageSquare, Loader2, ArrowRight, Info, 
  Users, History, LogOut 
} from "lucide-react";

interface Trip {
  id: string;
  title: string;
  startDate: string;
  memberCount: number;
}

export default function ChatHubPage() {
  const router = useRouter();
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
        setIsAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "trips"), 
      where("members", "array-contains", user.uid), 
      where("status", "==", "active")
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tripsData = snapshot.docs.map(doc => ({
        id: doc.id,
        title: doc.data().title,
        startDate: doc.data().startDate,
        memberCount: doc.data().members?.length || 1
      })) as Trip[];
      
      setTrips(tripsData);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/");
    } catch (error) {
      console.error(error);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#FDFDFD] dark:bg-zinc-950">
        <Loader2 className="h-10 w-10 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-zinc-950 font-sans text-zinc-900 dark:text-white overflow-hidden transition-colors duration-300 selection:bg-emerald-500/20">
      
      <Sidebar isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <ChatTextureBackground />

        <div className="md:hidden h-20 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-2xl border-b border-zinc-200 dark:border-white/5 flex items-center justify-between px-6 shrink-0 z-30 sticky top-0 transition-colors">
          <div className="flex items-center">
            <div className="h-8 w-8 bg-emerald-500/10 rounded-full flex items-center justify-center mr-2 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
              <PlaneTakeoff className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-xl font-black tracking-widest text-zinc-900 dark:text-white uppercase">AERO</span>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-white font-bold flex items-center justify-center text-xs shadow-inner overflow-hidden">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                user?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || "U"
              )}
            </div>
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 -mr-2 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-full transition-colors"><Menu className="h-6 w-6" /></button>
          </div>
        </div>

        <header className="hidden md:flex h-24 items-center justify-end px-12 z-20 shrink-0 sticky top-0 transition-all bg-white/80 dark:bg-zinc-950/80 backdrop-blur-2xl border-b border-zinc-200 dark:border-white/5">
          <div className="flex items-center gap-6">
            
            <div className="h-8 w-px bg-zinc-200 dark:bg-white/10"></div>

            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-white font-bold flex items-center justify-center text-sm shadow-inner overflow-hidden">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  user?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || "U"
                )}
              </div>

              <button 
                onClick={handleLogout} 
                title="Log Out"
                className="flex items-center justify-center h-10 w-10 rounded-full text-zinc-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-all border border-transparent"
              >
                <LogOut className="h-[22px] w-[22px]" strokeWidth={2} />
              </button>
            </div>

          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6 md:p-12 custom-scrollbar relative z-10">
          <div className="max-w-[1200px] mx-auto pb-24">
            
            <div className="mb-12 mt-4 md:mt-0 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <p className="text-zinc-500 font-bold tracking-widest uppercase text-[11px] mb-3">Communications</p>
              <h1 className="text-4xl md:text-6xl font-black text-zinc-900 dark:text-white tracking-tighter leading-tight mb-4">
                Active Conversations
              </h1>
              <p className="text-lg text-zinc-600 dark:text-zinc-400 font-medium">
                Select a trip to coordinate with your travel crew.
              </p>
            </div>

            {isLoading ? (
              <div className="py-24 flex flex-col items-center justify-center text-zinc-500 dark:text-zinc-400">
                <Loader2 className="h-10 w-10 text-emerald-500 animate-spin mb-6" />
                <p className="font-bold text-[10px] uppercase tracking-widest text-zinc-500">Loading Connections...</p>
              </div>
            ) : trips.length === 0 ? (
              <div className="text-center py-32 bg-zinc-50 dark:bg-zinc-900/30 backdrop-blur-xl rounded-[2rem] border border-dashed border-zinc-300 dark:border-white/10 animate-in zoom-in-95 duration-500">
                <div className="h-20 w-20 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                  <MessageSquare className="h-8 w-8 text-zinc-400 dark:text-zinc-500" />
                </div>
                <h3 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">No active chats</h3>
                <p className="text-zinc-500 dark:text-zinc-400 font-medium mt-2 mb-8 text-sm">Create or join a trip to start chatting.</p>
                <Link href="/" className="inline-flex bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 px-8 py-3 rounded-full font-bold shadow-lg dark:shadow-[0_0_15px_rgba(255,255,255,0.2)] hover:opacity-90 transition-opacity active:scale-95 text-sm">Return to Dashboard</Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
                {trips.map(trip => (
                  <Link key={trip.id} href={`/chat/${trip.id}`} className="group relative bg-white dark:bg-zinc-950/80 backdrop-blur-2xl p-6 md:p-8 rounded-[2rem] border border-zinc-200 dark:border-white/5 shadow-lg dark:shadow-2xl hover:border-zinc-300 dark:hover:border-white/10 hover:-translate-y-1 transition-all duration-500 overflow-hidden flex flex-col h-56 cursor-pointer">
                    
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 group-hover:bg-emerald-500/15 rounded-full blur-3xl transition-all duration-700"></div>

                    <div className="relative z-10 flex items-start justify-between mb-auto">
                      <div className="h-14 w-14 rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-900 shadow-sm dark:shadow-[0_0_15px_rgba(0,0,0,0.5)] flex items-center justify-center text-zinc-900 dark:text-white group-hover:scale-110 group-hover:border-emerald-500/50 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-all duration-300">
                        <MessageSquare className="h-6 w-6" />
                      </div>
                      <div className="bg-emerald-500/10 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 flex items-center">
                        <Users className="h-3.5 w-3.5 mr-1.5 text-emerald-600 dark:text-emerald-500" /> {trip.memberCount}
                      </div>
                    </div>

                    <div className="relative z-10 mt-auto pt-6 border-t border-zinc-100 dark:border-white/5">
                      <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors truncate">{trip.title}</h3>
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center">
                          <Calendar className="h-3 w-3 mr-1.5" /> Starts {new Date(trip.startDate).toLocaleDateString()}
                        </p>
                        <div className="h-10 w-10 bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 rounded-full flex items-center justify-center shadow-lg group-hover:bg-emerald-500 group-hover:text-white dark:group-hover:text-zinc-950 transition-colors duration-300 transform group-hover:translate-x-1">
                          <ArrowRight className="h-4 w-4" />
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}