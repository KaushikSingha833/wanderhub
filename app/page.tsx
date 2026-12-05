"use client";
import Sidebar from "./components/Sidebar";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { collection, addDoc, onSnapshot, query, orderBy, where, getDocs, getDoc, doc, updateDoc, arrayUnion, deleteDoc, setDoc } from "firebase/firestore";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from "firebase/auth";
import { auth, db } from "./lib/firebase";
import { Map, Calendar, Plus, PlaneTakeoff, Globe, Clock, User as UserIcon, Users, LogOut, Menu, X, ArrowRight, Archive, Lock, AlertCircle, ShieldCheck, Zap, Loader2, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import TripWrappedModal from "./components/TripWrappedModal";
import LandingPage from "./components/LandingPage";

interface Trip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  inviteCode: string;
  members: string[];
  adminId?: string;
  memberNames?: Record<string, string>;
  imageUrl?: string;
  status?: string; 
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

export default function Home() {
  const router = useRouter();

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [showLanding, setShowLanding] = useState(true);

  // AUTH STATE
  const [isLoginMode, setIsLoginMode] = useState(true);

  useEffect(() => {
    const authParam = new URLSearchParams(window.location.search).get("auth");
    if (authParam === "login") {
      setIsLoginMode(true);
      setShowLanding(false);
    } else if (authParam === "signup") {
      setIsLoginMode(false);
      setShowLanding(false);
    }
  }, []);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");

  // ✨ PHASE 1: OTP STATE
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");

  // FORGOT PASSWORD STATE
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // ✨ TRIP WRAPPED STATE
  const [isWrapOpen, setIsWrapOpen] = useState(false);
  const [completedWrapTrip, setCompletedWrapTrip] = useState<Trip | null>(null);

  // ✨ EXTEND TRIP STATE
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false);
  const [selectedTripToExtend, setSelectedTripToExtend] = useState<Trip | null>(null);
  const [newEndDate, setNewEndDate] = useState("");
  const [isExtending, setIsExtending] = useState(false);

  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [joinCode, setJoinCode] = useState("");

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

  // 🛡️ SECURITY GUARD: Travelers Only
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        // Allow unauthenticated users to see the landing page
        setUser(null);
        setIsAuthLoading(false);
      } else {
        try {
          // Fetch user profile to check their role
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          
          if (userDoc.exists() && userDoc.data().role === "hotel_partner") {
            // Bouncer: Kick Hotel Partners OUT of the customer site!
            router.push("/partner/dashboard");
            return;
          }

          // If they pass the check, let them into the traveler dashboard
          setUser(currentUser);
          setIsAuthLoading(false);
          
        } catch (error) {
          console.error("Auth check error:", error);
          setIsAuthLoading(false);
        }
      }
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "trips"),
      where("members", "array-contains", user.uid),
      where("status", "==", "active"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tripsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Trip, 'id'>),
      }));

      // ✨ AUTO-ARCHIVE LOGIC: Clean up trips that have ended
      const today = new Date();
      const localMonth = String(today.getMonth() + 1).padStart(2, '0');
      const localDay = String(today.getDate()).padStart(2, '0');
      const todayStr = `${today.getFullYear()}-${localMonth}-${localDay}`; // Safely gets local YYYY-MM-DD
      
      const activeTrips: Trip[] = [];
      let recentlyCompleted: Trip | null = null; // Track if a trip just ended

      tripsData.forEach((trip) => {
        // If the trip's end date is strictly before today, it's over.
        if (trip.endDate && trip.endDate < todayStr) {
          // Auto-archive it in Firebase so it moves to the History page permanently
          updateDoc(doc(db, "trips", trip.id), { status: "archived" }).catch(console.error);
          if (!recentlyCompleted) recentlyCompleted = trip; // Set the wrapped trip
        } else {
          activeTrips.push(trip);
        }
      });

      setTrips(activeTrips);
      if (recentlyCompleted) setCompletedWrapTrip(recentlyCompleted);
      setIsLoading(false);
    });
    
    return () => unsubscribe();
  }, [user]);

  const handleGoogleSignIn = async () => {
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError("");
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // ✨ PHASE 1 & 2: SECURE OTP EMAIL SENDING WITH RATE LIMITING
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    try {
      if (!isLoginMode && !authName.trim()) throw new Error("Please enter your full name.");
      if (authPassword.length < 6) throw new Error("Password must be at least 6 characters.");

      const cleanEmail = authEmail.toLowerCase().trim();

      // 🛡️ PHASE 2: RATE LIMIT CHECK
      const attemptRef = doc(db, "login_attempts", cleanEmail);
      const attemptSnap = await getDoc(attemptRef);
      if (attemptSnap.exists()) {
        const attemptData = attemptSnap.data();
        if (attemptData.lockedUntil && attemptData.lockedUntil.toDate() > new Date()) {
          const minutesLeft = Math.ceil((attemptData.lockedUntil.toDate().getTime() - Date.now()) / 60000);
          throw new Error(`Too many failed attempts. Try again in ${minutesLeft} minutes.`);
        }
      }

      // 1. Generate a 6-digit secure code
      const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
      
      // 2. Save it to Firestore temporarily (Expires in 10 minutes)
      await setDoc(doc(db, "temp_otps", cleanEmail), {
        code: generatedOtp,
        expiresAt: new Date(Date.now() + 10 * 60000), 
        type: isLoginMode ? "login" : "register"
      });

      // 3. Trigger the Email API
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: generatedOtp })
      });

      // 4. Strict check: If email fails to send, throw error and stop process
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to send verification email. Please check your configuration.");
      }

      // If email sent successfully, show modal
      setShowOtpModal(true);

    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // ✨ VERIFY OTP & FINALIZE LOGIN WITH BRUTE-FORCE PROTECTION
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    const cleanEmail = authEmail.toLowerCase().trim();

    try {
      const otpDocRef = doc(db, "temp_otps", cleanEmail);
      const otpDoc = await getDoc(otpDocRef);

      if (!otpDoc.exists()) throw new Error("Verification code expired or invalid.");
      
      const data = otpDoc.data();
      
      // Validation Checks
      if (data.code !== otpInput) throw new Error("Incorrect verification code.");
      if (data.expiresAt.toDate() < new Date()) throw new Error("Code has expired. Please request a new one.");

      // Success! Delete the OTP document so it can't be reused
      await deleteDoc(otpDocRef);

      // Finalize Firebase Auth
      if (isLoginMode) {
        await signInWithEmailAndPassword(auth, cleanEmail, authPassword);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, authPassword);
        await setDoc(doc(db, "users", userCredential.user.uid), {
          uid: userCredential.user.uid,
          email: userCredential.user.email,
          role: "traveler",
          createdAt: new Date(),
        });
        await updateProfile(userCredential.user, { displayName: authName.trim() });
        setUser({ ...userCredential.user, displayName: authName.trim() } as FirebaseUser);
      }
      
      // 🛡️ RESET RATE LIMIT COUNTER ON SUCCESS
      await deleteDoc(doc(db, "login_attempts", cleanEmail)).catch(() => {});

      setShowOtpModal(false);
      setOtpInput("");
    } catch (err: any) {
      // 🛡️ RECORD FAILED ATTEMPT
      const attemptRef = doc(db, "login_attempts", cleanEmail);
      const attemptSnap = await getDoc(attemptRef);
      let currentAttempts = 1;

      if (attemptSnap.exists()) {
        currentAttempts = (attemptSnap.data().failedAttempts || 0) + 1;
      }

      if (currentAttempts >= 5) {
        await setDoc(attemptRef, {
          failedAttempts: currentAttempts,
          lockedUntil: new Date(Date.now() + 15 * 60000) // Lock for 15 mins
        }, { merge: true });
        setOtpError("Too many failed attempts. Account locked for 15 minutes.");
        setTimeout(() => setShowOtpModal(false), 2000);
      } else {
        await setDoc(attemptRef, { failedAttempts: currentAttempts }, { merge: true });
        if (err.code === 'auth/invalid-credential') setOtpError("Firebase Error: Incorrect email or password.");
        else if (err.code === 'auth/email-already-in-use') setOtpError("Firebase Error: Account already exists.");
        else setOtpError(err.message);
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    setIsResetting(true);
    setResetMessage("");
    setAuthError(""); 

    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setResetMessage("A secure reset link has been sent to your email. Check your inbox.");
      setTimeout(() => {
        setIsForgotModalOpen(false);
        setResetMessage("");
        setResetEmail("");
      }, 6000);
    } catch (error: any) {
      console.error("Password reset error:", error);
      if (error.code === 'auth/user-not-found') {
          setResetMessage("Error: No account found with this email.");
      } else if (error.code === 'auth/invalid-email') {
          setResetMessage("Error: Please enter a valid email address.");
      } else {
          setResetMessage("Error: Could not send reset email. Try again later.");
      }
    } finally {
      setIsResetting(false);
    }
  };

  const generateInviteCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !startDate || !endDate || !user) return;
    setIsSubmitting(true);

    const userName = user.displayName?.split(" ")[0] || "Traveler";

    let fetchedImageUrl = "";
    try {
      const unsplashRes = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(title)}&orientation=landscape&client_id=S3o5ZZwBMWNSOTH5s-hc8BiYzYmitblOVgZvYJ28Syc&per_page=1`);
      const unsplashData = await unsplashRes.json();

      if (unsplashData.results && unsplashData.results.length > 0) {
        fetchedImageUrl = unsplashData.results[0].urls.regular;
      }
    } catch (err) {
      console.error("Failed to fetch image from Unsplash", err);
    }

    try {
      await addDoc(collection(db, "trips"), {
        title,
        startDate,
        endDate,
        inviteCode: generateInviteCode(),
        members: [user.uid],
        adminId: user.uid,
        memberNames: { [user.uid]: userName },
        imageUrl: fetchedImageUrl, 
        status: "active",
        createdAt: new Date(),
      });
      setTitle(""); setStartDate(""); setEndDate(""); setIsModalOpen(false);
    } catch (error) { console.error("Error adding trip: ", error); }
    finally { setIsSubmitting(false); }
  };

  const handleJoinTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode || !user) return;
    setIsSubmitting(true);

    try {
      const q = query(collection(db, "trips"), where("inviteCode", "==", joinCode.toUpperCase()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        showDialog("Invalid Code", "Invalid invite code! Please check and try again.", "warning");
      } else {
        const tripDoc = querySnapshot.docs[0];
        await updateDoc(doc(db, "trips", tripDoc.id), {
          members: arrayUnion(user.uid)
        });
        setIsJoinModalOpen(false);
        setJoinCode("");
        showDialog("Success", "Successfully joined the trip!", "info");
      }
    } catch (error) {
      console.error("Error joining trip:", error);
      showDialog("Error", "Failed to join trip.", "danger");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleArchiveTrip = async (e: React.MouseEvent, tripId: string, tripTitle: string) => {
    e.stopPropagation();

    showDialog(
      "Archive Trip?",
      `Are you sure you want to archive "${tripTitle}"? It will be moved to your History.`,
      "warning",
      async () => {
        closeDialog();
        try {
          await updateDoc(doc(db, "trips", tripId), {
            status: "archived"
          });
        } catch (error) {
          console.error("Error archiving trip:", error);
          showDialog("Error", "Failed to archive trip.", "danger");
        }
      },
      "Archive",
      "Cancel"
    );
  };

  const handleExtendTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTripToExtend || !newEndDate) return;
    setIsExtending(true);
    try {
      await updateDoc(doc(db, "trips", selectedTripToExtend.id), {
        endDate: newEndDate
      });
      setIsExtendModalOpen(false);
      setSelectedTripToExtend(null);
      setNewEndDate("");
      showDialog("Success", "Trip extended successfully!", "info");
    } catch (error) {
      console.error("Error extending trip:", error);
      showDialog("Error", "Failed to extend trip.", "danger");
    } finally {
      setIsExtending(false);
    }
  };

  if (isAuthLoading) return <div className="h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950"><div className="animate-spin h-10 w-10 border-4 border-emerald-600 border-t-transparent rounded-full"></div></div>;

  // ==========================================
  // UN-AUTHENTICATED FLOW (LANDING PAGE OR LOGIN)
  // ==========================================
  if (!user) {

    // 1. SHOW UNIFIED LANDING PAGE
    if (showLanding) {
      return (
        <LandingPage
          onLogin={(mode = "login") => {
            setIsLoginMode(mode !== "signup");
            setShowLanding(false);
          }}
        />
      );
    }

    // 2. SPLIT-SCREEN EDITORIAL LOGIN FORM
    return (
      <div className="flex min-h-screen bg-zinc-950 font-sans selection:bg-emerald-500/30">
        
        {/* Left Side: Cinematic Image (Hidden on mobile) */}
        <div className="hidden lg:flex lg:w-1/2 relative bg-zinc-900 items-center justify-center overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img 
            src="https://images.unsplash.com/photo-1506012787146-f92b2d7d6d96?w=1200&q=80" 
            alt="Travel Landscape" 
            className="absolute inset-0 w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/20 to-zinc-950"></div>
          
          <div className="relative z-10 p-16 max-w-xl text-left mr-auto">
            <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl inline-block mb-8 border border-white/10">
              <PlaneTakeoff className="h-8 w-8 text-white" />
            </div>
            <h2 className="text-5xl font-black text-white tracking-tighter leading-tight mb-6">
              The world is waiting. <br/><span className="text-emerald-400">Plan it right.</span>
            </h2>
            <p className="text-zinc-300 text-lg font-medium leading-relaxed">
              Join thousands of modern explorers who have upgraded their travel workflow with AERO.
            </p>
          </div>
        </div>

        {/* Right Side: Clean Form */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-6 md:p-12 relative bg-zinc-950">
          
          <button onClick={() => setShowLanding(true)} className="absolute top-8 right-8 text-zinc-500 hover:text-white font-medium flex items-center px-4 py-2 rounded-full hover:bg-zinc-900 transition-all text-sm border border-transparent hover:border-zinc-800">
            <X className="h-4 w-4 mr-2" /> Cancel
          </button>

          <div className="w-full max-w-md">
            <h2 className="text-3xl font-black text-white mb-2 tracking-tight">
              {isLoginMode ? "Welcome back." : "Create account."}
            </h2>
            <p className="text-zinc-400 font-medium mb-10 text-sm">
              {isLoginMode ? "Enter your details to sign in to your workspace." : "Start organizing your next adventure today."}
            </p>

            {authError && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-medium rounded-xl flex items-center">
                <AlertCircle className="h-5 w-5 mr-3 shrink-0" /> {authError}
              </div>
            )}

            <form onSubmit={handleEmailAuth} className="space-y-5">
              {!isLoginMode && (
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Full Name</label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    required={!isLoginMode}
                    placeholder="Jane Doe"
                    className="w-full px-4 py-3.5 bg-zinc-900 text-white border border-zinc-800 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-medium transition-all placeholder-zinc-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Email Address</label>
                <input
                  type="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  required
                  placeholder="name@example.com"
                  className="w-full px-4 py-3.5 bg-zinc-900 text-white border border-zinc-800 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-medium transition-all placeholder-zinc-600"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Password</label>
                  {isLoginMode && (
                    <button type="button" onClick={() => setIsForgotModalOpen(true)} className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors">Forgot password?</button>
                  )}
                </div>
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 bg-zinc-900 text-white border border-zinc-800 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-medium transition-all placeholder-zinc-600"
                />
              </div>

              <button type="submit" disabled={authLoading} className="w-full bg-emerald-500 text-zinc-950 font-bold py-4 rounded-xl hover:bg-emerald-400 transition-all disabled:opacity-50 mt-6 active:scale-[0.98]">
                {authLoading ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : (isLoginMode ? "Sign In Securely" : "Create Secure Account")}
              </button>
            </form>

            <div className="flex items-center my-8">
              <hr className="flex-1 border-zinc-800" />
              <span className="px-4 text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Or</span>
              <hr className="flex-1 border-zinc-800" />
            </div>

            <button onClick={handleGoogleSignIn} disabled={authLoading} type="button" className="w-full flex items-center justify-center bg-transparent border border-zinc-800 text-white font-medium py-4 rounded-xl hover:bg-zinc-900 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed">
              {authLoading ? (
                <Loader2 className="h-5 w-5 animate-spin mx-auto" />
              ) : (
                <>
                  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                  Continue with Google
                </>
              )}
            </button>

            <p className="mt-8 text-sm font-medium text-zinc-500 text-center">
              {isLoginMode ? "Don't have an account? " : "Already have an account? "}
              <button onClick={() => { setIsLoginMode(!isLoginMode); setAuthError(""); }} className="text-white font-bold hover:underline">
                {isLoginMode ? "Sign up" : "Log in"}
              </button>
            </p>
          </div>
        </div>

        {/* FORGOT PASSWORD MODAL */}
        {isForgotModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[100] animate-in fade-in duration-200">
            <div className="bg-zinc-950 rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-zinc-800 relative animate-in zoom-in-95 duration-200">
              <button onClick={() => { setIsForgotModalOpen(false); setResetMessage(""); }} className="absolute top-6 right-6 text-zinc-500 hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
              
              <div className="h-14 w-14 bg-zinc-900 rounded-full flex items-center justify-center text-zinc-300 mb-6 border border-zinc-800 mx-auto">
                <Lock className="h-6 w-6" />
              </div>
              
              <h3 className="text-xl font-bold text-white text-center tracking-tight mb-2">Reset Password</h3>
              <p className="text-sm font-medium text-zinc-400 text-center mb-8">
                Enter your email address and we'll send you a link to reset your password.
              </p>

              {resetMessage && (
                <div className={`mb-6 p-4 text-sm font-medium rounded-xl flex items-start text-left border ${resetMessage.startsWith("Error:") ? "bg-red-500/10 text-red-400 border-red-500/30" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"}`}>
                  {resetMessage.startsWith("Error:") ? <AlertCircle className="h-5 w-5 mr-2 shrink-0 mt-0.5" /> : <CheckCircle2 className="h-5 w-5 mr-2 shrink-0 mt-0.5" />}
                  {resetMessage.replace("Error: ", "")}
                </div>
              )}

              <form onSubmit={handlePasswordReset}>
                <div className="relative mb-6">
                  <input 
                    type="email" 
                    value={resetEmail} 
                    onChange={(e) => setResetEmail(e.target.value)} 
                    placeholder="name@example.com" 
                    required
                    className="w-full px-4 py-3.5 bg-zinc-900 text-white border border-zinc-800 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-medium transition-all placeholder-zinc-600"
                  />
                </div>
                <button type="submit" disabled={isResetting || !resetEmail} className="w-full bg-white text-zinc-950 font-bold py-3.5 rounded-xl hover:bg-zinc-200 transition-all disabled:opacity-50 flex justify-center items-center active:scale-[0.98]">
                  {isResetting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Send Reset Link"}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ✨ THE NEW OTP VERIFICATION MODAL */}
        {showOtpModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[100] animate-in fade-in duration-200">
            <div className="bg-zinc-950 rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-zinc-800 relative animate-in zoom-in-95 duration-200">
              <button onClick={() => { setShowOtpModal(false); setOtpInput(""); }} className="absolute top-6 right-6 text-zinc-500 hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
              
              <div className="h-14 w-14 bg-emerald-500/10 rounded-full flex items-center justify-center text-emerald-500 mb-6 border border-emerald-500/20 mx-auto shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              
              <h3 className="text-xl font-bold text-white text-center tracking-tight mb-2">Verify Identity</h3>
              <p className="text-sm font-medium text-zinc-400 text-center mb-6">
                We sent a 6-digit code to <br/><span className="text-white font-bold">{authEmail}</span>.
              </p>

              {otpError && (
                <div className="mb-6 p-4 text-xs font-bold uppercase tracking-widest text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start text-left">
                  <AlertCircle className="h-4 w-4 mr-2 shrink-0" /> {otpError}
                </div>
              )}

              <form onSubmit={handleVerifyOtp}>
                <div className="relative mb-6">
                  <input 
                    type="text" 
                    maxLength={6}
                    value={otpInput} 
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))} 
                    placeholder="Enter 6-digit code" 
                    required
                    className="w-full px-4 py-4 bg-zinc-900 text-white border border-zinc-800 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-black tracking-[0.3em] text-center text-xl transition-all placeholder-zinc-700"
                  />
                </div>
                <button type="submit" disabled={otpLoading || otpInput.length !== 6} className="w-full bg-emerald-500 text-zinc-950 font-bold py-4 rounded-xl hover:bg-emerald-400 transition-all disabled:opacity-50 flex justify-center items-center active:scale-[0.98] uppercase tracking-widest text-[10px]">
                  {otpLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Verify & Continue"}
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    );
  }

  // ✨ DYNAMIC AVATAR GENERATION
  let rawName = user.displayName || "";
  let avatarName = (rawName.trim() === "" || rawName.trim().toLowerCase() === "traveler") 
    ? (user.email?.charAt(0).toUpperCase() || "U") 
    : rawName;
  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(avatarName)}&background=10b981&color=fff&length=1`;

  // ==========================================
  // AUTHENTICATED FLOW (DASHBOARD)
  // ==========================================
  return (
    <div className="flex h-screen bg-zinc-950 font-sans text-white overflow-hidden selection:bg-emerald-500/30 selection:text-emerald-200">

      {/* MOBILE MENU BLUR */}
      <Sidebar isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <div className="absolute top-0 left-1/4 w-[800px] h-[300px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none z-0"></div>

        {/* MOBILE TOP BAR */}
        <div className="md:hidden h-20 bg-zinc-950/80 backdrop-blur-2xl border-b border-white/5 flex items-center justify-between px-6 shrink-0 z-30 sticky top-0">
          <div className="flex items-center">
            <div className="h-8 w-8 bg-emerald-500/10 rounded-full flex items-center justify-center mr-2 border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
              <PlaneTakeoff className="h-4 w-4 text-emerald-400" />
            </div>
            <span className="text-xl font-black tracking-widest uppercase text-white">AERO</span>
          </div>
          <div className="flex items-center gap-3">
            {/* ✨ TRIP WRAPPED BUTTON */}
            {completedWrapTrip && (
              <button 
                onClick={() => setIsWrapOpen(true)}
                className="flex items-center justify-center bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 p-2 rounded-full transition-all animate-pulse shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:scale-105"
              >
                <Zap className="h-4 w-4" />
              </button>
            )}
            <img 
              src={user.photoURL || fallbackAvatar} 
              alt="Profile" 
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.onerror = null; 
                e.currentTarget.src = fallbackAvatar;
              }}
              className="h-8 w-8 rounded-full border border-zinc-800 object-cover shadow-sm" 
            />
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 text-zinc-400 hover:text-white transition-colors"><Menu className="h-6 w-6" /></button>
          </div>
        </div>

        {/* DESKTOP HEADER (PRO GLASS) */}
        <header className="hidden md:flex h-24 items-center justify-end px-12 z-20 shrink-0 sticky top-0 transition-all">
          <div className="flex items-center gap-4 bg-zinc-900/50 backdrop-blur-3xl border border-white/5 px-2.5 py-2.5 rounded-[2rem] shadow-2xl">
            {completedWrapTrip && (
              <button 
                onClick={() => setIsWrapOpen(true)}
                className="flex items-center justify-center bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 p-2.5 rounded-full transition-all animate-pulse shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:scale-105 hover:bg-emerald-500/30 ml-2"
                title="View Trip Wrapped"
              >
                <Zap className="h-4 w-4" />
              </button>
            )}
            <button onClick={() => setIsJoinModalOpen(true)} className="flex items-center text-zinc-400 px-5 py-2 rounded-full font-bold hover:text-white hover:bg-white/5 transition-all text-sm tracking-wide">
              <Users className="h-4 w-4 mr-2" /> Join
            </button>
            <button onClick={() => setIsModalOpen(true)} className="flex items-center bg-white text-zinc-950 px-6 py-2 rounded-full font-black hover:bg-zinc-200 transition-all shadow-[0_0_20px_rgba(255,255,255,0.15)] text-sm tracking-wide active:scale-95">
              <Plus className="h-4 w-4 mr-2" /> Plan Route
            </button>
            <div className="h-6 w-px bg-white/10 mx-2"></div>
            <img 
              src={user.photoURL || fallbackAvatar} 
              alt="Profile" 
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.onerror = null; 
                e.currentTarget.src = fallbackAvatar;
              }}
              className="h-9 w-9 rounded-full border border-white/10 object-cover shadow-inner ml-1" 
            />
            <button onClick={() => signOut(auth)} className="text-zinc-500 hover:text-rose-400 transition-colors p-2 rounded-full hover:bg-rose-500/10 mr-1" title="Disconnect">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6 md:p-12 custom-scrollbar relative z-10">
          <div className="max-w-[1200px] mx-auto pb-24">

            {/* EDITORIAL WELCOME AREA */}
            <div className="mb-14 mt-4 md:mt-0 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900 border border-white/5 text-zinc-400 text-[10px] font-bold mb-6 uppercase tracking-widest shadow-lg">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></div> Secure Workspace connected
              </div>
              <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter leading-[1.05]">
                Welcome back,<br/><span className="text-zinc-500">{user.displayName?.split(" ")[0] || "Traveler"}.</span>
              </h1>
            </div>

            {/* ASYMMETRIC BENTO GRID STATS */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-6 mb-16 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100 relative z-20">
              
              {/* Box 1: Large Counter */}
              <div className="md:col-span-2 bg-gradient-to-br from-zinc-900 to-zinc-950 p-8 rounded-[2rem] border border-white/5 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-[80px] group-hover:bg-emerald-500/15 transition-all duration-700"></div>
                <div className="relative z-10 flex flex-col justify-between h-full min-h-[160px]">
                  <div className="flex justify-between items-start">
                    <div className="h-12 w-12 bg-white/5 backdrop-blur-md rounded-2xl flex items-center justify-center text-emerald-400 border border-white/10 shadow-lg group-hover:scale-110 transition-transform duration-500"><Globe className="h-6 w-6" /></div>
                  </div>
                  <div className="mt-8">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1 drop-shadow-md">Active Excursions</p>
                    <p className="text-6xl font-black text-white tracking-tighter drop-shadow-lg">{trips.length}</p>
                  </div>
                </div>
              </div>

              {/* Box 2: Join Trip Action */}
              <div className="bg-zinc-900/40 backdrop-blur-sm p-8 rounded-[2rem] border border-white/5 relative overflow-hidden group cursor-pointer hover:border-sky-500/30 hover:bg-zinc-900/80 transition-all duration-500 shadow-xl" onClick={() => setIsJoinModalOpen(true)}>
                <div className="absolute bottom-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-[60px] group-hover:bg-sky-500/20 transition-all duration-700"></div>
                <div className="relative z-10 flex flex-col justify-between h-full min-h-[160px]">
                  <div className="h-12 w-12 bg-white/5 rounded-2xl flex items-center justify-center text-sky-400 border border-white/10 group-hover:scale-110 transition-transform duration-500"><Users className="h-6 w-6" /></div>
                  <div className="mt-8">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Invite Code</p>
                    <p className="text-xl font-bold text-white tracking-tight">Join existing</p>
                  </div>
                </div>
              </div>

              {/* Box 3: Plan New Action */}
              <div className="bg-white p-8 rounded-[2rem] relative overflow-hidden group cursor-pointer hover:scale-[1.02] transition-transform duration-500 shadow-[0_0_40px_rgba(255,255,255,0.05)] hover:shadow-[0_0_40px_rgba(16,185,129,0.2)]" onClick={() => setIsModalOpen(true)}>
                <div className="relative z-10 flex flex-col justify-between h-full min-h-[160px]">
                  <div className="h-12 w-12 bg-zinc-100 rounded-2xl flex items-center justify-center text-zinc-900 shadow-sm border border-zinc-200 group-hover:bg-emerald-500 group-hover:text-white group-hover:border-emerald-400 transition-all duration-500"><Plus className="h-6 w-6" /></div>
                  <div className="mt-8">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1">Draft Itinerary</p>
                    <p className="text-xl font-black text-zinc-950 tracking-tight">Plan new route</p>
                  </div>
                </div>
              </div>
            </div>

            {/* TRIPS SECTION HEADER */}
            <div className="flex justify-between items-end mb-8 border-b border-white/5 pb-4">
              <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">Your Destinations</h2>
            </div>

            {/* TRIPS GRID (PRO GLASSMORPHISM DESIGN) */}
            {isLoading ? (
              <div className="flex justify-center py-32"><div className="animate-spin h-10 w-10 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full"></div></div>
            ) : trips.length === 0 ? (
              <div className="text-center py-32 bg-zinc-900/20 backdrop-blur-sm rounded-[2rem] border border-dashed border-white/10 animate-in zoom-in-95 duration-500">
                <div className="h-20 w-20 bg-zinc-900/80 border border-white/5 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl">
                  <Map className="h-8 w-8 text-zinc-500" />
                </div>
                <h3 className="text-2xl font-black text-white tracking-tight">No excursions found</h3>
                <p className="text-zinc-400 font-medium mt-2 mb-8 max-w-sm mx-auto">Your workspace is empty. Create a new trip or enter a friend's invite code to begin.</p>
                <button onClick={() => setIsModalOpen(true)} className="bg-white text-zinc-950 px-10 py-4 rounded-full font-black shadow-[0_0_30px_rgba(255,255,255,0.1)] hover:bg-zinc-200 hover:scale-105 transition-all active:scale-95 text-sm uppercase tracking-widest">Deploy Trip</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
                {trips.map((trip) => (
                  <div key={trip.id} onClick={() => router.push(`/trips/${trip.id}`)} className="group relative h-[400px] rounded-[2rem] overflow-hidden shadow-2xl hover:shadow-[0_0_40px_rgba(16,185,129,0.15)] hover:-translate-y-2 transition-all duration-500 cursor-pointer bg-zinc-900 border border-white/5 hover:border-emerald-500/30">
                    
                    {/* Full Cover Image */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={trip.imageUrl || getTripImage(trip.id)} alt={trip.title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 group-hover:rotate-1 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] saturate-[0.8] group-hover:saturate-100" />
                    
                    {/* Dark Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/90 opacity-90 group-hover:opacity-100 transition-opacity duration-500 z-10"></div>

                    {/* ✨ ADMIN BAR (Top Right) */}
                    {trip.adminId === user.uid && (
                      <div className="absolute top-4 right-4 z-20 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTripToExtend(trip);
                            setNewEndDate(trip.endDate);
                            setIsExtendModalOpen(true);
                          }}
                          className="h-10 w-10 bg-black/40 hover:bg-sky-500 backdrop-blur-xl border border-white/10 text-zinc-300 hover:text-white rounded-full flex items-center justify-center transition-all shadow-xl hover:shadow-[0_0_20px_rgba(14,165,233,0.4)] hover:border-sky-400"
                          title="Extend Duration"
                        >
                          <Calendar className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => handleArchiveTrip(e, trip.id, trip.title)}
                          className="h-10 w-10 bg-black/40 hover:bg-rose-500 backdrop-blur-xl border border-white/10 text-zinc-300 hover:text-white rounded-full flex items-center justify-center transition-all shadow-xl hover:shadow-[0_0_20px_rgba(244,63,94,0.4)] hover:border-rose-400"
                          title="Archive"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {/* ✨ PRO GLASS BOTTOM BAR */}
                    <div className="absolute bottom-0 left-0 right-0 bg-black/40 backdrop-blur-2xl border-t border-white/10 p-6 flex justify-between items-center z-20 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                      <div className="min-w-0 pr-4">
                        <h3 className="text-2xl font-black text-white truncate drop-shadow-lg mb-2">{trip.title}</h3>
                        <div className="flex items-center gap-4">
                          <span className="flex items-center text-emerald-400 text-xs font-bold tracking-widest uppercase">
                            <Clock className="h-3.5 w-3.5 mr-1.5" /> {new Date(trip.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                          <span className="h-1 w-1 bg-white/20 rounded-full"></span>
                          <div className="flex items-center">
                            <div className="flex -space-x-2">
                              {trip.members?.slice(0, 3).map((_, i) => (
                                <div key={i} className="h-6 w-6 rounded-full bg-zinc-800 border border-black flex items-center justify-center text-[10px] font-bold text-white shadow-sm">
                                  <UserIcon className="h-3 w-3 text-zinc-400" />
                                </div>
                              ))}
                            </div>
                            {(trip.members?.length || 1) > 3 && (
                              <span className="ml-2 text-[10px] font-bold text-zinc-400">+{trip.members!.length - 3}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      {/* Enter Button (Floating Arrow) */}
                      <div className="h-12 w-12 shrink-0 bg-white/10 border border-white/20 text-white rounded-full flex items-center justify-center group-hover:bg-emerald-500 group-hover:border-emerald-400 group-hover:text-zinc-950 transition-all duration-300 shadow-xl group-hover:shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                        <ArrowRight className="h-5 w-5 -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* CREATE TRIP MODAL (MINIMAL) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
          <div className="bg-zinc-950/90 backdrop-blur-2xl rounded-[2rem] p-8 md:p-10 w-full max-w-lg shadow-2xl relative animate-in zoom-in-95 duration-200 border border-white/10">
            <button onClick={() => !isSubmitting && setIsModalOpen(false)} className="absolute top-6 right-6 text-zinc-500 hover:text-white bg-zinc-900 p-2 rounded-full transition-colors"><X className="h-5 w-5" /></button>

            <div className="mb-8">
              <h2 className="text-3xl font-black text-white tracking-tight">Deploy Route</h2>
              <p className="text-sm font-medium text-zinc-400 mt-2">Initialize your next dynamic excursion.</p>
            </div>

            <form onSubmit={handleCreateTrip} className="flex flex-col gap-6">
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Destination / Designation</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Summer in Tokyo" className="w-full bg-zinc-900 border border-white/5 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl p-4 outline-none font-bold text-white transition-all placeholder-zinc-600 text-lg shadow-inner" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Launch Date</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full bg-zinc-900 border border-white/5 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl p-4 outline-none font-bold text-white transition-all cursor-pointer [color-scheme:dark] shadow-inner" required />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Return Date</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full bg-zinc-900 border border-white/5 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl p-4 outline-none font-bold text-white transition-all cursor-pointer [color-scheme:dark] shadow-inner" required />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-4 pt-6">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl font-bold transition-colors w-full sm:w-auto text-sm uppercase tracking-widest">Abort</button>
                <button type="submit" disabled={isSubmitting} className="px-8 py-3.5 text-zinc-950 bg-white hover:bg-emerald-400 rounded-xl font-bold shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(16,185,129,0.3)] transition-all w-full sm:w-auto disabled:opacity-50 flex justify-center items-center active:scale-95 text-sm uppercase tracking-widest">
                  {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Deploy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXTEND TRIP MODAL */}
      {isExtendModalOpen && selectedTripToExtend && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
          <div className="bg-zinc-950/90 backdrop-blur-2xl rounded-[2rem] p-8 md:p-10 w-full max-w-sm shadow-2xl relative animate-in zoom-in-95 duration-200 border border-white/10">
            <button onClick={() => !isExtending && setIsExtendModalOpen(false)} className="absolute top-6 right-6 text-zinc-500 hover:text-white bg-zinc-900 p-2 rounded-full transition-colors"><X className="h-5 w-5" /></button>

            <div className="mb-6">
              <div className="h-12 w-12 bg-sky-500/10 text-sky-400 rounded-full flex items-center justify-center mb-4 border border-sky-500/20 shadow-[0_0_15px_rgba(14,165,233,0.2)]">
                <Calendar className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight">Extend Trip</h2>
              <p className="text-sm font-medium text-zinc-400 mt-1">Select a new return date for <span className="font-bold text-sky-400">{selectedTripToExtend.title}</span>.</p>
            </div>

            <form onSubmit={handleExtendTripSubmit} className="flex flex-col gap-6">
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">New Return Date</label>
                <input 
                  type="date" 
                  value={newEndDate} 
                  min={selectedTripToExtend.endDate} 
                  onChange={(e) => setNewEndDate(e.target.value)} 
                  className="w-full bg-zinc-900 border border-white/5 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 rounded-xl p-4 outline-none font-bold text-white transition-all cursor-pointer [color-scheme:dark] shadow-inner" 
                  required 
                />
              </div>
              <button type="submit" disabled={isExtending} className="w-full bg-sky-500 text-zinc-950 py-4 rounded-xl font-bold transition-all text-sm uppercase tracking-widest disabled:opacity-50 flex justify-center items-center active:scale-95 hover:bg-sky-400 shadow-[0_0_15px_rgba(14,165,233,0.3)] border border-sky-400/50">
                {isExtending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Confirm Update"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* JOIN TRIP MODAL (MINIMAL) */}
      {isJoinModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
          <div className="bg-zinc-950/90 backdrop-blur-2xl rounded-[2rem] p-8 md:p-12 w-full max-w-sm shadow-2xl relative text-center animate-in zoom-in-95 duration-200 border border-white/10">
            <button onClick={() => !isSubmitting && setIsJoinModalOpen(false)} className="absolute top-6 right-6 text-zinc-500 hover:text-white bg-zinc-900 p-2 rounded-full transition-colors"><X className="h-5 w-5" /></button>
            
            <div className="h-16 w-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-sky-400 mx-auto mb-6 shadow-lg shadow-sky-500/10"><Users className="h-6 w-6" /></div>
            
            <h2 className="text-2xl font-black text-white mb-2 tracking-tight">Sync Workspace</h2>
            <p className="text-zinc-400 font-medium mb-8 text-sm">Enter the access code to join.</p>
            
            <form onSubmit={handleJoinTrip} className="flex flex-col gap-6">
              <div>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="X7B9K2"
                  maxLength={6}
                  className="w-full bg-zinc-900 border border-white/5 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 rounded-xl p-5 text-center text-3xl font-black tracking-[0.4em] uppercase outline-none transition-all placeholder-zinc-700 text-white shadow-inner"
                  required
                />
              </div>
              <button type="submit" disabled={isSubmitting} className="w-full bg-sky-500 text-zinc-950 py-4 rounded-xl font-bold transition-all text-sm uppercase tracking-widest disabled:opacity-50 flex justify-center items-center active:scale-95 hover:bg-sky-400 shadow-[0_0_20px_rgba(14,165,233,0.3)] border border-sky-400/50">
                {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Authenticate"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ✨ CUSTOM ALERT DIALOG MODAL */}
      {dialog.isOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-zinc-950/90 backdrop-blur-2xl rounded-[2.5rem] p-8 md:p-10 max-w-md w-full shadow-2xl border border-white/10 animate-in zoom-in-95 duration-200 relative">
            <button onClick={closeDialog} className="absolute top-6 right-6 text-zinc-500 hover:text-white transition-colors active:scale-95 bg-zinc-900 p-2 rounded-full">
              <X className="h-4 w-4" />
            </button>
            
            <div className="flex items-center gap-4 mb-6">
              <div className={`h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 border shadow-lg ${
                dialog.type === 'danger' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                dialog.type === 'warning' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              }`}>
                {dialog.type === 'danger' ? <AlertTriangle className="h-6 w-6" /> : 
                 dialog.type === 'warning' ? <AlertTriangle className="h-6 w-6" /> : 
                 <Info className="h-6 w-6" />}
              </div>
              <h3 className="text-2xl font-black text-white tracking-tight">{dialog.title}</h3>
            </div>
            
            <p className="text-zinc-400 font-medium mb-10 leading-relaxed text-sm">
              {dialog.message}
            </p>
            
            <div className="flex flex-col sm:flex-row gap-3 justify-end">
              {dialog.cancelText && (
                <button onClick={closeDialog} className="px-8 py-4 rounded-full font-bold text-[10px] uppercase tracking-widest text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/5 transition-colors w-full sm:w-auto text-center active:scale-95">
                  {dialog.cancelText}
                </button>
              )}
              <button 
                onClick={dialog.onConfirm || closeDialog} 
                className={`px-8 py-4 rounded-full font-bold text-[10px] uppercase tracking-widest transition-all w-full sm:w-auto text-center active:scale-95 border ${
                  dialog.type === 'danger' ? 'bg-rose-500 hover:bg-rose-400 text-zinc-950 shadow-[0_0_15px_rgba(244,63,94,0.3)] border-rose-400/50' : 
                  'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-[0_0_15px_rgba(16,185,129,0.3)] border-emerald-400/50'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✨ TRIP WRAPPED MODAL */}
      {completedWrapTrip && (
        <TripWrappedModal
          isOpen={isWrapOpen}
          onClose={() => setIsWrapOpen(false)}
          tripData={{
            title: completedWrapTrip.title,
            memberCount: completedWrapTrip.members?.length || 1,
            distanceKm: 3420, 
            totalSpend: 42800, 
            topHotelName: "The Grand Basecamp",
            topHotelVotes: 4,
            activitiesCount: 12
          }}
        />
      )}

    </div>
  );
}