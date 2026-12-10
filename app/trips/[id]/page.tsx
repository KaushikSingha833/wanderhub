"use client";
import { useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { doc, getDoc, collection, addDoc, onSnapshot, query, where, orderBy, updateDoc, arrayRemove, deleteField, deleteDoc } from "firebase/firestore"; 
import { db } from "../../lib/firebase"; 
import { sendGroupNotification } from "../../lib/notifications";
import { ArrowLeft, Calendar, Plus, Plane, Hotel, Utensils, Map as MapIcon, Crown, UserMinus, LogOut, Users, CheckSquare, Trash2, BaggageClaim, MapPin, FileText, Hash, X, Edit2, Heart, X as XIcon, Trophy, Flame, ExternalLink, Loader2, Star, FolderLock, Sparkles, Radio, ShieldCheck, AlertTriangle, MessageSquare, Wallet, Scale, GitBranch, History, Shield, LifeBuoy, CloudOff, Compass } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import TravelVault from "../../components/TravelVault";
import ConfirmDialog from "../../components/ConfirmDialog";
import TravelerBioModal, { TravelerProfile } from "../../components/TravelerBioModal";
import LoadingWidget from "../../components/LoadingWidget";
import PackingSuggestionsModal from "../../components/PackingSuggestionsModal";
import TripCrewInvitePanel from "../../components/TripCrewInvitePanel";
import AeroNowView from "../../components/AeroNowView";
import AeroRealityCheckPanel from "../../components/AeroRealityCheckPanel";
import AeroCommitPanel from "../../components/AeroCommitPanel";
import AeroFairTripPanel from "../../components/AeroFairTripPanel";
import AeroBranchPanel from "../../components/AeroBranchPanel";
import AeroRefundGuardPanel from "../../components/AeroRefundGuardPanel";
import AeroItineraryVersionsPanel from "../../components/AeroItineraryVersionsPanel";
import AeroRescuePanel from "../../components/AeroRescuePanel";
import AeroOfflineCapsulePanel from "../../components/AeroOfflineCapsulePanel";
import AeroPitstopPanel from "../../components/AeroPitstopPanel";
import AeroAccessPanel from "../../components/AeroAccessPanel";
import AeroGuardianPanel from "../../components/AeroGuardianPanel";
import { cleanupTripDocumentsOnExpiry, isTripExpired } from "../../lib/tripCleanup";
import { PendingInvite } from "../../lib/tripInvites";
import { useTravelerAuth } from "../../lib/useTravelerAuth";
import { evaluateTripReality } from "../../lib/realityCheck";
import { FeasibilityIssue, PersonalAccessibilityProfile, TravelStyleIntensity } from "../../lib/adaptiveTypes";
import { getTripLifecycleMode } from "../../lib/timezone";
import { emitAeroEvent } from "../../lib/events";
import { syncOfflineOperations } from "../../lib/offlineSync";

interface Trip {
  id: string; title: string; startDate: string; endDate: string; inviteCode?: string;
  adminId?: string; members?: string[]; memberNames?: Record<string, string>;
  imageUrl?: string; docsCleanedOnExpiry?: boolean;
  pendingInviteEmails?: string[];
  pendingInviteUids?: string[];
  pendingInvites?: Record<string, PendingInvite>;
  timeZone?: string;
  travelStyle?: TravelStyleIntensity;
  budgetCapMajor?: number | null;
}

interface Activity { 
  id: string; title: string; type: string; date: string; time: string; 
  location?: string; notes?: string; trackingNumber?: string;
  dependsOnActivityIds?: string[];
  openingTime?: string;
  closingTime?: string;
  estimatedWalkMins?: number;
  estimatedTransitMins?: number;
  requiresPermit?: boolean;
  hasPermit?: boolean;
  isOptional?: boolean;
  estimatedCostMinor?: number;
  optOutUids?: string[];
}

interface PackingItem { id: string; name: string; isChecked: boolean; }

interface HotelPoll {
  id: string;
  name: string;
  location: string;
  rating: number | string; 
  reviews: number;         
  pricePerNight: number;
  imageUrl: string;
  bookingUrl: string;
  suggestedByName: string;
  votes: Record<string, "yes" | "no" | "super">;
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

const SpotlightCard = ({ children, className = "" }: { children: React.ReactNode, className?: string }) => {
  const divRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={divRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300 z-0"
        style={{
          opacity,
          background: `radial-gradient(800px circle at ${position.x}px ${position.y}px, rgba(16,185,129,0.15), transparent 40%)`,
        }}
      />
      <div className="relative z-10 w-full h-full">
        {children}
      </div>
    </div>
  );
};

export default function TripDetails() {
  const params = useParams(); 
  const router = useRouter(); 
  const tripId = params.id as string;
  const { user, isAuthLoading } = useTravelerAuth();
  
  const [trip, setTrip] = useState<Trip | null>(null);
  const [memberProfiles, setMemberProfiles] = useState<Record<string, TravelerProfile>>({});
  const [viewingProfile, setViewingProfile] = useState<{ uid: string; fallbackName?: string } | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  
  const [activeTab, setActiveTab] = useState<"now" | "itinerary" | "voting" | "vault" | "reality" | "finance" | "refundguard" | "rescue" | "safety">("itinerary");
  const [planSubView, setPlanSubView] = useState<"timeline" | "branches" | "versions">("timeline");
  const [realitySubView, setRealitySubView] = useState<"check" | "access">("check");
  const [safetySubView, setSafetySubView] = useState<"pitstop" | "guardian">("pitstop");
  const [financeSubView, setFinanceSubView] = useState<"fairtrip" | "commit">("fairtrip");
  const [vaultSubView, setVaultSubView] = useState<"vault" | "offline">("vault");
  const [accessProfile, setAccessProfile] = useState<PersonalAccessibilityProfile | null>(null);
  const [activeDisruptionCount, setActiveDisruptionCount] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [polls, setPolls] = useState<HotelPoll[]>([]);
  const [swipeDirection, setSwipeDirection] = useState<"left" | "right" | null>(null);
  const [totalExpensesMajor, setTotalExpensesMajor] = useState<number>(0);
  const [travelStyle, setTravelStyle] = useState<TravelStyleIntensity>("balanced");
  const [budgetCapMajor, setBudgetCapMajor] = useState<number | null>(null);
  const [lowPowerMode, setLowPowerMode] = useState<boolean>(false);
  const [realityVersion, setRealityVersion] = useState<number>(0);
  const hasAutoSelectedTabRef = useRef(false);

  const [isLoading, setIsLoading] = useState(true);

  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null); 
  
  const [actTitle, setActTitle] = useState(""); const [actType, setActType] = useState("activity");
  const [actDate, setActDate] = useState(""); const [actTime, setActTime] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmText: string;
    action: () => Promise<void>;
  } | null>(null);
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);
  const [actLocation, setActLocation] = useState(""); 
  const [actNotes, setActNotes] = useState("");
  const [actTrackingNum, setActTrackingNum] = useState("");
  const [actOpeningTime, setActOpeningTime] = useState("");
  const [actClosingTime, setActClosingTime] = useState("");
  const [actWalkMins, setActWalkMins] = useState("");
  const [actTransitMins, setActTransitMins] = useState("");
  const [actDependsOnId, setActDependsOnId] = useState("");
  const [actIsOptional, setActIsOptional] = useState(false);
  const [actRequiresPermit, setActRequiresPermit] = useState(false);
  const [actHasPermit, setActHasPermit] = useState(false);
  
  const [newItemName, setNewItemName] = useState("");
  const [isPackingModalOpen, setIsPackingModalOpen] = useState(false);
  const [vaultDocCount, setVaultDocCount] = useState<number | null>(null);
  const [readinessDismissed, setReadinessDismissed] = useState(true);
  const checklistRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const tabParam = searchParams.get("tab");
    if (
      tabParam === "now" ||
      tabParam === "voting" ||
      tabParam === "vault" ||
      tabParam === "itinerary" ||
      tabParam === "reality" ||
      tabParam === "refundguard" ||
      tabParam === "finance" ||
      tabParam === "rescue" ||
      tabParam === "safety"
    ) {
      setActiveTab(tabParam);
      hasAutoSelectedTabRef.current = true;
    } else if (tabParam === "access") {
      setActiveTab("reality");
      setRealitySubView("access");
      hasAutoSelectedTabRef.current = true;
    } else if (tabParam === "pitstop" || tabParam === "guardian") {
      setActiveTab("safety");
      setSafetySubView(tabParam);
      hasAutoSelectedTabRef.current = true;
    } else if (tabParam === "commit" || tabParam === "fairtrip") {
      setActiveTab("finance");
      setFinanceSubView(tabParam);
      hasAutoSelectedTabRef.current = true;
    } else if (tabParam === "branches") {
      setActiveTab("itinerary");
      setPlanSubView("branches");
      hasAutoSelectedTabRef.current = true;
    } else if (tabParam === "offline") {
      setActiveTab("vault");
      setVaultSubView("offline");
      hasAutoSelectedTabRef.current = true;
    }
    if (searchParams.get("openPacking") === "1") {
      setIsPackingModalOpen(true);
    }
    try {
      const dismissed = sessionStorage.getItem(`aero_readiness_dismissed_${tripId}`);
      setReadinessDismissed(dismissed === "1");
      setLowPowerMode(localStorage.getItem("aero_low_power_mode") === "1");
    } catch {
      setReadinessDismissed(false);
    }
  }, [tripId]);

  useEffect(() => {
    if (!tripId || !user) return;

    const unsubTrip = onSnapshot(doc(db, "trips", tripId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (!data.members?.includes(user.uid)) {
          alert("You are not a member of this trip.");
          router.push("/");
          return;
        }
        setTrip({ id: docSnap.id, ...(data as Omit<Trip, 'id'>) });
        if (data.travelStyle === "relaxed" || data.travelStyle === "balanced" || data.travelStyle === "intensive") {
          setTravelStyle(data.travelStyle);
        }
        if (typeof data.budgetCapMajor === "number" || data.budgetCapMajor === null) {
          setBudgetCapMajor(data.budgetCapMajor ?? null);
        }
        if (!hasAutoSelectedTabRef.current) {
          hasAutoSelectedTabRef.current = true;
          if (getTripLifecycleMode({ startDate: data.startDate, endDate: data.endDate, timeZone: data.timeZone }) === "active") {
            setActiveTab("now");
          }
        }
        if (isTripExpired(data.endDate) && !data.docsCleanedOnExpiry) {
          cleanupTripDocumentsOnExpiry(tripId);
        }
      }
    });

    const qActivities = query(collection(db, "activities"), where("tripId", "==", tripId), orderBy("date", "asc"), orderBy("time", "asc"));
    const unsubActivities = onSnapshot(qActivities, (snapshot) => {
      setActivities(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Activity));
      setIsLoading(false);
    });

    const qPacking = query(collection(db, "packingList"), where("tripId", "==", tripId), orderBy("createdAt", "asc"));
    const unsubPacking = onSnapshot(qPacking, (snapshot) => {
      setPackingItems(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as PackingItem));
    });

    const qPolls = query(collection(db, "trips", tripId, "hotel_polls"));
    const unsubPolls = onSnapshot(qPolls, (snapshot) => {
      setPolls(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as HotelPoll));
    });

    const unsubVault = onSnapshot(collection(db, "trips", tripId, "vault"), (snapshot) => {
      setVaultDocCount(snapshot.size);
    });

    const qExpenses = query(collection(db, "expenses"), where("tripId", "==", tripId));
    const unsubExpenses = onSnapshot(qExpenses, (snapshot) => {
      const sum = snapshot.docs.reduce((acc, d) => {
        const amt = Number(d.data()?.amount || 0);
        return acc + (Number.isFinite(amt) ? amt : 0);
      }, 0);
      setTotalExpensesMajor(sum);
    });

    const unsubDisruptions = onSnapshot(
      collection(db, "trips", tripId, "disruptions"),
      (snapshot) => {
        const count = snapshot.docs.filter((d) => {
          const st = d.data()?.status;
          return st === "active" || st === "proposed";
        }).length;
        setActiveDisruptionCount(count);
      }
    );

    getDoc(doc(db, "users", user.uid, "private_accessibility", tripId))
      .then((snap) => {
        if (snap.exists()) {
          setAccessProfile(snap.data() as PersonalAccessibilityProfile);
        }
      })
      .catch(() => {});

    return () => { unsubTrip(); unsubActivities(); unsubPacking(); unsubPolls(); unsubVault(); unsubExpenses(); unsubDisruptions(); };
  }, [tripId, user, router]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      if (user?.uid && tripId) {
        void syncOfflineOperations(user.uid, tripId);
      }
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [user?.uid, tripId]);

  useEffect(() => {
    if (!trip || !user || !trip.members?.includes(user.uid)) return;

    const loadCrewProfiles = async () => {
      const memberIds = trip.members || [];
      if (memberIds.length === 0) return;
      const snaps = await Promise.all(
        memberIds.map((mUid) => getDoc(doc(db, "users", mUid)).catch(() => null))
      );
      const profilesMap: Record<string, TravelerProfile> = {};
      memberIds.forEach((mUid, idx) => {
        const snap = snaps[idx];
        const uData = snap && snap.exists() ? snap.data() : {};
        profilesMap[mUid] = {
          uid: mUid,
          displayName: uData.displayName || trip.memberNames?.[mUid] || "Traveler",
          email: uData.email || "",
          photoURL: uData.photoURL || "",
          bio: uData.bio || "",
          tagline: uData.tagline || "",
          travelStyle: uData.travelStyle || "",
          homeCity: uData.homeCity || "",
          languages: uData.languages || "",
          bucketList: uData.bucketList || "",
          socialHandle: uData.socialHandle || "",
          phoneNumber: uData.phoneNumber || "",
        };
      });
      setMemberProfiles(profilesMap);
    };
    loadCrewProfiles();

    const savedName = trip.memberNames?.[user.uid];
    const realAuthName = user.displayName || user.email?.split('@')[0] || "Traveler";

    if (!savedName || savedName !== realAuthName) {
      updateDoc(doc(db, "trips", tripId), {
        [`memberNames.${user.uid}`]: realAuthName
      }).catch(err => console.error("Error auto-syncing name:", err));
    }
  }, [trip, user, tripId]);

  const handleRemoveMember = (memberUid: string, memberName: string) => {
    const isSelf = memberUid === user?.uid;
    setConfirmState({
      title: isSelf ? "Leave Trip?" : "Remove Member?",
      message: isSelf
        ? "Are you sure you want to leave this trip?"
        : `Are you sure you want to remove ${memberName} from this trip?`,
      confirmText: isSelf ? "Leave Trip" : "Remove Member",
      action: async () => {
        await updateDoc(doc(db, "trips", tripId), {
          members: arrayRemove(memberUid),
          [`memberNames.${memberUid}`]: deleteField()
        });
        if (isSelf) router.push("/");
      },
    });
  };

  const openAddModal = () => {
    setEditingActivityId(null);
    setActTitle(""); setActType("activity"); setActDate(""); setActTime("");
    setActLocation(""); setActNotes(""); setActTrackingNum("");
    setActOpeningTime(""); setActClosingTime(""); setActWalkMins("");
    setActTransitMins(""); setActDependsOnId("");
    setActIsOptional(false); setActRequiresPermit(false); setActHasPermit(false);
    setIsActivityModalOpen(true);
  };

  const openEditModal = (act: Activity) => {
    setEditingActivityId(act.id);
    setActTitle(act.title); setActType(act.type); setActDate(act.date); setActTime(act.time);
    setActLocation(act.location || ""); setActNotes(act.notes || ""); setActTrackingNum(act.trackingNumber || "");
    setActOpeningTime(act.openingTime || ""); setActClosingTime(act.closingTime || "");
    setActWalkMins(act.estimatedWalkMins ? String(act.estimatedWalkMins) : "");
    setActTransitMins(act.estimatedTransitMins ? String(act.estimatedTransitMins) : "");
    setActDependsOnId(act.dependsOnActivityIds?.[0] || "");
    setActIsOptional(Boolean(act.isOptional));
    setActRequiresPermit(Boolean(act.requiresPermit));
    setActHasPermit(Boolean(act.hasPermit));
    setIsActivityModalOpen(true);
  };

  const handleSubmitActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actTitle || !actDate || !actTime) return;
    setIsSubmitting(true);
    const extraFields = {
      openingTime: actOpeningTime.trim(),
      closingTime: actClosingTime.trim(),
      estimatedWalkMins: Number(actWalkMins) || 0,
      estimatedTransitMins: Number(actTransitMins) || 0,
      dependsOnActivityIds: actDependsOnId ? [actDependsOnId] : [],
      isOptional: actIsOptional,
      requiresPermit: actRequiresPermit,
      hasPermit: actHasPermit,
    };
    try {
      if (editingActivityId) {
        await updateDoc(doc(db, "activities", editingActivityId), { 
          title: actTitle, type: actType, date: actDate, time: actTime, 
          location: actLocation, notes: actNotes, trackingNumber: actTrackingNum,
          ...extraFields,
        });
      } else {
        await addDoc(collection(db, "activities"), { 
          tripId, title: actTitle, type: actType, date: actDate, time: actTime, 
          location: actLocation, notes: actNotes, trackingNumber: actTrackingNum,
          ...extraFields,
          createdAt: new Date() 
        });
      }
      setActTitle(""); setActLocation(""); setActNotes(""); setActTrackingNum("");
      setIsActivityModalOpen(false);
      setEditingActivityId(null); 
    } catch (error) { console.error("Error saving activity:", error); } 
    finally { setIsSubmitting(false); }
  };

  const handleDeleteActivity = (id: string) => {
    setConfirmState({
      title: "Delete Activity?",
      message: "Are you sure you want to remove this event from the itinerary? This cannot be undone.",
      confirmText: "Delete Event",
      action: async () => {
        await deleteDoc(doc(db, "activities", id));
      },
    });
  };

  const closeActivityModal = () => {
    setIsActivityModalOpen(false);
    setEditingActivityId(null);
  };

  const handleAddPackingItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    try {
      await addDoc(collection(db, "packingList"), { tripId, name: newItemName, isChecked: false, createdAt: new Date() });
      setNewItemName("");
    } catch (error) { console.error("Error adding item:", error); }
  };

  const handleTogglePackingItem = async (itemId: string, currentStatus: boolean) => {
    try { await updateDoc(doc(db, "packingList", itemId), { isChecked: !currentStatus }); }
    catch (error) { console.error("Error toggling item:", error); }
  };

  const handleDeletePackingItem = async (itemId: string) => {
    try { await deleteDoc(doc(db, "packingList", itemId)); }
    catch (error) { console.error("Error deleting item:", error); }
  };

  const handleVote = async (pollId: string, vote: "yes" | "no") => {
    if (!user) return;
    setSwipeDirection(vote === "yes" ? "right" : "left");
    
    setTimeout(async () => {
      try {
        await updateDoc(doc(db, "trips", tripId, "hotel_polls", pollId), {
          [`votes.${user.uid}`]: vote
        });
        
        await sendGroupNotification(
          tripId, 
          user.uid, 
          user.displayName?.split(' ')[0] || "Someone", 
          vote === "yes" ? "Just upvoted a hotel!" : "Just vetoed a hotel.", 
          'vote'
        );
        
        setSwipeDirection(null);
      } catch (error) {
        console.error("Error casting vote:", error);
      }
    }, 200);
  };

  const memberAvatars = useMemo(() => {
    const map: Record<string, string> = {};
    Object.entries(memberProfiles).forEach(([uid, profile]) => {
      if (profile.photoURL) map[uid] = profile.photoURL;
    });
    return map;
  }, [memberProfiles]);

  const uncheckedPackingCount = useMemo(
    () => packingItems.filter((p) => !p.isChecked).length,
    [packingItems]
  );

  const realityReport = useMemo(
    () =>
      evaluateTripReality({
        tripStartDate: trip?.startDate,
        tripEndDate: trip?.endDate,
        activities,
        packingCount: packingItems.length,
        uncheckedPackingCount,
        vaultDocCount: vaultDocCount ?? 0,
        totalExpensesMajor,
        budgetCapMajor,
        travelStyle,
        accessibleRequired: Boolean(
          accessProfile?.wheelchairAccess || accessProfile?.stepFreeAccess
        ),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      trip?.startDate,
      trip?.endDate,
      activities,
      packingItems.length,
      uncheckedPackingCount,
      vaultDocCount,
      totalExpensesMajor,
      budgetCapMajor,
      travelStyle,
      accessProfile,
      realityVersion,
    ]
  );

  useEffect(() => {
    if (!tripId || realityReport.issues.length === 0) return;
    const criticalCount = realityReport.issues.filter((i) => i.severity === "critical").length;
    if (criticalCount > 0) {
      emitAeroEvent(
        "itinerary.conflict_detected",
        { criticalCount, score: realityReport.score },
        { tripId, actorUid: user?.uid, dedupKey: `conflict:${criticalCount}:${realityReport.score}` }
      );
    }
  }, [tripId, user?.uid, realityReport.score, realityReport.issues]);

  const handleToggleLowPower = () => {
    setLowPowerMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("aero_low_power_mode", next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleChangeTravelStyle = async (nextStyle: TravelStyleIntensity) => {
    setTravelStyle(nextStyle);
    if (!tripId) return;
    try {
      await updateDoc(doc(db, "trips", tripId), { travelStyle: nextStyle });
    } catch (err) {
      console.error("Failed to save travelStyle:", err);
    }
  };

  const handleChangeBudgetCap = async (nextCap: number | null) => {
    setBudgetCapMajor(nextCap);
    if (!tripId) return;
    try {
      await updateDoc(doc(db, "trips", tripId), { budgetCapMajor: nextCap });
    } catch (err) {
      console.error("Failed to save budgetCapMajor:", err);
    }
  };

  const handleApplyRealityPatch = async (issue: FeasibilityIssue) => {
    if (!issue.proposedPatch?.activityId) return;
    const updatePayload: Record<string, string> = {};
    if (issue.proposedPatch.date) updatePayload.date = issue.proposedPatch.date;
    if (issue.proposedPatch.time) updatePayload.time = issue.proposedPatch.time;
    if (Object.keys(updatePayload).length === 0) return;
    await updateDoc(doc(db, "activities", issue.proposedPatch.activityId), updatePayload);
    emitAeroEvent(
      "itinerary.updated",
      { issueId: issue.id, activityId: issue.proposedPatch.activityId },
      { tripId, actorUid: user?.uid, dedupKey: `patch:${issue.proposedPatch.activityId}` }
    );
  };

  const handleScrollToActivity = (activityId: string) => {
    setActiveTab("itinerary");
    setTimeout(() => {
      const el = document.getElementById(`activity-${activityId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
  };

  const getIcon = (type: string) => {
    switch(type) {
      case 'flight': return <Plane className="h-5 w-5 text-zinc-600 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />;
      case 'hotel': return <Hotel className="h-5 w-5 text-zinc-600 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />;
      case 'food': return <Utensils className="h-5 w-5 text-zinc-600 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />;
      default: return <MapIcon className="h-5 w-5 text-zinc-600 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />;
    }
  };

  if (isAuthLoading) {
    return <LoadingWidget fullScreen />;
  }

  if (isLoading || !user) {
    return <LoadingWidget fullScreen label="Loading trip" />;
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFDFD] dark:bg-black transition-colors">
        <div className="text-center">
          <MapIcon className="h-16 w-16 mx-auto text-zinc-400 dark:text-zinc-700 mb-4"/>
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-300 tracking-tight">Trip not found</h2>
          <button onClick={() => router.push('/')} className="mt-4 text-emerald-500 font-bold hover:underline">Return Home</button>
        </div>
      </div>
    );
  }

  const isAdmin = user.uid === trip.adminId;
  const tripImageUrl = trip.imageUrl || getTripImage(trip.id);

  const unvotedPolls = polls.filter(p => !p.votes || !p.votes[user.uid]);
  
  const leaderboard = [...polls].sort((a, b) => {
    const scoreA = Object.values(a.votes || {}).reduce((acc, v) => acc + (v === 'yes' ? 1 : 0), 0);
    const scoreB = Object.values(b.votes || {}).reduce((acc, v) => acc + (v === 'yes' ? 1 : 0), 0);
    return scoreB - scoreA;
  });

  return (
    <div className="min-h-screen bg-[#FDFDFD] dark:bg-black font-sans text-zinc-900 dark:text-zinc-100 pb-24 selection:bg-emerald-500/30 transition-colors duration-300">
      
      <div className="relative h-[40vh] md:h-[50vh] w-full bg-black overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tripImageUrl} alt={trip.title} className="absolute inset-0 w-full h-full object-cover opacity-50 transition-opacity" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent transition-colors"></div>
        
        <div className="absolute top-0 w-full p-6 flex justify-between items-center z-20">
          <button onClick={() => router.push('/')} className="flex items-center text-[10px] font-bold uppercase tracking-widest text-zinc-300 bg-white/5 hover:bg-white/10 hover:text-white backdrop-blur-3xl px-6 py-3 rounded-full transition-all border border-white/10 shadow-lg active:scale-95">
            <ArrowLeft className="h-4 w-4 mr-2" /> Dashboard
          </button>
        </div>

        <div className="absolute bottom-12 md:bottom-16 left-0 w-full px-6 md:px-12 z-20 max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 backdrop-blur-md border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-widest mb-4 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                <Calendar className="h-3 w-3" /> 
                {new Date(trip.startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} — {new Date(trip.endDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}
              </div>
              <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter drop-shadow-2xl leading-tight">{trip.title}</h1>
            </div>
            
            <div className="flex items-center gap-4">
              {trip.inviteCode && (
                <div className="bg-white/5 backdrop-blur-3xl border border-white/10 text-white px-6 py-4 rounded-3xl flex flex-col items-start shadow-xl cursor-copy hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all group" title="Copy to clipboard" onClick={() => navigator.clipboard.writeText(trip.inviteCode || "")}>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 group-hover:text-emerald-400 transition-colors">Workspace Sync Code</span>
                  <span className="font-black text-3xl tracking-[0.2em] uppercase mt-1 group-hover:text-white transition-colors">{trip.inviteCode}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 mt-4 md:mt-8 relative z-30 grid grid-cols-1 xl:grid-cols-3 gap-8 md:gap-12">
        
        <div className="xl:col-span-2">
          {!isOnline && (
            <div className="mb-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <CloudOff className="h-4 w-4 shrink-0" />
                Offline mode — changes queue locally until internet connectivity returns.
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("vault");
                  setVaultSubView("offline");
                }}
                className="underline font-black shrink-0"
              >
                Open Capsule
              </button>
            </div>
          )}
          
          <div className="flex gap-6 sm:gap-8 mb-8 border-b border-zinc-200 dark:border-white/5 w-full overflow-x-auto custom-scrollbar pb-1">
            <button
              onClick={() => setActiveTab("now")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "now" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <Radio className="h-4 w-4 mr-2" /> Now
              {getTripLifecycleMode({ startDate: trip.startDate, endDate: trip.endDate, timeZone: trip.timeZone }) === "active" && (
                <span className="ml-2 h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              )}
            </button>
            <button 
              onClick={() => setActiveTab("itinerary")} 
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "itinerary" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <Calendar className="h-4 w-4 mr-2" /> Itinerary
            </button>
            <button
              onClick={() => setActiveTab("reality")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "reality" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <ShieldCheck className="h-4 w-4 mr-2" /> Reality &amp; Access
              {realityReport.issues.filter((i) => i.severity === "critical" || i.severity === "warning").length > 0 && (
                <span className={`ml-2 text-[10px] font-black px-2 py-0.5 rounded-full ${
                  realityReport.issues.some((i) => i.severity === "critical")
                    ? "bg-rose-500 text-white"
                    : "bg-amber-500 text-zinc-950"
                }`}>
                  {realityReport.issues.filter((i) => i.severity === "critical" || i.severity === "warning").length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("safety")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "safety" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <Compass className="h-4 w-4 mr-2" /> Pitstop &amp; Safety
            </button>
            <button
              onClick={() => setActiveTab("rescue")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "rescue" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <LifeBuoy className="h-4 w-4 mr-2" /> Rescue
              {activeDisruptionCount > 0 && (
                <span className="ml-2 bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                  {activeDisruptionCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("finance")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "finance" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <Scale className="h-4 w-4 mr-2" /> FairTrip &amp; Commit
            </button>
            <button
              onClick={() => setActiveTab("refundguard")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "refundguard" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <Shield className="h-4 w-4 mr-2" /> RefundGuard
            </button>
            <button 
              onClick={() => setActiveTab("voting")} 
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "voting" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <Flame className="h-4 w-4 mr-2" /> Voting Room
              {unvotedPolls.length > 0 && <span className="ml-2 bg-emerald-500 text-white dark:text-zinc-950 text-[10px] shadow-[0_0_10px_rgba(16,185,129,0.3)] font-black px-2 py-0.5 rounded-full">{unvotedPolls.length}</span>}
            </button>
            <button
              onClick={() => setActiveTab("vault")}
              className={`flex items-center pb-4 text-[10px] font-bold uppercase tracking-widest transition-all border-b-2 whitespace-nowrap ${activeTab === "vault" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"}`}
            >
              <FolderLock className="h-4 w-4 mr-2" /> Vault &amp; Offline
            </button>
          </div>

          {activeTab === "now" && (
            <AeroNowView
              tripId={tripId}
              tripTitle={trip.title}
              startDate={trip.startDate}
              endDate={trip.endDate}
              timeZone={trip.timeZone}
              user={user}
              members={trip.members || []}
              memberNames={trip.memberNames || {}}
              memberAvatars={memberAvatars}
              activities={activities}
              vaultDocCount={vaultDocCount ?? 0}
              uncheckedPackingCount={uncheckedPackingCount}
              realityReport={realityReport}
              lowPowerMode={lowPowerMode}
              onToggleLowPower={handleToggleLowPower}
              onOpenVault={() => {
                setActiveTab("vault");
                setVaultSubView("vault");
              }}
              onOpenRealityCheck={() => setActiveTab("reality")}
              onOpenAddActivity={openAddModal}
              onOpenRescue={() => setActiveTab("rescue")}
              onOpenOfflineCapsule={() => {
                setActiveTab("vault");
                setVaultSubView("offline");
              }}
              activeDisruptionCount={activeDisruptionCount}
              isOnline={isOnline}
            />
          )}

          {activeTab === "rescue" && (
            <AeroRescuePanel
              tripId={tripId}
              tripStartDate={trip.startDate}
              tripEndDate={trip.endDate}
              user={user}
              members={trip.members || []}
              memberNames={trip.memberNames || {}}
              adminUid={trip.adminId}
              isAdmin={isAdmin}
              activities={activities}
              travelStyle={travelStyle}
              currency="INR"
            />
          )}

          {activeTab === "reality" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="inline-flex rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => setRealitySubView("check")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    realitySubView === "check"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  Reality Check
                </button>
                <button
                  type="button"
                  onClick={() => setRealitySubView("access")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    realitySubView === "access"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  AERO Access (Comfort)
                </button>
              </div>

              {realitySubView === "check" ? (
                <AeroRealityCheckPanel
                  report={realityReport}
                  travelStyle={travelStyle}
                  budgetCapMajor={budgetCapMajor}
                  onChangeTravelStyle={handleChangeTravelStyle}
                  onChangeBudgetCap={handleChangeBudgetCap}
                  onRecalculate={() => setRealityVersion((v) => v + 1)}
                  onApplyPatch={handleApplyRealityPatch}
                  onScrollToActivity={handleScrollToActivity}
                />
              ) : (
                <AeroAccessPanel
                  tripId={tripId}
                  user={user}
                  activities={activities}
                  onProfileChange={setAccessProfile}
                />
              )}
            </div>
          )}

          {activeTab === "safety" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="inline-flex rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => setSafetySubView("pitstop")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    safetySubView === "pitstop"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  Pitstop Finder
                </button>
                <button
                  type="button"
                  onClick={() => setSafetySubView("guardian")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    safetySubView === "guardian"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  Guardian Safety
                </button>
              </div>

              {safetySubView === "pitstop" ? (
                <AeroPitstopPanel
                  user={user}
                  tripTitle={trip.title}
                  itineraryLocations={Array.from(
                    new Set(activities.map((a) => a.location || "").filter(Boolean))
                  )}
                  defaultAccessibleOnly={Boolean(
                    accessProfile?.accessibleToiletRequired ||
                      accessProfile?.wheelchairAccess ||
                      accessProfile?.stepFreeAccess
                  )}
                />
              ) : (
                <AeroGuardianPanel
                  tripId={tripId}
                  user={user}
                  nextDestinationDefault={activities[0]?.location || trip.title}
                />
              )}
            </div>
          )}

          {activeTab === "finance" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="inline-flex rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => setFinanceSubView("fairtrip")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    financeSubView === "fairtrip"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  FairTrip (Private Budget)
                </button>
                <button
                  type="button"
                  onClick={() => setFinanceSubView("commit")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    financeSubView === "commit"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  Commit &amp; Withdrawal Rules
                </button>
              </div>

              {financeSubView === "fairtrip" ? (
                <AeroFairTripPanel
                  tripId={tripId}
                  user={user}
                  activities={activities}
                  currency="INR"
                />
              ) : (
                <AeroCommitPanel
                  tripId={tripId}
                  user={user}
                  members={trip.members || []}
                  memberNames={trip.memberNames || {}}
                  isAdmin={isAdmin}
                  currency="INR"
                />
              )}
            </div>
          )}

          {activeTab === "refundguard" && (
            <AeroRefundGuardPanel
              tripId={tripId}
              user={user}
              currency="INR"
            />
          )}

          {activeTab === "itinerary" && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 transition-colors">
                <div>
                  <h2 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">Plan &amp; Branches</h2>
                  <p className="text-zinc-500 dark:text-zinc-400 text-sm font-medium mt-1">Main timeline, parallel subgroup branches, and snapshot rollback.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1">
                    <button
                      type="button"
                      onClick={() => setPlanSubView("timeline")}
                      className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                        planSubView === "timeline"
                          ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                          : "text-zinc-500"
                      }`}
                    >
                      Timeline
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanSubView("branches")}
                      className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1 ${
                        planSubView === "branches"
                          ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                          : "text-zinc-500"
                      }`}
                    >
                      <GitBranch className="h-3 w-3" /> Branches
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanSubView("versions")}
                      className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1 ${
                        planSubView === "versions"
                          ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                          : "text-zinc-500"
                      }`}
                    >
                      <History className="h-3 w-3" /> Versions
                    </button>
                  </div>

                  {planSubView === "timeline" && (
                    <button onClick={openAddModal} className="flex items-center bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 px-5 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shadow-lg dark:shadow-[0_0_15px_rgba(255,255,255,0.2)] hover:shadow-[0_0_25px_rgba(16,185,129,0.3)] hover:bg-emerald-500 dark:hover:bg-emerald-400 active:scale-95">
                      <Plus className="h-4 w-4 mr-1.5" /> Add Event
                    </button>
                  )}
                </div>
              </div>

              {planSubView === "branches" && (
                <AeroBranchPanel
                  tripId={tripId}
                  user={user}
                  memberNames={trip.memberNames || {}}
                  isAdmin={isAdmin}
                  defaultDate={trip.startDate}
                />
              )}

              {planSubView === "versions" && (
                <AeroItineraryVersionsPanel
                  tripId={tripId}
                  user={user}
                  currentActivities={activities}
                />
              )}

              {planSubView === "timeline" && (
                <>

              {activities.length === 0 ? (
                <SpotlightCard className="bg-white dark:bg-zinc-950/80 backdrop-blur-2xl rounded-[2.5rem] border border-zinc-200 dark:border-white/5 shadow-xl dark:shadow-2xl p-12 text-center flex flex-col items-center justify-center min-h-[300px] transition-colors group">
                  <div className="h-20 w-20 bg-zinc-100 dark:bg-white/5 rounded-full flex items-center justify-center border border-zinc-200 dark:border-white/10 mb-6 shadow-sm dark:shadow-xl dark:shadow-white/5">
                    <MapIcon className="h-10 w-10 text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                  </div>
                  <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-2 tracking-tight">Blank Canvas</h2>
                  <p className="text-zinc-500 dark:text-zinc-400 font-medium max-w-sm mx-auto text-sm mb-6">Your itinerary is currently empty. Start adding flights, hotels, or generate a plan with AI.</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button onClick={openAddModal} className="inline-flex items-center px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity">
                      <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Event
                    </button>
                    <Link href="/itineraries" className="inline-flex items-center px-5 py-2.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 text-xs font-bold uppercase tracking-widest hover:bg-emerald-500/25 transition-colors">
                      <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Plan with AI
                    </Link>
                  </div>
                </SpotlightCard>
              ) : (
                <div className="relative transition-colors">
                  <div className="absolute left-6 md:left-8 top-8 bottom-8 w-[2px] bg-gradient-to-b from-emerald-500/50 via-zinc-200 dark:via-zinc-800 to-transparent"></div>
                  
                  <div className="space-y-8">
                    {activities.map((act) => {
                      const actIssues = realityReport.issues.filter((iss) =>
                        iss.affectedActivityIds.includes(act.id)
                      );
                      return (
                      <div key={act.id} id={`activity-${act.id}`} className="relative flex items-start gap-6 group">
                        <div className="relative z-10 flex items-center justify-center w-12 h-12 md:w-16 md:h-16 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950 shadow-md dark:shadow-[0_0_15px_rgba(0,0,0,0.5)] group-hover:border-emerald-500/50 group-hover:shadow-[0_0_20px_rgba(16,185,129,0.2)] group-hover:scale-110 transition-all duration-300 shrink-0">
                          {getIcon(act.type)}
                        </div>
                        <SpotlightCard className={`flex-1 relative bg-white dark:bg-zinc-950/80 backdrop-blur-2xl p-6 md:p-8 rounded-[2rem] border shadow-lg dark:shadow-2xl transition-all duration-300 group-hover:-translate-y-1 ${
                          actIssues.some((i) => i.severity === "critical")
                            ? "border-rose-500/40 group-hover:border-rose-500/60"
                            : actIssues.length > 0
                            ? "border-amber-500/35 group-hover:border-amber-500/55"
                            : "border-zinc-200 dark:border-white/5 group-hover:border-zinc-300 dark:group-hover:border-white/10"
                        }`}>
                          
                          <div className="absolute top-6 right-6 flex opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity bg-zinc-100 dark:bg-zinc-900 rounded-full border border-zinc-200 dark:border-white/5 p-1 shadow-lg dark:shadow-xl">
                            <button onClick={() => openEditModal(act)} className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors" title="Edit Activity">
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDeleteActivity(act.id)} className="p-2 text-zinc-500 hover:text-rose-500 transition-colors" title="Delete Activity">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 pr-16">
                            <div className="flex items-center gap-3">
                              <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 rounded-full">{act.type}</span>
                              <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 flex items-center uppercase tracking-widest"><Calendar className="h-3 w-3 mr-1.5" /> {act.date}</span>
                            </div>
                            <div className="flex items-center text-zinc-900 dark:text-white font-black text-lg md:text-xl tracking-tight">
                              {act.time}
                            </div>
                          </div>
                          
                          <h3 className="font-black text-2xl text-zinc-900 dark:text-white mb-4 tracking-tight">{act.title}</h3>
                          
                          {(act.location || act.trackingNumber || act.notes) && (
                            <div className="bg-zinc-50 dark:bg-white/5 backdrop-blur-md rounded-2xl p-5 space-y-3 border border-zinc-200 dark:border-white/5 shadow-inner">
                              {act.trackingNumber && (
                                <div className="flex items-center text-sm font-bold text-zinc-700 dark:text-zinc-300">
                                  <Hash className="h-4 w-4 mr-2 text-emerald-500 shrink-0" /> {act.trackingNumber}
                                </div>
                              )}
                              {act.location && (
                                <div className="flex items-start text-sm font-medium text-zinc-600 dark:text-zinc-400">
                                  <MapPin className="h-4 w-4 mr-2 text-emerald-500 shrink-0 mt-0.5" /> {act.location}
                                </div>
                              )}
                              {act.notes && (
                                <div className="flex items-start text-sm text-zinc-500 italic">
                                  <FileText className="h-4 w-4 mr-2 text-emerald-500 shrink-0 mt-0.5" /> &ldquo;{act.notes}&rdquo;
                                </div>
                              )}
                            </div>
                          )}

                          {actIssues.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2">
                              {actIssues.map((iss) => (
                                <button
                                  key={iss.id}
                                  type="button"
                                  onClick={() => setActiveTab("reality")}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                                    iss.severity === "critical"
                                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/25"
                                      : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25"
                                  }`}
                                >
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                  <span>{iss.title}</span>
                                  <span className="underline ml-1">Review</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </SpotlightCard>
                      </div>
                      );
                    })}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          )}

          {activeTab === "voting" && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 min-h-[600px] flex flex-col">
              
              {unvotedPolls.length > 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center relative w-full pt-4 sm:pt-8">
                  <div className="absolute top-0 text-center w-full px-4">
                    <h3 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">Curate the Trip</h3>
                    <p className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2 uppercase tracking-widest">Swipe Right to approve, Left to reject.</p>
                  </div>

                  <div className="relative w-[92%] sm:w-full max-w-sm h-[450px] sm:h-[480px] mx-auto mt-20 sm:mt-24 perspective-1000">
                    <AnimatePresence>
                      {unvotedPolls.map((poll, index) => {
                        if (index > 2) return null;
                        
                        const isFront = index === 0;
                        const cardScale = isFront ? 1 : 1 - (index * 0.05);
                        const cardY = isFront ? 0 : index * 15;
                        const cardOpacity = isFront ? 1 : 1 - (index * 0.2);

                        return (
                          <motion.div
                            key={poll.id}
                            initial={{ scale: 0.9, opacity: 0, y: 50 }}
                            animate={{ scale: cardScale, opacity: cardOpacity, y: cardY }}
                            exit={{ 
                              x: swipeDirection === "right" ? 300 : -300, 
                              opacity: 0, 
                              rotate: swipeDirection === "right" ? 15 : -15,
                              transition: { duration: 0.3 } 
                            }}
                            drag={isFront ? "x" : false}
                            dragConstraints={{ left: 0, right: 0 }}
                            onDragEnd={(e, info) => {
                              if (info.offset.x > 100) handleVote(poll.id, "yes");
                              else if (info.offset.x < -100) handleVote(poll.id, "no");
                            }}
                            className={`absolute inset-0 bg-white dark:bg-zinc-950 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl dark:shadow-[0_0_30px_rgba(0,0,0,0.5)] border border-zinc-200 dark:border-white/10 overflow-hidden flex flex-col cursor-grab active:cursor-grabbing ${isFront ? 'z-50' : 'z-40 pointer-events-none'}`}
                            style={{ originY: 1 }}
                          >
                            <div className="relative h-1/2 sm:h-3/5 w-full bg-zinc-200 dark:bg-zinc-900 shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={poll.imageUrl} alt={poll.name} className="w-full h-full object-cover pointer-events-none opacity-80" />
                              <div className="absolute inset-0 bg-gradient-to-t from-white via-white/10 dark:from-zinc-950 dark:via-zinc-950/20 to-transparent"></div>
                              
                              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-bold text-white flex items-center shadow-lg border border-white/10">
                                <Star className="h-3.5 w-3.5 mr-1 fill-white text-white" /> {poll.rating}
                              </div>
                            </div>
                            
                            <div className="p-5 sm:p-8 flex flex-col flex-1 pointer-events-none select-none">
                              <h3 className="text-2xl font-black text-zinc-900 dark:text-white line-clamp-2 sm:line-clamp-1 mb-2 tracking-tight leading-tight">{poll.name}</h3>
                              <p className="text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 flex items-center truncate mb-auto"><MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 shrink-0 text-zinc-500" /> {poll.location}</p>
                              
                              <div className="flex items-end justify-between mt-4 border-t border-zinc-200 dark:border-white/5 pt-4">
                                <div>
                                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-0.5">Price</p>
                                  <p className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">₹{poll.pricePerNight}<span className="text-xs sm:text-sm font-medium text-zinc-500">/nt</span></p>
                                </div>
                                <div className="text-right">
                                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-0.5">Suggested by</p>
                                  <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">{poll.suggestedByName.split(' ')[0]}</p>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  <div className="flex items-center justify-center gap-6 mt-10 z-50">
                    <button 
                      onClick={() => handleVote(unvotedPolls[0].id, "no")}
                      className="h-16 w-16 bg-white dark:bg-zinc-950 rounded-full flex items-center justify-center text-rose-500 shadow-xl border border-rose-500/20 hover:scale-110 hover:bg-rose-500/10 hover:shadow-[0_0_20px_rgba(244,63,94,0.3)] transition-all active:scale-95"
                    >
                      <XIcon className="h-8 w-8" strokeWidth={2.5} />
                    </button>
                    <button 
                      onClick={() => handleVote(unvotedPolls[0].id, "yes")}
                      className="h-16 w-16 bg-white dark:bg-zinc-950 rounded-full flex items-center justify-center text-emerald-500 shadow-xl border border-emerald-500/20 hover:scale-110 hover:bg-emerald-500/10 hover:shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all active:scale-95"
                    >
                      <Heart className="h-8 w-8 fill-emerald-500" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              ) : (
                
                <SpotlightCard className="flex-1 bg-white dark:bg-zinc-950/80 backdrop-blur-2xl rounded-[2rem] sm:rounded-[2.5rem] border border-zinc-200 dark:border-white/5 shadow-xl dark:shadow-2xl p-6 sm:p-10 animate-in zoom-in-95 duration-500 group">
                  <div className="text-center mb-10">
                    <div className="h-20 w-20 bg-emerald-50 dark:bg-white/5 rounded-full flex items-center justify-center border border-emerald-200 dark:border-white/10 mx-auto mb-6 shadow-sm dark:shadow-xl dark:shadow-white/5">
                      <Trophy className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tracking-tight mb-2">Group Consensus</h3>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">You&apos;ve voted on all suggestions. Here are the standings.</p>
                  </div>

                  {leaderboard.length === 0 ? (
                     <div className="text-center p-8 border border-dashed border-zinc-300 dark:border-white/10 rounded-[2rem] bg-zinc-50 dark:bg-black">
                       <p className="text-sm sm:text-base text-zinc-500 font-medium">No hotels have been suggested yet.</p>
                       <button onClick={() => router.push('/hotels')} className="mt-4 px-6 py-3 bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 rounded-full text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity active:scale-95">Go to Hotel Search</button>
                     </div>
                  ) : (
                    <div className="space-y-4">
                      {leaderboard.map((hotel, index) => {
                        const yesVotes = Object.values(hotel.votes || {}).filter(v => v === 'yes').length;
                        const noVotes = Object.values(hotel.votes || {}).filter(v => v === 'no').length;
                        const isWinner = index === 0 && yesVotes > 0;

                        return (
                          <SpotlightCard key={hotel.id} className={`relative flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5 rounded-[1.5rem] border ${isWinner ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'bg-zinc-50 dark:bg-black border-zinc-200 dark:border-white/5'} transition-colors overflow-hidden group`}>
                            
                            {isWinner && (
                              <div className="absolute -top-2 -left-2 bg-emerald-500 text-white dark:text-zinc-950 h-8 w-8 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.5)] transform -rotate-12 border-2 border-white dark:border-zinc-950 z-20">
                                <Crown className="h-4 w-4" />
                              </div>
                            )}

                            <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto flex-1 z-10 relative">
                              <div className="font-black text-lg sm:text-2xl text-zinc-400 dark:text-zinc-700 w-5 sm:w-6 text-center shrink-0">#{index + 1}</div>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={hotel.imageUrl} alt="" className="h-12 w-12 sm:h-16 sm:w-16 rounded-xl object-cover shrink-0 border border-zinc-200 dark:border-white/10" />
                              <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-zinc-900 dark:text-white text-sm sm:text-lg truncate tracking-tight">{hotel.name}</h4>
                                <p className="text-[10px] sm:text-xs font-bold text-zinc-600 dark:text-zinc-400 mt-0.5">₹{hotel.pricePerNight} <span className="font-medium text-zinc-500">/ night</span></p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto mt-1 sm:mt-0 pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-zinc-200 dark:border-white/5 sm:pl-6 shrink-0 z-10 relative">
                              <div className="flex items-center gap-4 sm:gap-6">
                                <div className="text-center">
                                  <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Yes</p>
                                  <p className="text-sm sm:text-lg font-black text-emerald-600 dark:text-emerald-400">{yesVotes}</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">No</p>
                                  <p className="text-sm sm:text-lg font-black text-rose-600 dark:text-rose-400">{noVotes}</p>
                                </div>
                              </div>

                              <div className="shrink-0">
                                {isWinner ? (
                                  <a href={hotel.bookingUrl} target="_blank" rel="noopener noreferrer" className="bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 px-5 sm:px-6 py-2 sm:py-3 rounded-full font-bold text-[10px] sm:text-xs uppercase tracking-widest transition-all hover:bg-emerald-500 dark:hover:bg-emerald-400 flex items-center whitespace-nowrap active:scale-95 shadow-md dark:shadow-[0_0_15px_rgba(255,255,255,0.2)]">
                                    Book <ExternalLink className="hidden sm:block h-3 w-3 ml-2" />
                                  </a>
                                ) : (
                                  <a href={hotel.bookingUrl} target="_blank" rel="noopener noreferrer" className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white p-2 sm:p-3 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors flex items-center justify-center border border-zinc-200 dark:border-white/5 sm:border-transparent">
                                    <ExternalLink className="h-4 w-4 sm:h-5 sm:w-5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </SpotlightCard>
                        );
                      })}
                    </div>
                  )}
                </SpotlightCard>
              )}
            </div>
          )}

          {activeTab === "vault" && user && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="inline-flex rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => setVaultSubView("vault")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    vaultSubView === "vault"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  Travel Vault
                </button>
                <button
                  type="button"
                  onClick={() => setVaultSubView("offline")}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    vaultSubView === "offline"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow"
                      : "text-zinc-500"
                  }`}
                >
                  Offline Capsule
                </button>
              </div>

              {vaultSubView === "vault" ? (
                <TravelVault tripId={tripId} user={user} isExpired={isTripExpired(trip?.endDate)} />
              ) : (
                <AeroOfflineCapsulePanel
                  tripId={tripId}
                  tripTitle={trip.title}
                  startDate={trip.startDate}
                  endDate={trip.endDate}
                  user={user}
                  activities={activities}
                  checklist={packingItems}
                  crewContacts={(trip.members || []).map((uid) => ({
                    uid,
                    name: trip.memberNames?.[uid] || "Traveler",
                    phone: memberProfiles[uid]?.phoneNumber,
                    homeCity: memberProfiles[uid]?.homeCity,
                  }))}
                  isOnline={isOnline}
                />
              )}
            </div>
          )}

        </div>

        <div className="xl:col-span-1 space-y-8">
          
          <SpotlightCard className="bg-white dark:bg-zinc-950/80 backdrop-blur-2xl rounded-[2.5rem] border border-zinc-200 dark:border-white/5 shadow-xl dark:shadow-2xl p-8 transition-colors group">
            <h3 className="text-lg font-black text-zinc-900 dark:text-white mb-6 flex items-center uppercase tracking-widest"><Users className="h-5 w-5 mr-3 text-zinc-500"/> Travel Crew</h3>
            <div className="space-y-3 mb-8">
              {trip.members?.map((memberUid) => {
                const isThisMemberAdmin = memberUid === trip.adminId;
                const isMe = memberUid === user?.uid;
                const memberName = trip.memberNames?.[memberUid] || "Unknown Traveler";

                return (
                  <div key={memberUid} className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-white/5 rounded-2xl border border-zinc-200 dark:border-white/5 transition-colors group/member hover:border-emerald-500/40">
                    <button
                      type="button"
                      onClick={() => setViewingProfile({ uid: memberUid, fallbackName: memberProfiles[memberUid]?.displayName || memberName })}
                      className="flex items-center gap-4 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="h-10 w-10 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-zinc-300 dark:border-white/10 text-zinc-900 dark:text-white font-bold flex items-center justify-center text-sm shadow-sm dark:shadow-[0_0_10px_rgba(0,0,0,0.5)] overflow-hidden shrink-0 group-hover/member:ring-2 group-hover/member:ring-emerald-500 transition-all">
                        {memberProfiles[memberUid]?.photoURL ? (
                          <img
                            src={memberProfiles[memberUid].photoURL}
                            alt={memberName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          memberName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-zinc-900 dark:text-white flex items-center tracking-tight truncate">
                          {memberProfiles[memberUid]?.displayName || memberName} {isMe && <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400 ml-2 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">You</span>}
                        </p>
                        {isThisMemberAdmin ? (
                          <p className="text-[10px] font-bold tracking-widest text-emerald-500 uppercase flex items-center mt-1"><Crown className="h-3 w-3 mr-1"/> Admin</p>
                        ) : memberProfiles[memberUid]?.tagline ? (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">{memberProfiles[memberUid].tagline}</p>
                        ) : null}
                      </div>
                    </button>
                    {isAdmin && !isMe && (
                      <button onClick={() => handleRemoveMember(memberUid, memberName)} className="text-zinc-500 hover:text-rose-500 transition-colors p-2 bg-white dark:bg-zinc-900 rounded-full opacity-100 lg:opacity-0 group-hover/member:opacity-100 shadow-sm border border-zinc-200 dark:border-white/5 hover:border-rose-500/50" title="Remove Member">
                        <UserMinus className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {isAdmin && user && !isTripExpired(trip.endDate) && (
              <TripCrewInvitePanel trip={trip} user={user} />
            )}
            {!isAdmin && (
              <button onClick={() => handleRemoveMember(user?.uid || "", "Yourself")} className="w-full flex items-center justify-center bg-transparent text-rose-500 hover:bg-rose-500 hover:text-white dark:hover:text-zinc-950 px-5 py-3 rounded-full font-bold text-sm uppercase tracking-widest transition-all border border-rose-500/30">
                <LogOut className="h-4 w-4 mr-2" /> Leave Adventure
              </button>
            )}
          </SpotlightCard>

          <div ref={checklistRef}>
          <SpotlightCard className="bg-white dark:bg-zinc-950/80 backdrop-blur-2xl rounded-[2.5rem] border border-zinc-200 dark:border-white/5 shadow-xl dark:shadow-2xl p-8 sticky top-32 transition-colors group">
            <div className="flex items-center justify-between gap-3 mb-6">
              <h3 className="text-lg font-black text-zinc-900 dark:text-white flex items-center uppercase tracking-widest"><BaggageClaim className="h-5 w-5 mr-3 text-zinc-500"/> Checklist</h3>
              <button
                type="button"
                onClick={() => setIsPackingModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95"
                title="Generate AI weather-aware packing suggestions"
              >
                <Sparkles className="h-3.5 w-3.5" /> AI Suggest
              </button>
            </div>
            
            <form onSubmit={handleAddPackingItem} className="flex gap-2 mb-6 relative">
              <input 
                type="text" 
                value={newItemName} 
                onChange={(e) => setNewItemName(e.target.value)} 
                placeholder="Add items..." 
                className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-full pl-5 pr-24 py-3 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all text-sm font-medium text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 shadow-inner" 
              />
              <button type="submit" className="absolute right-1.5 top-1.5 bottom-1.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 px-5 rounded-full text-[10px] uppercase tracking-widest font-bold hover:bg-emerald-500 dark:hover:bg-emerald-400 transition-all shadow-sm dark:shadow-[0_0_10px_rgba(255,255,255,0.2)]">
                Add
              </button>
            </form>

            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {packingItems.length === 0 ? (
                <div className="text-center py-8">
                  <div className="h-10 w-10 bg-zinc-100 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3 border border-zinc-200 dark:border-white/10"><CheckSquare className="h-4 w-4 text-zinc-400 dark:text-zinc-600"/></div>
                  <p className="text-sm font-medium text-zinc-500">Your bag is empty.</p>
                </div>
              ) : (
                packingItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between group/item p-3 bg-zinc-50 dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 rounded-2xl transition-all border border-transparent hover:border-zinc-200 dark:hover:border-white/10 cursor-pointer" onClick={() => handleTogglePackingItem(item.id, item.isChecked)}>
                    <div className="flex items-center gap-4 flex-1">
                      {item.isChecked ? (
                        <div className="h-5 w-5 rounded border-2 border-emerald-500 bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(16,185,129,0.5)]"><CheckSquare className="h-3 w-3" /></div>
                      ) : (
                        <div className="h-5 w-5 rounded border-2 border-zinc-300 dark:border-zinc-600 flex items-center justify-center shrink-0 transition-colors group-hover/item:border-zinc-500 dark:group-hover/item:border-zinc-400"></div>
                      )}
                      <span className={`text-sm font-bold transition-all ${item.isChecked ? 'line-through text-zinc-400 dark:text-zinc-500' : 'text-zinc-700 dark:text-zinc-300 group-hover/item:text-zinc-950 dark:group-hover/item:text-white'}`}>{item.name}</span>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); handleDeletePackingItem(item.id); }} className="text-zinc-400 dark:text-zinc-600 hover:text-rose-500 opacity-100 md:opacity-0 group-hover/item:opacity-100 transition-all p-2 bg-white dark:bg-zinc-900 rounded-full border border-zinc-200 dark:border-white/5 hover:border-rose-500/50" title="Delete item">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </SpotlightCard>
          </div>

        </div>
      </div>

      {isActivityModalOpen && (
        <div className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-950/90 backdrop-blur-2xl rounded-[2.5rem] p-8 md:p-10 w-full max-w-lg shadow-2xl relative transform transition-all border border-zinc-200 dark:border-white/10">
            <button onClick={() => !isSubmitting && closeActivityModal()} className="absolute top-6 right-6 text-zinc-500 hover:text-zinc-900 dark:hover:text-white bg-zinc-100 dark:bg-zinc-900 p-2.5 rounded-full transition-colors border border-zinc-200 dark:border-white/5">
              <X className="h-4 w-4" />
            </button>
            
            <div className="mb-8">
              <h2 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
                {editingActivityId ? "Update Trajectory" : "Add to Itinerary"}
              </h2>
              <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">
                {editingActivityId ? "Modify your scheduled block." : "Initialize a new schedule block."}
              </p>
            </div>

            <form onSubmit={handleSubmitActivity} className="flex flex-col gap-5">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Title / Event Name</label>
                  <input type="text" value={actTitle} onChange={(e) => setActTitle(e.target.value)} placeholder="Flight to Tokyo" className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-4 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 shadow-inner" required />
                </div>
                
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Category</label>
                  <select value={actType} onChange={(e) => setActType(e.target.value)} className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-4 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-zinc-900 dark:text-white cursor-pointer appearance-none shadow-inner">
                    <option value="flight">✈️ Flight</option>
                    <option value="hotel">🏨 Hotel</option>
                    <option value="food">🍽️ Food</option>
                    <option value="activity">🎯 Activity</option>
                  </select>
                </div>
                
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Reference / PNR</label>
                  <input type="text" value={actTrackingNum} onChange={(e) => setActTrackingNum(e.target.value.toUpperCase())} placeholder="6E 214" className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-4 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-zinc-900 dark:text-white tracking-wide uppercase placeholder-zinc-400 dark:placeholder-zinc-600 shadow-inner" />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Date</label>
                  <input type="date" value={actDate} onChange={(e) => setActDate(e.target.value)} className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-4 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-zinc-900 dark:text-white cursor-pointer dark:[color-scheme:dark] shadow-inner" required />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Time</label>
                  <input type="time" value={actTime} onChange={(e) => setActTime(e.target.value)} className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-4 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-zinc-900 dark:text-white cursor-pointer dark:[color-scheme:dark] shadow-inner" required />
                </div>

                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Location</label>
                  <div className="relative">
                    <MapPin className="absolute left-4 top-4 h-5 w-5 text-zinc-500" />
                    <input type="text" value={actLocation} onChange={(e) => setActLocation(e.target.value)} placeholder="Address or Maps link" className="w-full pl-12 pr-4 py-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-medium text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 shadow-inner" />
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Notes</label>
                  <textarea value={actNotes} onChange={(e) => setActNotes(e.target.value)} placeholder="Booking instructions, dress code, etc." rows={2} className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 p-4 rounded-xl outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-medium text-zinc-900 dark:text-white resize-none placeholder-zinc-400 dark:placeholder-zinc-600 shadow-inner" />
                </div>

                {/* Advanced Reality Check & FairTrip Constraints */}
                <div className="col-span-2 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] p-4 space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                    Reality Check &amp; FairTrip Options (Optional)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">Opens At</label>
                      <input type="text" placeholder="09:00 AM" value={actOpeningTime} onChange={(e) => setActOpeningTime(e.target.value)} className="w-full rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs" />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">Closes At</label>
                      <input type="text" placeholder="06:00 PM" value={actClosingTime} onChange={(e) => setActClosingTime(e.target.value)} className="w-full rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs" />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">Walk (min)</label>
                      <input type="number" min={0} placeholder="25" value={actWalkMins} onChange={(e) => setActWalkMins(e.target.value)} className="w-full rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs" />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">Transit (min)</label>
                      <input type="number" min={0} placeholder="35" value={actTransitMins} onChange={(e) => setActTransitMins(e.target.value)} className="w-full rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">Depends On Event</label>
                      <select value={actDependsOnId} onChange={(e) => setActDependsOnId(e.target.value)} className="w-full rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-xs">
                        <option value="">None</option>
                        {activities.filter((a) => a.id !== editingActivityId).map((a) => (
                          <option key={a.id} value={a.id}>{a.title} ({a.date} {a.time})</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs pt-2 sm:pt-4">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={actIsOptional} onChange={(e) => setActIsOptional(e.target.checked)} className="rounded text-emerald-500" />
                        Optional
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={actRequiresPermit} onChange={(e) => setActRequiresPermit(e.target.checked)} className="rounded text-emerald-500" />
                        Needs Permit
                      </label>
                      {actRequiresPermit && (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-600 dark:text-emerald-400">
                          <input type="checkbox" checked={actHasPermit} onChange={(e) => setActHasPermit(e.target.checked)} className="rounded text-emerald-500" />
                          Permit Acquired
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-6 border-t border-zinc-200 dark:border-white/5">
                <button type="button" onClick={closeActivityModal} className="px-6 py-3 text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5 border border-transparent hover:border-zinc-200 dark:hover:border-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all w-full sm:w-auto">Abort</button>
                <button type="submit" disabled={isSubmitting} className="px-8 py-3 text-white dark:text-zinc-950 bg-zinc-900 dark:bg-white hover:bg-emerald-500 dark:hover:bg-emerald-400 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all w-full sm:w-auto disabled:opacity-50 flex justify-center items-center active:scale-95 shadow-lg dark:shadow-[0_0_15px_rgba(255,255,255,0.2)]">
                  {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : (editingActivityId ? "Deploy Update" : "Deploy Event")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ""}
        message={confirmState?.message || ""}
        confirmText={confirmState?.confirmText || "Confirm"}
        cancelText="Cancel"
        variant="danger"
        isLoading={isConfirmLoading}
        onConfirm={async () => {
          if (!confirmState || isConfirmLoading) return;
          setIsConfirmLoading(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } catch (error) {
            console.error("Confirm action error:", error);
          } finally {
            setIsConfirmLoading(false);
          }
        }}
        onCancel={() => setConfirmState(null)}
      />

      <TravelerBioModal
        isOpen={Boolean(viewingProfile)}
        uid={viewingProfile?.uid || null}
        fallbackName={viewingProfile?.fallbackName}
        initialProfile={viewingProfile?.uid ? memberProfiles[viewingProfile.uid] : null}
        isSelf={viewingProfile?.uid === user?.uid}
        onClose={() => setViewingProfile(null)}
      />

      <PackingSuggestionsModal
        isOpen={isPackingModalOpen}
        tripTitle={trip.title}
        startDate={trip.startDate}
        endDate={trip.endDate}
        existingItemNames={packingItems.map((i) => i.name)}
        onAddItems={async (itemsToAdd) => {
          await Promise.all(
            itemsToAdd.map((name) =>
              addDoc(collection(db, "packingList"), {
                tripId,
                name,
                isChecked: false,
                createdAt: new Date(),
              })
            )
          );
        }}
        onClose={() => setIsPackingModalOpen(false)}
      />

      {(() => {
        if (readinessDismissed || isTripExpired(trip.endDate) || vaultDocCount === null) return null;
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const parts = (trip.startDate || "").split("-").map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return null;
        const start = new Date(parts[0], parts[1] - 1, parts[2]);
        const daysLeft = Math.round((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft > 3) return null;

        const uncheckedCount = packingItems.filter((i) => !i.isChecked).length;
        const needsPacking = packingItems.length === 0 || uncheckedCount > 0;
        const needsVault = vaultDocCount === 0;
        if (!needsPacking && !needsVault) return null;

        const dismissReadiness = () => {
          setReadinessDismissed(true);
          try {
            sessionStorage.setItem(`aero_readiness_dismissed_${tripId}`, "1");
          } catch {}
        };

        return (
          <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-[90] rounded-3xl bg-white/95 dark:bg-zinc-950/95 backdrop-blur-2xl border border-emerald-500/30 shadow-2xl p-5 animate-in slide-in-from-bottom-4 duration-300">
            <button
              type="button"
              onClick={dismissReadiness}
              aria-label="Dismiss readiness reminder"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              {daysLeft <= 0 ? "Trip In Progress" : daysLeft === 1 ? "Departing Tomorrow" : `Departing in ${daysLeft} Days`}
            </div>
            <h4 className="font-black text-base text-zinc-900 dark:text-white tracking-tight pr-6">
              Pre-Trip Readiness Check
            </h4>
            <ul className="mt-2.5 space-y-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {packingItems.length === 0 ? (
                <li>• Your packing checklist is empty.</li>
              ) : uncheckedCount > 0 ? (
                <li>• {uncheckedCount} {uncheckedCount === 1 ? "item" : "items"} left unchecked in your bag.</li>
              ) : null}
              {needsVault && <li>• No boarding passes or docs uploaded to Travel Vault yet.</li>}
            </ul>
            <div className="flex flex-wrap gap-2 mt-4">
              {needsPacking && (
                <button
                  type="button"
                  onClick={() => {
                    dismissReadiness();
                    if (packingItems.length === 0) setIsPackingModalOpen(true);
                    else checklistRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-[10px] font-black uppercase tracking-widest transition-colors"
                >
                  {packingItems.length === 0 ? "AI Pack Now" : "Check Bag"}
                </button>
              )}
              {needsVault && (
                <button
                  type="button"
                  onClick={() => {
                    dismissReadiness();
                    setActiveTab("vault");
                  }}
                  className="px-4 py-2 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-[10px] font-bold uppercase tracking-widest transition-colors"
                >
                  Open Vault
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Mobile-first Trip Bottom Navigation */}
      <nav
        aria-label="Trip workspace navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-200 dark:border-white/10 px-2 py-2 flex items-center justify-around shadow-2xl"
      >
        <button
          type="button"
          onClick={() => setActiveTab("now")}
          className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
            activeTab === "now"
              ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <Radio className="h-4 w-4" />
          <span>Now</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("itinerary")}
          className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
            activeTab === "itinerary"
              ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>Plan</span>
        </button>
        <Link
          href={`/chat/${tripId}`}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold text-zinc-500 dark:text-zinc-400 hover:text-emerald-500"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Chat</span>
        </Link>
        <button
          type="button"
          onClick={() => setActiveTab("vault")}
          className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
            activeTab === "vault"
              ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
              : "text-zinc-500 dark:text-zinc-400"
          }`}
        >
          <FolderLock className="h-4 w-4" />
          <span>Vault</span>
        </button>
        <Link
          href={`/expenses`}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold text-zinc-500 dark:text-zinc-400 hover:text-emerald-500"
        >
          <Wallet className="h-4 w-4" />
          <span>Wallet</span>
        </Link>
      </nav>

    </div>
  );
}