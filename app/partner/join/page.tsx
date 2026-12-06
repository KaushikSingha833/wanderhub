"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "firebase/auth";
import { doc, setDoc, getDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase"; 
import { Building2, Mail, Lock, AlertCircle, CheckCircle2, User as UserIcon, FileText, Hash, MapPin, PlaneTakeoff, ShieldCheck, ArrowRight, ArrowLeft, Eye, EyeOff, Loader2, LocateFixed, Sparkles, TrendingUp, CreditCard, X, Search } from "lucide-react";

interface PlaceSuggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    state?: string;
  };
}

import dynamic from 'next/dynamic'; 

// Dynamically import the map component with SSR disabled
const PartnerMap = dynamic(() => import('../../components/PartnerMap'), { 
  ssr: false, 
  loading: () => <div className="h-full w-full bg-zinc-900/50 animate-pulse flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest text-[10px]">Loading Satellite Map...</div> 
});

export default function PartnerJoinPage() {
  const router = useRouter();

  // Toggle State
  const [isLoginMode, setIsLoginMode] = useState(false);

  // Form States
  const [hotelName, setHotelName] = useState("");
  const [city, setCity] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  
  // Verification Fields
  const [licenseNumber, setLicenseNumber] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  
  // GEOLOCATION STATES
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showPlaceDropdown, setShowPlaceDropdown] = useState(false);
  const [isSearchingPlace, setIsSearchingPlace] = useState(false);
  const [placeSearchNote, setPlaceSearchNote] = useState("");
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // UI States
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // ✨ PHASE 1: OTP STATES
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");

  // 🛡️ FORGOT PASSWORD STATES
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [resetFeedback, setResetFeedback] = useState({ type: "", message: "" });

  // Fix hydration issues & honor optional ?mode=login query
  useEffect(() => {
    setIsMounted(true);
    const modeParam = new URLSearchParams(window.location.search).get("mode");
    if (modeParam === "login") setIsLoginMode(true);
    else if (modeParam === "register") setIsLoginMode(false);
  }, []);

  // Close map place dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setShowPlaceDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Live debounced suggestions as the owner types a location
  useEffect(() => {
    if (!showPlaceDropdown || placeQuery.trim().length < 3) {
      if (placeQuery.trim().length < 3) setPlaceSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingPlace(true);
      setPlaceSearchNote("");
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(placeQuery.trim())}&limit=5`,
          { signal: controller.signal }
        );
        const data: PlaceSuggestion[] = await res.json();
        setPlaceSuggestions(Array.isArray(data) ? data : []);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          console.error("Map suggestion error:", err);
        }
      } finally {
        setIsSearchingPlace(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [placeQuery, showPlaceDropdown]);

  const applySearchedPlace = (place: PlaceSuggestion) => {
    setLatitude(Number(place.lat).toFixed(6));
    setLongitude(Number(place.lon).toFixed(6));
    setPlaceQuery(place.display_name);
    setShowPlaceDropdown(false);
    setPlaceSearchNote("");

    if (!city.trim()) {
      const detectedCity =
        place.address?.city ||
        place.address?.town ||
        place.address?.village ||
        place.address?.state_district ||
        place.display_name.split(",")[0]?.trim() ||
        "";
      if (detectedCity) setCity(detectedCity);
    }
  };

  const handlePlaceSearch = async () => {
    const q = placeQuery.trim();
    if (!q) return;
    setIsSearchingPlace(true);
    setPlaceSearchNote("");
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(q)}&limit=5`
      );
      const data: PlaceSuggestion[] = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        applySearchedPlace(data[0]);
      } else {
        setPlaceSuggestions([]);
        setPlaceSearchNote("No matching place found. Try a nearby landmark or click the map directly.");
      }
    } catch (err) {
      console.error("Place search error:", err);
      setPlaceSearchNote("Could not look up that place right now. Click the map to drop your pin.");
    } finally {
      setIsSearchingPlace(false);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setIsDetectingLocation(false);
      },
      (error) => {
        console.error(error);
        setError("Could not auto-detect location. Please drop the pin on the map manually.");
        setIsDetectingLocation(false);
      }
    );
  };

  // ✨ PHASE 1 & 2: SECURE OTP EMAIL SENDING WITH RATE LIMITING
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      // Input Validation
      if (!isLoginMode) {
        if (!hotelName.trim() || !city.trim() || !ownerName.trim()) throw new Error("Please fill in all profile fields.");
        if (!licenseNumber.trim() || !gstNumber.trim()) throw new Error("Please provide your business verification numbers.");
        if (!latitude || !longitude) throw new Error("Please pin your exact property location on the map.");
      }
      if (password.length < 6) throw new Error("Password must be at least 6 characters.");

      const cleanEmail = email.toLowerCase().trim();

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

      // 1. Generate 6-digit OTP
      const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
      
      // 2. Save temporarily (10 min expiry)
      await setDoc(doc(db, "temp_otps", cleanEmail), {
        code: generatedOtp,
        expiresAt: new Date(Date.now() + 10 * 60000),
        type: isLoginMode ? "login" : "register_partner"
      });

      // 3. Trigger Email API
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: generatedOtp })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to send verification email. Please check configuration.");
      }

      setShowOtpModal(true);

    } catch (err: any) {
      setError(err.message || "An error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  // ✨ VERIFY OTP & FINALIZE PARTNER LOGIN/REGISTRATION
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    const cleanEmail = email.toLowerCase().trim();

    try {
      const otpDocRef = doc(db, "temp_otps", cleanEmail);
      const otpDoc = await getDoc(otpDocRef);

      if (!otpDoc.exists()) throw new Error("Verification code expired or invalid.");
      
      const data = otpDoc.data();
      if (data.code !== otpInput) throw new Error("Incorrect verification code.");
      if (data.expiresAt.toDate() < new Date()) throw new Error("Code has expired. Please request a new one.");

      // Success! Delete OTP doc
      await deleteDoc(otpDocRef);

      if (isLoginMode) {
        // --- LOGIN FLOW ---
        const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const user = userCredential.user;

        // Security Check: Ensure they are a Hotel Partner
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists() && userDoc.data().role === "hotel_partner") {
          router.push("/partner/dashboard"); 
        } else {
          await signOut(auth);
          throw new Error("Access Denied: This email is not registered as a Hotel Partner.");
        }
      } else {
        // --- REGISTRATION FLOW ---
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const user = userCredential.user;

        await setDoc(doc(db, "users", user.uid), {
          uid: user.uid,
          email: user.email,
          hotelName,
          city: city.toLowerCase().trim(),
          ownerName,
          role: "hotel_partner",
          verificationStatus: "pending", 
          licenseNumber: licenseNumber.trim(),
          gstNumber: gstNumber.trim().toUpperCase(), 
          latitude: Number(latitude), 
          longitude: Number(longitude), 
          createdAt: new Date(),
        });

        setSuccess(true);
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
          lockedUntil: new Date(Date.now() + 15 * 60000)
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

  // 🛡️ SECURE PASSWORD RESET HANDLER
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setIsResetLoading(true);
    setResetFeedback({ type: "", message: "" });
    
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      // Security measure: Don't confirm if the email exists, just say "If registered..."
      setResetFeedback({ type: "success", message: "If this email is registered, a secure reset link has been sent." });
      
      setTimeout(() => {
        setIsForgotModalOpen(false);
        setResetEmail("");
        setResetFeedback({ type: "", message: "" });
      }, 4000);
    } catch (err: any) {
      console.error("Password reset error:", err);
      // Still show generic success for security, unless it's a formatting error
      if (err.code === 'auth/invalid-email') {
        setResetFeedback({ type: "error", message: "Please enter a validly formatted email address." });
      } else {
        setResetFeedback({ type: "success", message: "If this email is registered, a secure reset link has been sent." });
      }
    } finally {
      setIsResetLoading(false);
    }
  };

  // --- SUCCESS SCREEN (CINEMATIC) ---
  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#05070A] p-4 font-sans relative overflow-hidden selection:bg-emerald-500/30">
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff14_1px,transparent_1px)] [background-size:26px_26px] opacity-35 pointer-events-none" />
        <div className="absolute top-[-20%] left-[-10%] w-[560px] h-[560px] bg-emerald-500/15 rounded-full blur-[130px] animate-pulse" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[560px] h-[560px] bg-teal-500/15 rounded-full blur-[130px] animate-pulse" style={{ animationDelay: "1s" }} />
        
        <div className="bg-[#0A0E14]/90 backdrop-blur-2xl p-9 md:p-14 rounded-[2.5rem] shadow-2xl max-w-xl w-full text-center border border-white/10 relative z-10 animate-in zoom-in-95 duration-500">
          <div className="h-24 w-24 bg-emerald-500/15 rounded-3xl flex items-center justify-center mx-auto mb-7 border border-emerald-500/30 shadow-[0_0_40px_rgba(16,185,129,0.25)]">
            <CheckCircle2 className="h-12 w-12 text-emerald-400" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400 block mb-2">
            Onboarding Submitted
          </span>
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4 tracking-tight">Application Received</h2>
          <div className="bg-[#05070A] border border-white/10 rounded-3xl p-6 md:p-7 mb-8 text-left">
            <p className="text-zinc-200 font-medium mb-4 leading-relaxed text-sm">
              Thank you for registering <strong className="text-white text-base">{hotelName}</strong> on the AERO Partner Network.
            </p>
            <p className="text-zinc-400 text-sm leading-relaxed mb-6">
              Our trust &amp; safety team is verifying your map coordinates, GSTIN (<span className="text-white font-mono tracking-wider">{gstNumber.toUpperCase()}</span>), and Business License. Approval typically completes within 1–2 business days.
            </p>
            <div className="inline-flex items-center text-[10px] font-bold text-amber-300 uppercase tracking-widest bg-amber-500/10 border border-amber-500/25 px-4 py-2 rounded-full">
              <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Verification Pending
            </div>
          </div>
          <Link href="/partner/dashboard" className="inline-flex w-full justify-center items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-[0_0_30px_rgba(16,185,129,0.25)] active:scale-95">
            Go to Partner Dashboard <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  // --- FULL-SCREEN SPLIT LAYOUT ---
  return (
    <div className="min-h-[100dvh] lg:h-screen w-full flex bg-[#05070A] font-sans text-white selection:bg-emerald-500/30 overflow-x-hidden lg:overflow-hidden">
      
      {/* LEFT SIDE: IMMERSIVE PARTNER BRAND SHOWCASE */}
      <div className="hidden lg:flex lg:w-5/12 relative flex-col justify-between p-12 xl:p-14 overflow-hidden border-r border-white/10 z-10 bg-[#05070A]">
        {/* Background Image & Scrims */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=1200"
          alt="Luxury Resort"
          className="absolute inset-0 w-full h-full object-cover opacity-40 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#05070A]/95 via-[#05070A]/75 to-emerald-950/50" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070A] via-transparent to-[#05070A]/70" />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff16_1px,transparent_1px)] [background-size:28px_28px] opacity-30 pointer-events-none" />
        <div className="absolute top-16 right-[-15%] w-[440px] h-[440px] bg-emerald-500/20 rounded-full blur-[130px] pointer-events-none" />

        {/* Top Bar */}
        <div className="relative z-20 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="h-11 w-11 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-center shadow-[0_0_24px_rgba(16,185,129,0.2)] group-hover:scale-105 transition-transform">
              <PlaneTakeoff className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <span className="text-xl font-black tracking-[0.22em] text-white uppercase block leading-none">
                AERO
              </span>
              <span className="text-[10px] font-bold tracking-[0.2em] text-emerald-400 uppercase mt-1 block">
                Partner Network
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] hover:bg-white/10 border border-white/15 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3 w-3" /> Traveler Site
          </Link>
        </div>

        {/* Hero Copy + Bento Value Cards */}
        <div className="relative z-20 my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 backdrop-blur-md border border-emerald-500/30 text-emerald-300 text-[10px] font-bold uppercase tracking-widest mb-6">
            <Sparkles className="h-3 w-3" /> 0% OTA Commission Portal
          </div>
          <h1 className="text-5xl xl:text-6xl font-black text-white tracking-tighter leading-[1.03] mb-5">
            Elevate your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400">
              property&apos;s reach.
            </span>
          </h1>
          <p className="text-zinc-300 font-medium text-base max-w-md leading-relaxed mb-9">
            Publish rooms, manage exterior galleries, sync real-time availability, and receive direct payments with zero aggregator cut.
          </p>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            <div className="bg-white/[0.05] backdrop-blur-xl p-4 rounded-2xl border border-white/10 flex items-start gap-3.5">
              <div className="h-9 w-9 bg-emerald-500/20 rounded-xl flex items-center justify-center shrink-0 border border-emerald-500/30">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <div>
                <p className="font-bold text-white text-xs tracking-tight mb-0.5">0% Commission</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">Keep 100% of every direct traveler booking.</p>
              </div>
            </div>
            <div className="bg-white/[0.05] backdrop-blur-xl p-4 rounded-2xl border border-white/10 flex items-start gap-3.5">
              <div className="h-9 w-9 bg-sky-500/20 rounded-xl flex items-center justify-center shrink-0 border border-sky-500/30">
                <CreditCard className="h-4 w-4 text-sky-400" />
              </div>
              <div>
                <p className="font-bold text-white text-xs tracking-tight mb-0.5">Instant Settlements</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">Razorpay &amp; direct UPI routed straight to you.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Compliance Footer */}
        <div className="relative z-20 flex items-center justify-between pt-6 border-t border-white/10 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" /> GSTIN &amp; License Verified Hosts
          </span>
          <span className="font-mono text-emerald-400 font-semibold">Live Concierge Chat</span>
        </div>
      </div>

      {/* RIGHT SIDE: INTERACTIVE PARTNER AUTH WORKSPACE */}
      <div className="w-full lg:w-7/12 lg:h-full overflow-x-hidden overflow-y-auto custom-scrollbar relative bg-[#05070A] z-20">
        <div className="pointer-events-none fixed lg:absolute top-[-10%] right-[-10%] w-[460px] h-[460px] bg-emerald-500/[0.07] rounded-full blur-[130px] z-0" />

        {/* Mobile Header */}
        <header className="lg:hidden w-full px-4 sm:px-5 py-3.5 sm:py-4 flex justify-between items-center border-b border-white/10 bg-[#070A0F]/90 backdrop-blur-xl sticky top-0 z-50">
          <Link href="/" className="flex items-center gap-2 text-white">
            <div className="h-8 w-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <PlaneTakeoff className="h-4 w-4 text-emerald-400" />
            </div>
            <span className="text-base sm:text-lg font-black tracking-widest uppercase">AERO</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-2.5 sm:px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest whitespace-nowrap">
              B2B Partner
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/10 px-2.5 py-1 text-[10px] font-bold text-zinc-300 hover:text-white transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-3 w-3" /> Home
            </Link>
          </div>
        </header>

        <div className="max-w-2xl mx-auto p-4 sm:p-8 lg:p-14 xl:p-16 relative z-10">
          {/* Top Bar Switcher: Switch between Partner Login / Register instantly without scrolling */}
          {!isForgotModalOpen && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
              <div className="inline-grid grid-cols-2 p-1 rounded-2xl bg-[#0A0E14] border border-white/10 w-full sm:w-auto sm:min-w-[300px]">
                <button
                  type="button"
                  onClick={() => {
                    setIsLoginMode(true);
                    setError("");
                  }}
                  className={`py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                    isLoginMode
                      ? "bg-white/10 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Partner Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoginMode(false);
                    setError("");
                  }}
                  className={`py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                    !isLoginMode
                      ? "bg-white/10 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Register Property
                </button>
              </div>

              <Link
                href="/"
                className="hidden sm:inline-flex lg:hidden items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Traveler Site
              </Link>
            </div>
          )}

          {isForgotModalOpen ? (
            /* ==========================================
               DEDICATED PARTNER PASSWORD RECOVERY VIEW
            ========================================== */
            <div className="bg-[#0A0E14] rounded-3xl sm:rounded-[2rem] border border-white/10 p-5 sm:p-10 shadow-2xl max-w-lg mx-auto my-4 sm:my-8 animate-in fade-in slide-in-from-bottom-3 duration-300">
              <button
                type="button"
                onClick={() => {
                  setIsForgotModalOpen(false);
                  setResetFeedback({ type: "", message: "" });
                  setResetEmail("");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white mb-7 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Partner Login
              </button>

              <div className="h-14 w-14 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-center mb-5 shadow-[0_0_24px_rgba(16,185,129,0.2)]">
                <Lock className="h-6 w-6 text-emerald-400" />
              </div>

              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400 block mb-1.5">
                Partner Account Recovery
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">Reset Business Password</h3>
              <p className="text-zinc-400 text-sm leading-relaxed mb-7">
                Enter your registered hotel partner email and we&apos;ll send a secure link to restore dashboard access.
              </p>

              {resetFeedback.message && (
                <div
                  className={`mb-6 p-4 text-xs sm:text-sm font-semibold rounded-2xl border flex items-start gap-2.5 ${
                    resetFeedback.type === "error"
                      ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  }`}
                >
                  {resetFeedback.type === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <span>{resetFeedback.message}</span>
                </div>
              )}

              <form onSubmit={handlePasswordReset} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">
                    Registered Business Email
                  </label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      placeholder="manager@hotel.com"
                      className="w-full pl-11 pr-4 py-4 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isResetLoading || !resetEmail.trim()}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black py-4 rounded-2xl shadow-[0_0_24px_rgba(16,185,129,0.2)] transition-all disabled:opacity-50 flex justify-center items-center gap-2 text-xs uppercase tracking-widest active:scale-[0.98] cursor-pointer"
                >
                  {isResetLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Send Reset Link <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-white/10 flex items-center gap-2 text-[11px] text-zinc-500">
                <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Only registered AERO Partner accounts can manage hotel inventory.</span>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400 block mb-2">
                  {isLoginMode ? "Host Authentication" : "Property Onboarding"}
                </span>
                <h3 className="text-2xl sm:text-3xl md:text-4xl font-black text-white mb-2 tracking-tight">
                  {isLoginMode ? "Welcome Back, Partner" : "List Your Property"}
                </h3>
                <p className="text-zinc-400 text-sm font-medium">
                  {isLoginMode
                    ? "Sign in to manage room inventory, guest requests, and exterior photos."
                    : "Complete property verification below to start receiving zero-fee direct bookings."}
                </p>
              </div>

              {error && (
                <div className="mb-8 p-4 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs sm:text-sm font-semibold rounded-2xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

          <form onSubmit={handleAuth} className="space-y-6">
            {/* STEP 1 / CREDENTIALS CARD */}
            <div className="bg-[#0A0E14] rounded-3xl sm:rounded-[2rem] p-5 sm:p-8 border border-white/10 space-y-5 shadow-xl">
              {!isLoginMode && (
                <div className="flex items-center gap-3 pb-4 border-b border-white/10">
                  <span className="h-7 w-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-black font-mono flex items-center justify-center shrink-0">
                    01
                  </span>
                  <div>
                    <h4 className="text-sm font-black text-white tracking-tight">Property &amp; Account Credentials</h4>
                    <p className="text-xs text-zinc-400">Basic property identity and manager login.</p>
                  </div>
                </div>
              )}

              {/* --- REGISTRATION ONLY FIELDS --- */}
              {!isLoginMode && (
                <div className="space-y-5 animate-in fade-in duration-500">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Hotel Name</label>
                      <div className="relative group">
                        <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                        <input type="text" value={hotelName} onChange={(e) => setHotelName(e.target.value)} required placeholder="The Grand Taj" className="w-full pl-11 pr-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">City / Location</label>
                      <div className="relative group">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                        <input type="text" value={city} onChange={(e) => setCity(e.target.value)} required placeholder="Mumbai" className="w-full pl-11 pr-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Manager / Owner Name</label>
                    <div className="relative group">
                      <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                      <input type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required placeholder="Rahul Sharma" className="w-full pl-11 pr-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm" />
                    </div>
                  </div>
                </div>
              )}

              {/* --- ALWAYS VISIBLE FIELDS (Email/Password) --- */}
              <div className="space-y-5">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Business Email</label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="manager@hotel.com" className="w-full pl-11 pr-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Password</label>
                    {isLoginMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          if (email && !resetEmail) setResetEmail(email);
                          setResetFeedback({ type: "", message: "" });
                          setIsForgotModalOpen(true);
                        }}
                        className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="w-full pl-11 pr-11 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* --- REGISTRATION MAP AND VERIFICATION FIELDS --- */}
            {!isLoginMode && (
              <>
                {/* GEOGRAPHIC LOCATION MAP (Bento Box 02) */}
                <div className="bg-[#0A0E14] rounded-3xl sm:rounded-[2rem] p-5 sm:p-8 border border-white/10 shadow-xl animate-in fade-in duration-500">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4 border-b border-white/10 pb-5">
                    <div className="flex items-center gap-3">
                      <span className="h-7 w-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-black font-mono flex items-center justify-center shrink-0">
                        02
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-white tracking-tight">Property Location &amp; Map Pin</h3>
                        <p className="text-xs text-zinc-400 mt-0.5">Search an address or drop your exact pin.</p>
                      </div>
                    </div>
                    <button 
                      type="button" 
                      onClick={handleDetectLocation}
                      className="text-[10px] font-bold uppercase tracking-widest bg-white/5 border border-white/15 text-white hover:bg-white/10 px-4 py-2.5 rounded-full transition-colors flex items-center active:scale-95 w-max cursor-pointer"
                    >
                      {isDetectingLocation ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <LocateFixed className="h-3.5 w-3.5 text-emerald-400 mr-2" />} Auto-Detect
                    </button>
                  </div>

                  {/* SEARCH PLACE TO JUMP ON MAP */}
                  <div ref={searchBoxRef} className="relative mb-5 sm:mb-6 z-20">
                    <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Search Address, Area or City on Map</label>
                    <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-2">
                      <div className="relative flex-1 group min-w-0">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                        <input
                          type="text"
                          value={placeQuery}
                          onFocus={() => setShowPlaceDropdown(true)}
                          onChange={(e) => {
                            setPlaceQuery(e.target.value);
                            setShowPlaceDropdown(true);
                            setPlaceSearchNote("");
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handlePlaceSearch();
                            }
                          }}
                          placeholder="Search landmark, area, or city..."
                          className="w-full pl-11 pr-9 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm font-semibold text-white transition-all placeholder-zinc-600"
                        />
                        {placeQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setPlaceQuery("");
                              setPlaceSuggestions([]);
                              setPlaceSearchNote("");
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white rounded-full transition-colors"
                            aria-label="Clear place search"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handlePlaceSearch}
                        disabled={isSearchingPlace || !placeQuery.trim()}
                        className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-widest transition-all disabled:opacity-40 flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-95"
                      >
                        {isSearchingPlace ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find on Map"}
                      </button>
                    </div>

                    {placeSearchNote && (
                      <p className="text-[11px] font-medium text-amber-400 mt-2 ml-1">{placeSearchNote}</p>
                    )}

                    {showPlaceDropdown && placeSuggestions.length > 0 && (
                      <div className="absolute left-0 right-0 mt-2 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto custom-scrollbar z-30">
                        {placeSuggestions.map((place) => (
                          <button
                            key={place.place_id}
                            type="button"
                            onClick={() => applySearchedPlace(place)}
                            className="w-full text-left px-4 py-3 text-xs text-zinc-200 hover:bg-zinc-900 hover:text-emerald-400 border-b border-zinc-900 last:border-b-0 flex items-start gap-3 transition-colors cursor-pointer"
                          >
                            <MapPin className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span className="leading-relaxed line-clamp-2">{place.display_name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5 mb-5 sm:mb-6">
                    <div>
                      <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Latitude</label>
                      <input type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="19.0760" required className="w-full px-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm font-semibold text-white transition-all placeholder-zinc-700" />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Longitude</label>
                      <input type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="72.8777" required className="w-full px-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm font-semibold text-white transition-all placeholder-zinc-700" />
                    </div>
                  </div>

                  {isMounted && (
                  <div className="rounded-2xl sm:rounded-[2rem] overflow-hidden border border-white/10 shadow-inner h-56 sm:h-64 relative z-0">
                    <PartnerMap 
                      latitude={latitude} 
                      longitude={longitude} 
                      setLatitude={setLatitude} 
                      setLongitude={setLongitude} 
                    />

                    {!latitude && (
                      <div className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[90%] truncate bg-zinc-900/90 backdrop-blur-md px-4 sm:px-5 py-2 rounded-full shadow-xl border border-zinc-700 z-[1000] text-[9px] font-bold uppercase tracking-widest text-emerald-400 pointer-events-none">
                        Click map to drop pin 📍
                      </div>
                    )}
                  </div>
                )}
                </div>

                {/* BUSINESS VERIFICATION (Bento Box 03) */}
                <div className="bg-[#0A0E14] rounded-3xl sm:rounded-[2rem] p-5 sm:p-8 border border-white/10 shadow-xl animate-in fade-in duration-500">
                  <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-5">
                    <span className="h-7 w-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-black font-mono flex items-center justify-center shrink-0">
                      03
                    </span>
                    <div>
                      <h3 className="text-sm font-black text-white tracking-tight">Business Compliance &amp; Verification</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">Required for verified AERO Partner badge &amp; payouts.</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">Trade License Number</label>
                      <div className="relative group">
                        <FileText className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                        <input type="text" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} required placeholder="TL-2026-8921" className="w-full pl-11 pr-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 text-sm" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 ml-1">GSTIN Number</label>
                      <div className="relative group">
                        <Hash className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-emerald-400 transition-colors" />
                        <input type="text" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} required placeholder="22AAAAA0000A1Z5" className="w-full pl-11 pr-4 py-3.5 bg-[#05070A] border border-white/10 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none font-semibold text-white transition-all placeholder-zinc-600 uppercase text-sm" />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="pt-2">
              <button type="submit" disabled={isLoading} className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black py-4.5 rounded-2xl shadow-[0_0_28px_rgba(16,185,129,0.22)] transition-all disabled:opacity-50 flex justify-center items-center text-xs uppercase tracking-widest active:scale-[0.98] group cursor-pointer">
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : (isLoginMode ? "Secure Partner Login" : "Submit for Verification")}
                {!isLoading && <ArrowRight className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform" />}
              </button>
            </div>
          </form>

          <div className="mt-8 text-center pt-6 border-t border-white/10">
            <p className="text-xs font-medium text-zinc-400">
              {isLoginMode ? "Don't have a partner account?" : "Already registered your property?"}{" "}
              <button type="button" onClick={() => { setIsLoginMode(!isLoginMode); setError(""); }} className="text-emerald-400 font-bold hover:text-emerald-300 transition-colors ml-1 cursor-pointer">
                {isLoginMode ? "Register property" : "Partner sign in"}
              </button>
            </p>
          </div>
            </>
          )}

        </div>
      </div>

      {/* ✨ OTP VERIFICATION MODAL */}
      {showOtpModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[100] animate-in fade-in duration-200">
          <div className="bg-[#0A0E14] rounded-3xl sm:rounded-[2rem] p-5 sm:p-9 max-w-sm w-full shadow-2xl border border-white/15 relative animate-in zoom-in-95 duration-200 max-h-[90dvh] overflow-y-auto">
            <button onClick={() => { setShowOtpModal(false); setOtpInput(""); }} className="absolute top-6 right-6 text-zinc-400 hover:text-white bg-white/5 p-2 rounded-full transition-colors cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            
            <div className="h-14 w-14 bg-emerald-500/15 rounded-2xl flex items-center justify-center text-emerald-400 mb-5 border border-emerald-500/30 mx-auto shadow-[0_0_24px_rgba(16,185,129,0.2)]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            
            <h3 className="text-2xl font-black text-white text-center tracking-tight mb-2">Verify Partner Identity</h3>
            <p className="text-xs sm:text-sm font-medium text-zinc-400 text-center mb-6 leading-relaxed">
              Enter the 6-digit security code sent to <br /><span className="text-white font-bold">{email}</span>
            </p>

            {otpError && (
              <div className="mb-5 p-3.5 text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-2 text-left">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{otpError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtp}>
              <div className="relative mb-6">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  aria-label="Enter 6-digit verification code"
                  required
                  className="peer absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const digit = otpInput[idx] || "";
                    const isActive = otpInput.length === idx || (otpInput.length === 6 && idx === 5);
                    return (
                      <div
                        key={idx}
                        className={`h-12 sm:h-13 rounded-xl sm:rounded-2xl border flex items-center justify-center text-lg sm:text-xl font-black font-mono transition-all ${
                          digit
                            ? "border-emerald-500/60 bg-emerald-500/10 text-white shadow-[0_0_15px_rgba(16,185,129,0.12)]"
                            : "border-white/10 bg-[#05070A] text-zinc-600"
                        } ${isActive ? "peer-focus:border-emerald-500 peer-focus:ring-2 peer-focus:ring-emerald-500/30" : ""}`}
                      >
                        {digit || "•"}
                      </div>
                    );
                  })}
                </div>
              </div>
              <button type="submit" disabled={otpLoading || otpInput.length !== 6} className="w-full bg-emerald-500 text-zinc-950 font-black py-4 rounded-2xl hover:bg-emerald-400 transition-all disabled:opacity-50 flex justify-center items-center active:scale-[0.98] uppercase tracking-widest text-xs shadow-[0_0_24px_rgba(16,185,129,0.2)] cursor-pointer">
                {otpLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Verify & Continue"}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}