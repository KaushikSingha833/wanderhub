/* eslint-disable @next/next/no-img-element */
"use client";

import Sidebar from "../../components/Sidebar";
import SpotlightCard from "../../components/landing/SpotlightCard";
import AeroBrandWordmark from "../../components/AeroBrandWordmark";

import { useState, useEffect, Suspense, useMemo, useRef } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  serverTimestamp,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { sendUserNotification } from "../../lib/notifications";
import { useCurrency } from "../../lib/useCurrency";
import { uploadFileToCloudinary } from "../../lib/cloudinaryClient";
import {
  decryptHotelMessageRecord,
  E2eePublicKeyRecord,
  EncryptedChatAttachment,
  encryptHotelMessageAuto,
  ensureIdentityKeyPair,
  getOrProvisionHotelChatKey,
  IdentityKeyBundle,
  WrappedKeyPayload,
} from "../../lib/e2ee";
import E2eeModal from "../../components/E2eeModal";
import EncryptedChatAttachmentView from "../../components/EncryptedChatAttachment";
import TopBarUserPill from "../../components/TopBarUserPill";
import LiquidGlassSurface from "../../components/LiquidGlassSurface";
import SlideCommit from "../../components/SlideCommit";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";
import {
  MapPin,
  Star,
  Wifi,
  BedDouble,
  Users,
  Calendar,
  ArrowLeft,
  CheckCircle2,
  Shield,
  Loader2,
  Sparkles,
  X,
  Tv,
  Wind,
  ChevronDown,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Map as MapIcon,
  ArrowDownUp,
  PlaneTakeoff,
  CreditCard,
  Search,
  Menu,
  Phone,
  Mail,
  Building2,
  Send,
  LogOut,
  ShieldCheck,
  Clock,
  Coffee,
  Sparkle,
  Paperclip,
  Lock,
} from "lucide-react";
import Link from "next/link";

const FALLBACK_HOTEL_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80";
const FALLBACK_ROOM_IMAGE =
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=900&q=80";

const loadRazorpayScript = () => {
  return new Promise<boolean>((resolve) => {
    if (typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

interface Room {
  id: string;
  name: string;
  hotelName: string;
  city: string;
  price: number;
  imageUrl: string;
  imageUrls?: string[];
  hotelOwnerId: string;
  ownerId: string;
  maxGuests?: number;
  amenities?: string[];
  latitude?: number;
  longitude?: number;
}

interface ReviewReply {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: number;
}

interface Review {
  id: string;
  hotelName: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: Timestamp | { toMillis: () => number } | null;
  upvotedBy?: string[];
  downvotedBy?: string[];
  replies?: ReviewReply[];
}

interface TripSummary {
  id: string;
  title: string;
}

interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  e2eeVersion?: number;
  ciphertext?: string;
  iv?: string;
  senderPubKey?: JsonWebKey;
  wrappedKeys?: Record<string, WrappedKeyPayload>;
  attachment?: EncryptedChatAttachment;
  timestamp?: Timestamp | null;
}

interface RazorpayResponse {
  razorpay_payment_id: string;
}

function getAmenityIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes("wifi") || lower.includes("internet")) return <Wifi className="h-3.5 w-3.5 text-emerald-400" />;
  if (lower.includes("tv") || lower.includes("screen")) return <Tv className="h-3.5 w-3.5 text-sky-400" />;
  if (lower.includes("ac") || lower.includes("air") || lower.includes("climate")) return <Wind className="h-3.5 w-3.5 text-teal-400" />;
  if (lower.includes("breakfast") || lower.includes("coffee") || lower.includes("dining")) return <Coffee className="h-3.5 w-3.5 text-amber-400" />;
  return <Sparkle className="h-3.5 w-3.5 text-emerald-400" />;
}

function PartnerHotelContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const decodedHotelName = decodeURIComponent((params.hotelName as string) || "");

  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [checkIn, setCheckIn] = useState(searchParams.get("checkIn") || "");
  const [arrivalTime, setArrivalTime] = useState("14:00");
  const [checkOut, setCheckOut] = useState(searchParams.get("checkOut") || "");
  const [departureTime, setDepartureTime] = useState("11:00");
  const [guests, setGuests] = useState(searchParams.get("guests") || "2");

  const [sortBy, setSortBy] = useState("recommended");

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [hotelCoords, setHotelCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [hotelContact, setHotelContact] = useState<{ phone: string; email: string; uid: string } | null>(null);
  const [hotelExteriorPhotos, setHotelExteriorPhotos] = useState<string[]>([]);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [pendingChatFile, setPendingChatFile] = useState<File | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [myIdentity, setMyIdentity] = useState<IdentityKeyBundle | null>(null);
  const [hostPubKey, setHostPubKey] = useState<E2eePublicKeyRecord | null>(null);
  const [decryptedHotelMsgs, setDecryptedHotelMsgs] = useState<
    Record<string, { text: string; msgKey: CryptoKey | null; decryptFailed: boolean }>
  >({});
  const [isE2eeModalOpen, setIsE2eeModalOpen] = useState(false);
  const [keyRestoreTick, setKeyRestoreTick] = useState(0);
  const chatFileInputRef = useRef<HTMLInputElement>(null);

  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>("");

  const [reviews, setReviews] = useState<Review[]>([]);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isBookingLoading, setIsBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [paymentStep, setPaymentStep] = useState<"FORM" | "PROCESSING">("FORM");

  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryTitle, setGalleryTitle] = useState<string>("");
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);

  const [occupiedRoomIds, setOccupiedRoomIds] = useState<Set<string>>(new Set());
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);

  const { symbol, convert } = useCurrency();

  useEffect(() => {
    let unsubscribeTrips: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubscribeTrips) {
        unsubscribeTrips();
        unsubscribeTrips = null;
      }

      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
        setIsAuthLoading(false);
        void ensureIdentityKeyPair(currentUser.uid)
          .then((bundle) => setMyIdentity(bundle))
          .catch(() => {});

        const qTrips = query(
          collection(db, "trips"),
          where("members", "array-contains", currentUser.uid),
          where("status", "==", "active")
        );
        unsubscribeTrips = onSnapshot(qTrips, (snapshot) => {
          const tripsData = snapshot.docs.map((d) => ({
            id: d.id,
            title: String(d.data().title || "Untitled Trip"),
          }));
          setTrips(tripsData);
          if (tripsData.length > 0) {
            setSelectedTripId((prev) => prev || tripsData[0].id);
          }
        });
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeTrips) unsubscribeTrips();
    };
  }, [router]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const qRooms = query(collection(db, "rooms"), where("hotelName", "==", decodedHotelName));
        const snapshotRooms = await getDocs(qRooms);
        const fetchedRooms = snapshotRooms.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Room[];
        setRooms(fetchedRooms);

        const qHotel = query(
          collection(db, "users"),
          where("hotelName", "==", decodedHotelName),
          where("role", "==", "hotel_partner")
        );
        const snapshotHotel = await getDocs(qHotel);
        if (!snapshotHotel.empty) {
          const hotelData = snapshotHotel.docs[0].data();
          if (hotelData.latitude && hotelData.longitude) {
            setHotelCoords({ lat: hotelData.latitude, lng: hotelData.longitude });
          }
          setHotelContact({
            phone: hotelData.hotelPhone || "",
            email: hotelData.hotelEmail || "",
            uid: hotelData.uid || "",
          });

          const rawExterior: string[] = Array.isArray(hotelData.exteriorImageUrls)
            ? hotelData.exteriorImageUrls.filter(
                (u: unknown): u is string => typeof u === "string" && u.trim() !== ""
              )
            : [];
          if (
            rawExterior.length === 0 &&
            typeof hotelData.exteriorImageUrl === "string" &&
            hotelData.exteriorImageUrl.trim()
          ) {
            rawExterior.push(hotelData.exteriorImageUrl.trim());
          }
          setHotelExteriorPhotos(rawExterior);
        }

        const qReviews = query(collection(db, "hotelReviews"), where("hotelName", "==", decodedHotelName));
        const snapshotReviews = await getDocs(qReviews);
        const fetchedReviews = snapshotReviews.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Review[];

        fetchedReviews.sort(
          (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
        );
        setReviews(fetchedReviews);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (decodedHotelName) fetchData();
  }, [decodedHotelName]);

  useEffect(() => {
    if (!isChatOpen || !user || !hotelContact) return;

    const combinedChatId = `${user.uid}_${hotelContact.uid}`;
    const qMessages = query(
      collection(db, "hotelChats"),
      where("chatId", "==", combinedChatId),
      orderBy("timestamp", "asc")
    );

    const unsubscribeMessages = onSnapshot(qMessages, (snapshot) => {
      setChatMessages(
        snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as ChatMessage[]
      );
    });

    const unsubHostKey = onSnapshot(doc(db, "users", hotelContact.uid), (snap) => {
      const pub = snap.exists() ? (snap.data()?.e2eePublicKey as E2eePublicKeyRecord | undefined) : undefined;
      setHostPubKey(pub || null);
    });

    return () => {
      unsubscribeMessages();
      unsubHostKey();
    };
  }, [isChatOpen, user, hotelContact]);

  useEffect(() => {
    if (!user || !hotelContact || !isChatOpen) return;
    const combinedChatId = `${user.uid}_${hotelContact.uid}`;
    let active = true;
    const decryptAll = async () => {
      const hotelKey = await getOrProvisionHotelChatKey(combinedChatId);
      const out: Record<string, { text: string; msgKey: CryptoKey | null; decryptFailed: boolean }> = {};
      await Promise.all(
        chatMessages.map(async (msg) => {
          out[msg.id] = await decryptHotelMessageRecord(
            combinedChatId,
            user.uid,
            msg,
            hotelKey
          );
        })
      );
      if (active) setDecryptedHotelMsgs(out);
    };
    void decryptAll();
    return () => {
      active = false;
    };
  }, [chatMessages, user, hotelContact, isChatOpen, keyRestoreTick]);

  useEffect(() => {
    const fetchOccupiedRooms = async () => {
      if (!checkIn || !checkOut || !arrivalTime || !departureTime) {
        setOccupiedRoomIds(new Set());
        return;
      }
      setIsCheckingAvailability(true);

      try {
        const reqStart = new Date(`${checkIn}T${arrivalTime}`).getTime();
        const reqEnd = new Date(`${checkOut}T${departureTime}`).getTime();

        if (reqStart >= reqEnd) {
          setOccupiedRoomIds(new Set());
          setIsCheckingAvailability(false);
          return;
        }

        const qBookings = query(
          collection(db, "bookings"),
          where("hotelName", "==", decodedHotelName),
          where("status", "in", ["Approved", "Confirmed"])
        );

        const snapshot = await getDocs(qBookings);
        const occupied = new Set<string>();

        snapshot.docs.forEach((d) => {
          const b = d.data();
          const bStart = new Date(`${b.checkIn}T${b.arrivalTime || "14:00"}`).getTime();
          const bEnd = new Date(`${b.checkOut}T${b.departureTime || "11:00"}`).getTime();

          if (reqStart < bEnd && reqEnd > bStart) {
            occupied.add(b.roomId);
          }
        });

        setOccupiedRoomIds(occupied);
      } catch (err) {
        console.error("Error fetching occupied rooms:", err);
      } finally {
        setIsCheckingAvailability(false);
      }
    };

    fetchOccupiedRooms();
  }, [checkIn, checkOut, arrivalTime, departureTime, decodedHotelName]);

  const displayedRooms = useMemo(() => {
    const filtered = rooms.filter((room) => {
      const roomCapacity = room.maxGuests || 2;
      if (roomCapacity < Number(guests)) return false;
      if (occupiedRoomIds.has(room.id)) return false;
      return true;
    });

    if (sortBy === "price_asc") {
      filtered.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price_desc") {
      filtered.sort((a, b) => b.price - a.price);
    }

    return filtered;
  }, [rooms, guests, sortBy, occupiedRoomIds]);

  const exteriorGallery = useMemo(() => {
    return hotelExteriorPhotos.length > 0 ? hotelExteriorPhotos : [FALLBACK_HOTEL_IMAGE];
  }, [hotelExteriorPhotos]);

  const lowestRate = useMemo(() => {
    if (rooms.length === 0) return null;
    return Math.min(...rooms.map((r) => r.price));
  }, [rooms]);

  const ratingBreakdown = useMemo(() => {
    return [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => Math.round(r.rating) === star).length;
      const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
      return { star, count, pct };
    });
  }, [reviews]);

  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((acc, curr) => acc + curr.rating, 0) / reviews.length).toFixed(1)
      : "New";

  const hotelCity = rooms.length > 0 ? rooms[0].city : "Verified Destination";
  const heroImage = exteriorGallery[0] || FALLBACK_HOTEL_IMAGE;
  const secondaryPhotos = exteriorGallery.slice(1, 3);

  const hasInvalidDateRange = Boolean(
    checkIn && checkOut && new Date(`${checkOut}T${departureTime}`).getTime() <= new Date(`${checkIn}T${arrivalTime}`).getTime()
  );

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 0 ? 1 : diffDays;
  }, [checkIn, checkOut]);

  const totalPriceInBase = selectedRoom ? selectedRoom.price * nights : 0;
  const isRoomCurrentlyOccupied = selectedRoom ? occupiedRoomIds.has(selectedRoom.id) : false;

  const openGallery = (images: string[], title: string, startIndex = 0) => {
    setGalleryImages(images.length > 0 ? images : [FALLBACK_HOTEL_IMAGE]);
    setGalleryTitle(title);
    setCurrentPhotoIndex(startIndex);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/");
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please sign in to post a review.");
      return;
    }
    if (!newComment.trim()) return;

    setIsSubmittingReview(true);
    try {
      const reviewData = {
        hotelName: decodedHotelName,
        userId: user.uid,
        userName: user.displayName || "AERO Traveler",
        rating: newRating,
        comment: newComment.trim(),
        createdAt: serverTimestamp(),
        upvotedBy: [],
        downvotedBy: [],
        replies: [],
      };
      const docRef = await addDoc(collection(db, "hotelReviews"), reviewData);
      setReviews((prev) => [
        { ...reviewData, id: docRef.id, createdAt: { toMillis: () => Date.now() } },
        ...prev,
      ]);
      setNewComment("");
      setNewRating(5);
      toast.success("Review published.");
    } catch (error) {
      console.error("Error posting review:", error);
      toast.error("Failed to publish review.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent, reviewId: string) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please sign in to reply.");
      return;
    }
    if (!replyText.trim()) return;

    setIsSubmittingReply(true);
    const newReply: ReviewReply = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 7),
      userId: user.uid,
      userName: user.displayName || "AERO Traveler",
      text: replyText.trim(),
      createdAt: Date.now(),
    };

    try {
      const reviewRef = doc(db, "hotelReviews", reviewId);
      await updateDoc(reviewRef, { replies: arrayUnion(newReply) });
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId ? { ...r, replies: [...(r.replies || []), newReply] } : r
        )
      );
      setReplyText("");
      setReplyingTo(null);
      toast.success("Reply added.");
    } catch (error) {
      console.error("Error posting reply:", error);
      toast.error("Failed to post reply.");
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleVote = async (reviewId: string, type: "upvote" | "downvote") => {
    if (!user) {
      toast.error("Please sign in to vote.");
      return;
    }
    const review = reviews.find((r) => r.id === reviewId);
    if (!review) return;

    const hasUpvoted = review.upvotedBy?.includes(user.uid);
    const hasDownvoted = review.downvotedBy?.includes(user.uid);

    let newUpvotedBy = [...(review.upvotedBy || [])];
    let newDownvotedBy = [...(review.downvotedBy || [])];
    const reviewRef = doc(db, "hotelReviews", reviewId);

    try {
      if (type === "upvote") {
        if (hasUpvoted) {
          newUpvotedBy = newUpvotedBy.filter((id) => id !== user.uid);
          await updateDoc(reviewRef, { upvotedBy: arrayRemove(user.uid) });
        } else {
          newUpvotedBy.push(user.uid);
          newDownvotedBy = newDownvotedBy.filter((id) => id !== user.uid);
          await updateDoc(reviewRef, {
            upvotedBy: arrayUnion(user.uid),
            downvotedBy: arrayRemove(user.uid),
          });
        }
      } else {
        if (hasDownvoted) {
          newDownvotedBy = newDownvotedBy.filter((id) => id !== user.uid);
          await updateDoc(reviewRef, { downvotedBy: arrayRemove(user.uid) });
        } else {
          newDownvotedBy.push(user.uid);
          newUpvotedBy = newUpvotedBy.filter((id) => id !== user.uid);
          await updateDoc(reviewRef, {
            downvotedBy: arrayUnion(user.uid),
            upvotedBy: arrayRemove(user.uid),
          });
        }
      }
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, upvotedBy: newUpvotedBy, downvotedBy: newDownvotedBy }
            : r
        )
      );
    } catch (error) {
      console.error("Error updating vote:", error);
    }
  };

  const processFinalBooking = async (transactionId: string) => {
    if (!user || !selectedRoom) return;
    setIsBookingLoading(true);

    try {
      await addDoc(collection(db, "bookings"), {
        hotelName: selectedRoom.hotelName || decodedHotelName || "Unknown Hotel",
        roomId: selectedRoom.id || "Unknown Room ID",
        roomName: selectedRoom.name || "Standard Room",
        partnerId: selectedRoom.hotelOwnerId || "UNKNOWN_PARTNER",
        customerId: user.uid,
        customerName: user.displayName || "Traveler",
        customerEmail: user.email || "",
        checkIn: checkIn || "",
        checkOut: checkOut || "",
        arrivalTime: arrivalTime || "14:00",
        departureTime: departureTime || "11:00",
        guests: Number(guests) || 2,
        totalPriceBase: totalPriceInBase || 0,
        status: "Confirmed",
        transactionId: transactionId,
        createdAt: new Date(),
      });

      if (selectedTripId) {
        await addDoc(collection(db, "activities"), {
          tripId: selectedTripId,
          title: `Check-in at ${selectedRoom.hotelName}`,
          type: "hotel",
          date: checkIn,
          time: arrivalTime,
          location: hotelCity,
          notes: `Room: ${selectedRoom.name} | Guests: ${guests} | Arrival: ${arrivalTime} | Departure: ${departureTime}`,
          trackingNumber: transactionId.substring(4, 12).toUpperCase(),
        });
      }

      if (selectedRoom.hotelOwnerId && selectedRoom.hotelOwnerId !== user.uid) {
        void sendUserNotification(selectedRoom.hotelOwnerId, {
          title: `New Booking: ${selectedRoom.hotelName || decodedHotelName}`,
          message: `${user.displayName || "Traveler"} booked ${selectedRoom.name} (${checkIn} to ${checkOut}).`,
          type: "booking",
          link: "/partner/dashboard",
        });
      }

      setBookingSuccess(true);
      toast.success("Reservation confirmed!");
      setTimeout(() => {
        setSelectedRoom(null);
        setBookingSuccess(false);
        setPaymentStep("FORM");
        router.push("/itineraries");
      }, 2600);
    } catch (error) {
      console.error("Booking failed:", error);
      toast.error("Booking failed. Please try again.");
      setPaymentStep("FORM");
    } finally {
      setIsBookingLoading(false);
    }
  };

  const handleInitiatePayment = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user) {
      toast.error("Please log in to book.");
      router.push("/");
      throw new Error("Please log in to book.");
    }
    if (!selectedRoom || !checkIn || !checkOut || !arrivalTime || !departureTime) {
      toast.error("Please select check-in and check-out dates.");
      throw new Error("Missing dates.");
    }
    if (hasInvalidDateRange) {
      toast.error("Check-out must be after check-in.");
      throw new Error("Invalid dates.");
    }
    if (isRoomCurrentlyOccupied) {
      toast.error("This room is occupied for the selected schedule.");
      throw new Error("Room occupied.");
    }
    if (trips.length > 0 && !selectedTripId) {
      toast.error("Please attach a trip itinerary.");
      throw new Error("Missing trip.");
    }

    const isScriptLoaded = await loadRazorpayScript();
    if (!isScriptLoaded) {
      toast.error("Razorpay SDK failed to load. Check your connection.");
      throw new Error("Razorpay SDK failed to load.");
    }

    setIsBookingLoading(true);
    const finalAmountINR = convert(selectedRoom.price) * nights;
    const amountInPaise = Math.round(finalAmountINR * 100);

    try {
      const orderRes = await fetch("/api/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amountInPaise }),
      });
      const orderData = await orderRes.json();

      if (orderData.error) throw new Error(orderData.error);

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_test_SZpnRvlSEBfADP",
        amount: amountInPaise.toString(),
        currency: "INR",
        name: "AERO Hotels",
        description: `${selectedRoom.hotelName} - ${nights} Night(s)`,
        image: "https://cdn-icons-png.flaticon.com/512/3125/3125713.png",
        order_id: orderData.id,
        handler: async function (response: RazorpayResponse) {
          setPaymentStep("PROCESSING");
          await processFinalBooking(response.razorpay_payment_id);
        },
        prefill: {
          name: user.displayName || "Traveler",
          email: user.email || "",
          contact: "9999999999",
        },
        theme: { color: "#10b981" },
      };

      const RazorpayCtor = (
        window as unknown as {
          Razorpay: new (opts: typeof options) => { open: () => void };
        }
      ).Razorpay;
      const paymentObject = new RazorpayCtor(options);
      paymentObject.open();
    } catch (err) {
      console.error(err);
      toast.error("Payment initialization failed.");
      throw err;
    } finally {
      setIsBookingLoading(false);
    }
  };

  const handleSendHotelMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!chatInput.trim() && !pendingChatFile) || !user || !hotelContact || isSendingChat) return;

    const combinedChatId = `${user.uid}_${hotelContact.uid}`;
    const rawText = chatInput.trim();
    const fileToUpload = pendingChatFile;
    setIsSendingChat(true);

    try {
      const { fields, preparedFile } = await encryptHotelMessageAuto({
        chatId: combinedChatId,
        myUid: user.uid,
        myIdentity,
        recipientUid: hotelContact.uid,
        recipientPubKey: hostPubKey,
        text: rawText,
        file: fileToUpload,
      });

      let attachment: EncryptedChatAttachment | undefined;
      if (preparedFile && fileToUpload) {
        const uploaded = await uploadFileToCloudinary(
          preparedFile.encryptedFile,
          `aero-travel/hotel-chats/${combinedChatId}`
        );
        attachment = {
          url: uploaded.url,
          publicId: uploaded.publicId,
          resourceType: uploaded.resourceType,
          bytes: fileToUpload.size,
          encrypted: true,
          fileIv: preparedFile.fileIv,
          encMeta: preparedFile.encMeta,
        };
      }

      await addDoc(collection(db, "hotelChats"), {
        chatId: combinedChatId,
        hotelId: hotelContact.uid,
        hotelName: decodedHotelName,
        customerId: user.uid,
        customerName: user.displayName || "Guest",
        senderId: user.uid,
        text: "",
        ...fields,
        ...(attachment ? { attachment } : {}),
        timestamp: serverTimestamp(),
      });
      if (hotelContact.uid !== user.uid) {
        void sendUserNotification(hotelContact.uid, {
          title: `Concierge Chat: ${user.displayName || "Guest"}`,
          message: fileToUpload
            ? `Sent an encrypted attachment regarding ${decodedHotelName}.`
            : `Sent an encrypted message regarding ${decodedHotelName}.`,
          type: "hotel_chat",
          link: "/partner/dashboard",
        });
      }
      setChatInput("");
      setPendingChatFile(null);
    } catch (error) {
      console.error("Error sending chat:", error);
      toast.error("Message could not be sent.");
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleNextPhoto = () => {
    if (galleryImages.length === 0) return;
    setCurrentPhotoIndex((prev) => (prev === galleryImages.length - 1 ? 0 : prev + 1));
  };

  const handlePrevPhoto = () => {
    if (galleryImages.length === 0) return;
    setCurrentPhotoIndex((prev) => (prev === 0 ? galleryImages.length - 1 : prev - 1));
  };

  if (isAuthLoading || isLoading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#FDFDFD] dark:bg-[#05070A] gap-4">
        <div className="h-12 w-12 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 dark:border-t-emerald-400 animate-spin" />
        <p className="text-xs font-mono uppercase tracking-widest text-zinc-500">
          Loading Property Dossier
        </p>
      </div>
    );
  }

  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.displayName || user?.email?.charAt(0).toUpperCase() || "T"
  )}&background=10b981&color=fff&length=1`;

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-[#05070A] font-sans text-zinc-900 dark:text-white overflow-hidden selection:bg-emerald-500/30 selection:text-emerald-900 dark:selection:text-emerald-200 transition-colors">
      <Sidebar isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <div className="pointer-events-none absolute top-[-12%] right-[-8%] w-[560px] h-[560px] bg-emerald-500/10 rounded-full blur-[150px]" />

        {/* MOBILE TOP BAR */}
        <div className="md:hidden h-16 bg-white/85 dark:bg-[#080B10]/85 backdrop-blur-2xl border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between px-4 shrink-0 z-40 sticky top-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center shadow-sm">
              <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-900" />
            </div>
            <AeroBrandWordmark className="h-[18px] w-auto text-zinc-900 dark:text-white" />
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/hotels"
              className="p-1.5 text-zinc-500 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 rounded-full transition-colors"
            >
              <Search className="h-4 w-4" />
            </Link>
            <TopBarUserPill compact onLogout={handleLogout} />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-full transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* DESKTOP TOP BAR */}
        <header className="hidden md:flex h-20 bg-white/85 dark:bg-[#070A0F]/85 backdrop-blur-2xl border-b border-zinc-200/80 dark:border-white/10 items-center justify-between px-10 z-40 shrink-0 sticky top-0">
          <div className="flex items-center gap-4">
            <Link
              href="/hotels"
              className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.06] hover:bg-zinc-100 dark:hover:bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white transition-all"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Back to Stays
            </Link>
            <div className="h-5 w-px bg-zinc-300/60 dark:bg-white/15" />
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">PARTNER</span>
              <span>/</span>
              <span className="text-zinc-900 dark:text-white font-semibold truncate max-w-[260px]">
                {decodedHotelName}
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-3 px-2.5 py-2 rounded-full">
            <LiquidGlassSurface borderRadius={999} blur={11} distortionScale={-120} className="!absolute inset-0 h-full w-full pointer-events-none" />
            {lowestRate !== null && (
              <div className="relative z-10 hidden lg:flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-50/80 dark:bg-emerald-500/15 px-4 py-1.5 text-xs">
                <span className="text-zinc-600 dark:text-zinc-300">From</span>
                <span className="font-black text-emerald-700 dark:text-emerald-400 font-mono">
                  {symbol}
                  {convert(lowestRate).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
                <span className="text-zinc-500 dark:text-zinc-400">/ night</span>
              </div>
            )}
            <div className="relative z-10">
              <TopBarUserPill embedded onLogout={handleLogout} />
            </div>
          </div>
        </header>

        {/* MAIN SCROLLABLE CONTENT */}
        <main className="flex-1 overflow-y-auto custom-scrollbar relative z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-8 md:py-10 pb-24 space-y-10">
            {/* ==========================================
                BENTO HERO & GALLERY MOSAIC
            ========================================== */}
            <section className="space-y-6">
              {/* Property Title & Badges */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold uppercase tracking-widest">
                      <Sparkles className="h-3 w-3" /> Verified Partner · 0% Fee
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/15 text-zinc-900 dark:text-white text-xs font-bold">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {averageRating}
                      <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                        ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 text-xs font-semibold capitalize">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      {hotelCity}
                    </span>
                  </div>

                  <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-zinc-900 dark:text-white tracking-tighter leading-[1.02]">
                    {decodedHotelName}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {hotelCoords && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${hotelCoords.lat},${hotelCoords.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-zinc-100 dark:hover:bg-white/10 px-5 py-3 text-xs font-bold uppercase tracking-widest text-zinc-900 dark:text-white transition-all"
                    >
                      <MapIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> View on Map
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      openGallery(exteriorGallery, `${decodedHotelName} · Exterior`, 0)
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-emerald-500 dark:hover:bg-emerald-400 px-5 py-3 text-xs font-bold uppercase tracking-widest transition-all shadow-lg cursor-pointer"
                  >
                    <ImageIcon className="h-4 w-4" /> Explore Exterior ({exteriorGallery.length})
                  </button>
                </div>
              </div>

              {/* Photo Mosaic */}
              <div
                className={`grid gap-3 md:gap-4 rounded-[2rem] overflow-hidden border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#090D14] p-2 shadow-sm dark:shadow-none ${
                  secondaryPhotos.length > 0 ? "grid-cols-1 md:grid-cols-12" : "grid-cols-1"
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    openGallery(exteriorGallery, `${decodedHotelName} · Exterior`, 0)
                  }
                  className={`relative overflow-hidden rounded-[1.5rem] group cursor-pointer ${
                    secondaryPhotos.length > 0
                      ? "md:col-span-8 h-[280px] sm:h-[360px] md:h-[420px]"
                      : "h-[300px] sm:h-[380px] md:h-[440px]"
                  }`}
                >
                  <img
                    src={heroImage}
                    alt={`${decodedHotelName} exterior`}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_HOTEL_IMAGE;
                    }}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-zinc-950/75 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    {hotelExteriorPhotos.length > 0
                      ? "Verified Property Exterior"
                      : "Exterior Showcase"}
                  </div>
                </button>

                {secondaryPhotos.length > 0 && (
                  <div
                    className={`hidden md:grid md:col-span-4 gap-3 md:gap-4 h-[420px] ${
                      secondaryPhotos.length === 1 ? "grid-rows-1" : "grid-rows-2"
                    }`}
                  >
                    {secondaryPhotos.map((photoUrl, idx) => (
                      <button
                        key={photoUrl + idx}
                        type="button"
                        onClick={() =>
                          openGallery(exteriorGallery, `${decodedHotelName} · Exterior`, idx + 1)
                        }
                        className="relative overflow-hidden rounded-[1.5rem] group cursor-pointer"
                      >
                        <img
                          src={photoUrl}
                          alt={`${decodedHotelName} exterior view ${idx + 2}`}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_HOTEL_IMAGE;
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        <div className="absolute inset-0 bg-black/15 group-hover:bg-black/0 transition-colors" />
                        {idx === secondaryPhotos.length - 1 && exteriorGallery.length > 3 && (
                          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center">
                            <span className="rounded-full bg-white/15 border border-white/25 px-4 py-2 text-xs font-bold text-white">
                              +{exteriorGallery.length - 3} More Exterior Photos
                            </span>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* ==========================================
                PROPERTY CONCIERGE & HIGHLIGHTS BAR
            ========================================== */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 rounded-[1.75rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] p-6 md:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-sm dark:shadow-none">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-14 w-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 shadow-sm dark:shadow-[0_0_24px_rgba(16,185,129,0.15)]">
                    <Building2 className="h-7 w-7" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg md:text-xl font-black text-zinc-900 dark:text-white tracking-tight">
                        Property Concierge
                      </h2>
                      <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Verified Host
                      </span>
                    </div>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 truncate">
                      {hotelContact?.email || "Direct messaging and support available"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {hotelContact?.phone && (
                    <a
                      href={`tel:${hotelContact.phone}`}
                      className="px-4 py-3 rounded-full border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/10 text-xs font-bold uppercase tracking-widest text-zinc-900 dark:text-white transition-colors inline-flex items-center gap-2"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Call
                    </a>
                  )}
                  {hotelContact?.email && (
                    <a
                      href={`mailto:${hotelContact.email}`}
                      className="px-4 py-3 rounded-full border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] hover:bg-zinc-100 dark:hover:bg-white/10 text-xs font-bold uppercase tracking-widest text-zinc-900 dark:text-white transition-colors inline-flex items-center gap-2"
                    >
                      <Mail className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" /> Email
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        toast.error("Please sign in to chat with the host.");
                        return;
                      }
                      if (!hotelContact?.uid) {
                        toast.error("Host chat is currently unavailable.");
                        return;
                      }
                      setIsChatOpen(true);
                    }}
                    className="px-5 py-3 rounded-full bg-emerald-500 dark:bg-emerald-400 hover:bg-emerald-600 dark:hover:bg-emerald-300 text-white dark:text-zinc-950 text-xs font-extrabold uppercase tracking-widest transition-all shadow-[0_0_24px_rgba(16,185,129,0.25)] inline-flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Live Chat
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 rounded-[1.75rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] p-6 grid grid-cols-3 gap-3 text-center shadow-sm dark:shadow-none">
                <div className="rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/5 p-3 flex flex-col items-center justify-center">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mb-1.5" />
                  <p className="text-xs font-bold text-zinc-900 dark:text-white">0% Fee</p>
                  <p className="text-[10px] text-zinc-500">No OTA Markup</p>
                </div>
                <div className="rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/5 p-3 flex flex-col items-center justify-center">
                  <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400 mb-1.5" />
                  <p className="text-xs font-bold text-zinc-900 dark:text-white">Instant</p>
                  <p className="text-[10px] text-zinc-500">Live Room Lock</p>
                </div>
                <div className="rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/5 p-3 flex flex-col items-center justify-center">
                  <Calendar className="h-4 w-4 text-amber-600 dark:text-amber-400 mb-1.5" />
                  <p className="text-xs font-bold text-zinc-900 dark:text-white">Auto-Sync</p>
                  <p className="text-[10px] text-zinc-500">Adds to Trip</p>
                </div>
              </div>
            </section>

            {/* ==========================================
                INLINE AVAILABILITY CONTROLS + ROOMS
            ========================================== */}
            <section className="space-y-6">
              <div className="rounded-[1.75rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] p-5 md:p-6 space-y-5 shadow-sm dark:shadow-none">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl md:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
                      Available Rooms
                    </h2>
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1">
                      {displayedRooms.length} {displayedRooms.length === 1 ? "room" : "rooms"} available
                      {checkIn && checkOut ? ` · ${nights} night${nights > 1 ? "s" : ""}` : ""} ·{" "}
                      {guests} {Number(guests) === 1 ? "guest" : "guests"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {isCheckingAvailability && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-3 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        <Loader2 className="h-3 w-3 animate-spin" /> Checking live inventory
                      </span>
                    )}
                    <div className="relative">
                      <ArrowDownUp className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400 pointer-events-none" />
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="pl-9 pr-8 py-2.5 bg-zinc-50 dark:bg-black/60 border border-zinc-200 dark:border-white/10 hover:border-zinc-300 dark:hover:border-white/25 rounded-full text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500 cursor-pointer appearance-none transition-all"
                      >
                        <option value="recommended" className="bg-white dark:bg-zinc-950">Recommended</option>
                        <option value="price_asc" className="bg-white dark:bg-zinc-950">Price: Low to High</option>
                        <option value="price_desc" className="bg-white dark:bg-zinc-950">Price: High to Low</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Inline Stay Dates & Guest Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-zinc-200 dark:border-white/10">
                  <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/45 px-3.5 py-2.5">
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Check-In Date
                    </label>
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full bg-transparent text-sm font-semibold text-zinc-900 dark:text-white outline-none cursor-pointer dark:[color-scheme:dark]"
                    />
                  </div>
                  <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/45 px-3.5 py-2.5">
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Check-Out Date
                    </label>
                    <input
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full bg-transparent text-sm font-semibold text-zinc-900 dark:text-white outline-none cursor-pointer dark:[color-scheme:dark]"
                    />
                  </div>
                  <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/45 px-3.5 py-2.5 relative">
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Guests
                    </label>
                    <select
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      className="w-full bg-transparent text-sm font-semibold text-zinc-900 dark:text-white outline-none cursor-pointer appearance-none pr-6"
                    >
                      <option value="1" className="bg-white dark:bg-zinc-950">1 Guest</option>
                      <option value="2" className="bg-white dark:bg-zinc-950">2 Guests</option>
                      <option value="3" className="bg-white dark:bg-zinc-950">3 Guests</option>
                      <option value="4" className="bg-white dark:bg-zinc-950">4 Guests</option>
                      <option value="6" className="bg-white dark:bg-zinc-950">6 Guests</option>
                    </select>
                    <ChevronDown className="absolute right-3.5 bottom-3 h-4 w-4 text-zinc-400 pointer-events-none" />
                  </div>
                </div>

                {hasInvalidDateRange && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Check-out date should be after check-in date for accurate pricing and availability.
                  </div>
                )}
              </div>

              {displayedRooms.length === 0 ? (
                <div className="rounded-[2rem] p-14 text-center border border-dashed border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-[#090D14]">
                  <div className="h-14 w-14 bg-white dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-zinc-200 dark:border-white/10 shadow-sm dark:shadow-none">
                    <BedDouble className="h-7 w-7 text-zinc-400" />
                  </div>
                  <p className="text-zinc-900 dark:text-white font-bold text-xl mb-2 tracking-tight">
                    No matching rooms for {guests} guests on these dates.
                  </p>
                  <p className="text-zinc-500 dark:text-zinc-400 text-sm max-w-md mx-auto mb-6">
                    Rooms may be reserved for those dates or sized for fewer guests. Adjust the dates or guest selector above to view more inventory.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckIn("");
                      setCheckOut("");
                      setGuests("1");
                    }}
                    className="rounded-full bg-zinc-900 dark:bg-white/10 hover:bg-zinc-800 dark:hover:bg-white/20 border border-zinc-900 dark:border-white/15 px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white transition-colors cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayedRooms.map((room) => {
                    const roomAmenities =
                      room.amenities && room.amenities.length > 0
                        ? room.amenities.slice(0, 4)
                        : ["Free WiFi", "Smart TV", "Climate Control"];
                    const roomPhotos =
                      room.imageUrls && room.imageUrls.length > 0
                        ? room.imageUrls
                        : [room.imageUrl || FALLBACK_ROOM_IMAGE];
                    const convertedNightly = convert(room.price);
                    const stayEstimate = convertedNightly * nights;

                    return (
                      <SpotlightCard
                        key={room.id}
                        className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] overflow-hidden flex flex-col group hover:border-emerald-500/35 transition-all duration-300 shadow-lg dark:shadow-none"
                      >
                        <div className="h-56 relative overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                          <img
                            src={roomPhotos[0] || FALLBACK_ROOM_IMAGE}
                            alt={room.name}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = FALLBACK_ROOM_IMAGE;
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-white via-black/15 dark:from-[#0A0E14] dark:via-black/20 to-transparent" />

                          <div className="absolute top-3.5 left-3.5 bg-zinc-950/75 backdrop-blur-md px-3 py-1.5 rounded-full text-[11px] font-semibold text-white flex items-center gap-1.5 border border-white/15">
                            <Users className="h-3.5 w-3.5 text-emerald-400" />
                            Up to {room.maxGuests || 2} Guests
                          </div>

                          {roomPhotos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => openGallery(roomPhotos, room.name, 0)}
                              className="absolute bottom-3.5 right-3.5 bg-zinc-950/80 hover:bg-zinc-900 backdrop-blur-md text-white text-[11px] font-semibold px-3 py-1.5 rounded-full flex items-center gap-1.5 border border-white/15 cursor-pointer transition-colors"
                            >
                              <ImageIcon className="h-3 w-3 text-emerald-400" />
                              {roomPhotos.length} Photos
                            </button>
                          )}
                        </div>

                        <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                          <div>
                            <h3 className="font-black text-2xl text-zinc-900 dark:text-white tracking-tight mb-4">
                              {room.name}
                            </h3>

                            <div className="flex flex-wrap gap-2">
                              {roomAmenities.map((amenity) => (
                                <span
                                  key={amenity}
                                  className="bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 text-[11px] font-medium px-3 py-1.5 rounded-full inline-flex items-center gap-1.5"
                                >
                                  {getAmenityIcon(amenity)}
                                  {amenity}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="pt-5 border-t border-zinc-200 dark:border-white/10 space-y-4">
                            <div className="flex items-end justify-between gap-3">
                              <div>
                                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                                  Direct Partner Rate
                                </p>
                                <p className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight font-mono mt-0.5">
                                  {symbol}
                                  {convertedNightly.toLocaleString(undefined, {
                                    maximumFractionDigits: 0,
                                  })}
                                  <span className="text-xs font-sans font-medium text-zinc-500 dark:text-zinc-400 ml-1">
                                    / night
                                  </span>
                                </p>
                                {checkIn && checkOut && !hasInvalidDateRange && (
                                  <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                                    {symbol}
                                    {stayEstimate.toLocaleString(undefined, {
                                      maximumFractionDigits: 0,
                                    })}{" "}
                                    for {nights} night{nights > 1 ? "s" : ""}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  if (!user) {
                                    toast.error("Please log in to book.");
                                    router.push("/");
                                    return;
                                  }
                                  setSelectedRoom(room);
                                  setPaymentStep("FORM");
                                }}
                                className="bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-emerald-500 dark:hover:bg-emerald-400 px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-widest transition-all shadow-lg active:scale-95 cursor-pointer shrink-0"
                              >
                                Reserve
                              </button>
                            </div>

                            {roomPhotos.length > 1 && (
                              <button
                                type="button"
                                onClick={() => openGallery(roomPhotos, room.name, 0)}
                                className="w-full py-2.5 rounded-full border border-zinc-200 dark:border-white/10 hover:border-zinc-300 dark:hover:border-white/20 hover:bg-zinc-50 dark:hover:bg-white/5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <ImageIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> View Room Gallery
                              </button>
                            )}
                          </div>
                        </div>
                      </SpotlightCard>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ==========================================
                GUEST REVIEWS & RATING BREAKDOWN
            ========================================== */}
            <section className="border-t border-zinc-200 dark:border-white/10 pt-12 space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400 mb-2">
                    Verified Feedback
                  </p>
                  <h2 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
                    Guest Reviews
                    <span className="bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 text-xs font-mono font-bold px-3 py-1 rounded-full">
                      {reviews.length}
                    </span>
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                {/* Left Column: Rating Distribution + Review Composer */}
                <div className="xl:col-span-4 space-y-6 xl:sticky xl:top-28">
                  <div className="rounded-[1.75rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] p-6 space-y-4 shadow-sm dark:shadow-none">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-4xl font-black text-zinc-900 dark:text-white font-mono">{averageRating}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                          Based on {reviews.length} verified{" "}
                          {reviews.length === 1 ? "stay" : "stays"}
                        </p>
                      </div>
                      <div className="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                        <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-white/10">
                      {ratingBreakdown.map((row) => (
                        <div key={row.star} className="flex items-center gap-3 text-xs">
                          <span className="w-6 font-mono text-zinc-500 dark:text-zinc-400">{row.star}★</span>
                          <div className="flex-1 h-1.5 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-400"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                          <span className="w-8 text-right font-mono text-zinc-500">{row.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[1.75rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] p-6 md:p-7 shadow-sm dark:shadow-none">
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight mb-1">
                      Write a Review
                    </h3>
                    <p className="text-zinc-500 dark:text-zinc-400 text-xs mb-6">
                      Share your stay experience at {decodedHotelName}.
                    </p>

                    {!user ? (
                      <div className="bg-zinc-50 dark:bg-black/50 p-5 rounded-2xl text-center border border-zinc-200 dark:border-white/10">
                        <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-4">
                          Sign in to publish a verified review.
                        </p>
                        <button
                          type="button"
                          onClick={() => router.push("/")}
                          className="w-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-bold py-3 rounded-full text-xs uppercase tracking-widest cursor-pointer"
                        >
                          Sign In
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitReview} className="space-y-5">
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2.5">
                            Overall Rating
                          </label>
                          <div className="flex gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setNewRating(star)}
                                className="transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                              >
                                <Star
                                  className={`h-7 w-7 ${
                                    star <= newRating
                                      ? "fill-amber-400 text-amber-400"
                                      : "fill-zinc-100 dark:fill-zinc-900 text-zinc-300 dark:text-zinc-700"
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">
                            Your Experience
                          </label>
                          <textarea
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            placeholder="How were the rooms, hospitality, and location?"
                            required
                            rows={4}
                            className="w-full bg-zinc-50 dark:bg-black/50 border border-zinc-200 dark:border-white/10 rounded-2xl p-4 outline-none text-sm text-zinc-900 dark:text-white resize-none focus:border-emerald-500 transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-600"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={isSubmittingReview || !newComment.trim()}
                          className="w-full bg-emerald-500 dark:bg-emerald-400 hover:bg-emerald-600 dark:hover:bg-emerald-300 text-white dark:text-zinc-950 font-extrabold text-xs uppercase tracking-widest py-3.5 rounded-full transition-all disabled:opacity-50 flex justify-center items-center cursor-pointer active:scale-95"
                        >
                          {isSubmittingReview ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            "Post Review"
                          )}
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Right Column: Review Feed */}
                <div className="xl:col-span-8">
                  {reviews.length === 0 ? (
                    <div className="text-center py-20 rounded-[2rem] border border-dashed border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-[#090D14]">
                      <Star className="h-10 w-10 text-zinc-400 dark:text-zinc-600 mx-auto mb-3" />
                      <h4 className="text-xl font-bold text-zinc-900 dark:text-white tracking-tight mb-1">
                        No reviews yet
                      </h4>
                      <p className="text-zinc-500 dark:text-zinc-400 text-sm">
                        Be the first traveler to share feedback for {decodedHotelName}.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {reviews.map((review) => {
                        const upvotes = review.upvotedBy?.length || 0;
                        const downvotes = review.downvotedBy?.length || 0;
                        const hasUpvoted = Boolean(user && review.upvotedBy?.includes(user.uid));
                        const hasDownvoted = Boolean(user && review.downvotedBy?.includes(user.uid));

                        return (
                          <div
                            key={review.id}
                            className="rounded-[1.75rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0A0E14] p-6 md:p-7 hover:border-zinc-300 dark:hover:border-white/20 transition-colors shadow-sm dark:shadow-none"
                          >
                            <div className="flex justify-between items-start gap-4 mb-4">
                              <div className="flex items-center gap-3.5">
                                <div className="h-11 w-11 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-bold text-base">
                                  {review.userName.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-bold text-zinc-900 dark:text-white tracking-tight">
                                    {review.userName}
                                  </p>
                                  <p className="text-[11px] font-mono text-zinc-500">
                                    {review.createdAt?.toMillis
                                      ? new Date(review.createdAt.toMillis()).toLocaleDateString(
                                          "en-US",
                                          { year: "numeric", month: "short", day: "numeric" }
                                        )
                                      : "Just now"}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 bg-zinc-50 dark:bg-black/50 px-3 py-1.5 rounded-full border border-zinc-200 dark:border-white/10">
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`h-3.5 w-3.5 ${
                                      i < review.rating
                                        ? "fill-amber-400 text-amber-400"
                                        : "fill-transparent text-zinc-300 dark:text-zinc-700"
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>

                            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed text-sm md:text-base md:pl-14">
                              {review.comment}
                            </p>

                            <div className="md:pl-14 mt-5 flex flex-wrap items-center gap-5 pt-4 border-t border-zinc-100 dark:border-white/10">
                              <div className="flex items-center gap-4">
                                <button
                                  type="button"
                                  onClick={() => handleVote(review.id, "upvote")}
                                  className={`flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    hasUpvoted ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                  }`}
                                >
                                  <ThumbsUp className={`h-3.5 w-3.5 ${hasUpvoted ? "fill-current" : ""}`} />
                                  {upvotes > 0 && <span>{upvotes}</span>}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleVote(review.id, "downvote")}
                                  className={`flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    hasDownvoted ? "text-rose-600 dark:text-rose-400" : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                  }`}
                                >
                                  <ThumbsDown className={`h-3.5 w-3.5 ${hasDownvoted ? "fill-current" : ""}`} />
                                  {downvotes > 0 && <span>{downvotes}</span>}
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setReplyingTo(replyingTo === review.id ? null : review.id)
                                }
                                className={`flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                  replyingTo === review.id
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                }`}
                              >
                                <MessageSquare className="h-3.5 w-3.5" /> Reply
                              </button>
                            </div>

                            {replyingTo === review.id && (
                              <form
                                onSubmit={(e) => handleSubmitReply(e, review.id)}
                                className="md:ml-14 mt-4 flex gap-2.5"
                              >
                                <input
                                  type="text"
                                  value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                  placeholder="Write a reply..."
                                  className="flex-1 bg-zinc-50 dark:bg-black/60 border border-zinc-200 dark:border-white/15 rounded-full px-4 py-2.5 text-sm outline-none focus:border-emerald-500 text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                                  required
                                />
                                <button
                                  type="submit"
                                  disabled={isSubmittingReply}
                                  className="bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-emerald-500 dark:hover:bg-emerald-400 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-widest transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  {isSubmittingReply ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    "Post"
                                  )}
                                </button>
                              </form>
                            )}

                            {review.replies && review.replies.length > 0 && (
                              <div className="md:ml-14 mt-4 space-y-3">
                                {review.replies.map((reply) => (
                                  <div
                                    key={reply.id}
                                    className="bg-zinc-50 dark:bg-black/45 p-4 rounded-2xl border border-zinc-200 dark:border-white/10"
                                  >
                                    <div className="flex items-center justify-between mb-1.5">
                                      <div className="flex items-center gap-2.5">
                                        <div className="h-7 w-7 bg-zinc-200 dark:bg-white/10 rounded-full flex items-center justify-center text-zinc-900 dark:text-white font-bold text-[10px]">
                                          {reply.userName.charAt(0).toUpperCase()}
                                        </div>
                                        <p className="font-bold text-xs text-zinc-900 dark:text-white">
                                          {reply.userName}
                                        </p>
                                      </div>
                                      <span className="text-[10px] font-mono text-zinc-500">
                                        {new Date(reply.createdAt).toLocaleDateString("en-US", {
                                          month: "short",
                                          day: "numeric",
                                        })}
                                      </span>
                                    </div>
                                    <p className="text-sm text-zinc-700 dark:text-zinc-300 pl-9 leading-relaxed">
                                      {reply.text}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* ==========================================
          GALLERY LIGHTBOX MODAL
      ========================================== */}
      <AnimatePresence>
        {galleryImages.length > 0 && galleryTitle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center z-[100]"
          >
            <div className="w-full p-6 md:px-10 flex justify-between items-center z-10 border-b border-white/10">
              <div>
                <h3 className="font-black text-xl md:text-2xl text-white tracking-tight">
                  {galleryTitle}
                </h3>
                <p className="text-zinc-400 text-xs font-mono mt-0.5">
                  Photo {currentPhotoIndex + 1} of {galleryImages.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGalleryImages([]);
                  setGalleryTitle("");
                }}
                className="text-zinc-400 hover:text-white bg-white/10 hover:bg-white/20 p-2.5 rounded-full transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative w-full max-w-6xl px-4 md:px-16 flex items-center justify-center flex-1 py-6">
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  onClick={handlePrevPhoto}
                  className="absolute left-4 md:left-8 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full backdrop-blur-md transition-all border border-white/15 cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}
              <img
                src={galleryImages[currentPhotoIndex] || FALLBACK_HOTEL_IMAGE}
                alt={`Gallery item ${currentPhotoIndex + 1}`}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = FALLBACK_HOTEL_IMAGE;
                }}
                className="max-h-[68vh] w-auto object-contain rounded-3xl shadow-2xl border border-white/10"
              />
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  onClick={handleNextPhoto}
                  className="absolute right-4 md:right-8 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full backdrop-blur-md transition-all border border-white/15 cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>

            <div className="h-24 w-full bg-black/70 px-6 py-4 flex justify-center gap-3 overflow-x-auto border-t border-white/10">
              {galleryImages.map((url, idx) => (
                <button
                  key={url + idx}
                  type="button"
                  onClick={() => setCurrentPhotoIndex(idx)}
                  className={`h-full w-24 shrink-0 rounded-xl overflow-hidden transition-all border-2 cursor-pointer ${
                    currentPhotoIndex === idx
                      ? "border-emerald-400 opacity-100 scale-105"
                      : "border-transparent opacity-45 hover:opacity-80"
                  }`}
                >
                  <img src={url} alt="Thumbnail" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==========================================
          CHECKOUT MODAL
      ========================================== */}
      <AnimatePresence>
        {selectedRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[100]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="bg-white dark:bg-[#0A0E14] rounded-[2rem] p-7 md:p-9 w-full max-w-[520px] shadow-2xl relative border border-zinc-200 dark:border-white/15 max-h-[92vh] overflow-y-auto custom-scrollbar"
            >
              {bookingSuccess ? (
                <div className="text-center py-10">
                  <div className="h-16 w-16 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-5 border border-emerald-200 dark:border-emerald-500/30">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h2 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight mb-2">
                    Reservation Confirmed
                  </h2>
                  <p className="text-zinc-500 dark:text-zinc-400 text-sm">
                    Payment verified. Syncing your check-in card to your trip itinerary...
                  </p>
                </div>
              ) : paymentStep === "PROCESSING" ? (
                <div className="text-center py-10">
                  <Loader2 className="h-10 w-10 text-emerald-500 dark:text-emerald-400 animate-spin mx-auto mb-5" />
                  <h2 className="text-xl font-black text-zinc-900 dark:text-white mb-2">Finalizing Booking...</h2>
                  <p className="text-zinc-500 dark:text-zinc-400 text-sm">
                    Locking your room dates and updating your itinerary timeline.
                  </p>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedRoom(null)}
                    className="absolute top-6 right-6 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 p-2 rounded-full transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <h2 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
                    Reserve Room
                  </h2>
                  <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mt-1 mb-6 flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5" /> Secured by Razorpay · 0% Commission
                  </p>

                  {isRoomCurrentlyOccupied && (
                    <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-semibold px-4 py-3 rounded-xl mb-5 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      This room is already booked for those exact times.
                    </div>
                  )}

                  {hasInvalidDateRange && (
                    <div className="bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold px-4 py-3 rounded-xl mb-5 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      Check-out date &amp; time must be after check-in.
                    </div>
                  )}

                  <div className="bg-zinc-50 dark:bg-black/45 p-4 rounded-2xl border border-zinc-200 dark:border-white/10 mb-6 flex items-center gap-4">
                    <img
                      src={selectedRoom.imageUrls?.[0] || selectedRoom.imageUrl || FALLBACK_ROOM_IMAGE}
                      alt={selectedRoom.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FALLBACK_ROOM_IMAGE;
                      }}
                      className="h-16 w-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-zinc-900 dark:text-white truncate">{selectedRoom.name}</p>
                      <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                        {symbol}
                        {convert(selectedRoom.price).toLocaleString(undefined, {
                          maximumFractionDigits: 0,
                        })}{" "}
                        / night
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleInitiatePayment} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
                          Check-In Date
                        </label>
                        <input
                          type="date"
                          value={checkIn}
                          onChange={(e) => setCheckIn(e.target.value)}
                          className="w-full bg-zinc-50 dark:bg-black/50 border border-zinc-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none text-sm font-semibold text-zinc-900 dark:text-white focus:border-emerald-500 dark:[color-scheme:dark]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
                          Arrival Time
                        </label>
                        <input
                          type="time"
                          value={arrivalTime}
                          onChange={(e) => setArrivalTime(e.target.value)}
                          className="w-full bg-zinc-50 dark:bg-black/50 border border-zinc-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none text-sm font-semibold text-zinc-900 dark:text-white focus:border-emerald-500 dark:[color-scheme:dark]"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
                          Check-Out Date
                        </label>
                        <input
                          type="date"
                          value={checkOut}
                          onChange={(e) => setCheckOut(e.target.value)}
                          className="w-full bg-zinc-50 dark:bg-black/50 border border-zinc-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none text-sm font-semibold text-zinc-900 dark:text-white focus:border-emerald-500 dark:[color-scheme:dark]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
                          Departure Time
                        </label>
                        <input
                          type="time"
                          value={departureTime}
                          onChange={(e) => setDepartureTime(e.target.value)}
                          className="w-full bg-zinc-50 dark:bg-black/50 border border-zinc-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none text-sm font-semibold text-zinc-900 dark:text-white focus:border-emerald-500 dark:[color-scheme:dark]"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div className="relative">
                        <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
                          Guests
                        </label>
                        <select
                          value={guests}
                          onChange={(e) => setGuests(e.target.value)}
                          className="w-full bg-zinc-50 dark:bg-black/50 border border-zinc-200 dark:border-white/10 rounded-xl pl-3.5 pr-8 py-2.5 outline-none text-sm font-semibold text-zinc-900 dark:text-white focus:border-emerald-500 appearance-none"
                        >
                          <option value="1" className="bg-white dark:bg-zinc-950">1 Guest</option>
                          <option value="2" className="bg-white dark:bg-zinc-950">2 Guests</option>
                          <option value="3" className="bg-white dark:bg-zinc-950">3 Guests</option>
                          <option value="4" className="bg-white dark:bg-zinc-950">4 Guests</option>
                        </select>
                        <ChevronDown className="absolute right-3 bottom-3 h-4 w-4 text-zinc-400 pointer-events-none" />
                      </div>
                      <div className="relative">
                        <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5">
                          Attach to Trip
                        </label>
                        <select
                          value={selectedTripId}
                          onChange={(e) => setSelectedTripId(e.target.value)}
                          className="w-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 rounded-xl pl-3.5 pr-8 py-2.5 outline-none text-sm font-semibold text-zinc-900 dark:text-white focus:border-emerald-500 appearance-none"
                        >
                          {trips.length === 0 ? (
                            <option value="" className="bg-white dark:bg-zinc-950">No Active Trips</option>
                          ) : (
                            trips.map((t) => (
                              <option key={t.id} value={t.id} className="bg-white dark:bg-zinc-950">
                                {t.title}
                              </option>
                            ))
                          )}
                        </select>
                        <ChevronDown className="absolute right-3 bottom-3 h-4 w-4 text-emerald-600 dark:text-emerald-400 pointer-events-none" />
                      </div>
                    </div>

                    <div className="bg-zinc-50 dark:bg-black/60 rounded-2xl p-4 border border-zinc-200 dark:border-white/10 space-y-2 text-xs">
                      <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                        <span>
                          {symbol}
                          {convert(selectedRoom.price).toLocaleString(undefined, {
                            maximumFractionDigits: 0,
                          })}{" "}
                          × {nights} night{nights > 1 ? "s" : ""}
                        </span>
                        <span className="font-mono text-zinc-900 dark:text-white">
                          {symbol}
                          {(convert(selectedRoom.price) * nights).toLocaleString(undefined, {
                            maximumFractionDigits: 0,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                        <span>AERO Partner Platform Fee</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">Free (0%)</span>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-zinc-200 dark:border-white/10">
                        <span className="font-bold uppercase tracking-wider text-zinc-900 dark:text-white">
                          Total Payable
                        </span>
                        <span className="text-2xl font-black text-zinc-900 dark:text-white font-mono">
                          {symbol}
                          {(convert(selectedRoom.price) * nights).toLocaleString(undefined, {
                            maximumFractionDigits: 0,
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-center pt-1">
                      <SlideCommit
                        label="Slide to pay"
                        doneLabel="Opening Razorpay"
                        errorLabel="Payment failed"
                        disabled={
                          isBookingLoading ||
                          isCheckingAvailability ||
                          isRoomCurrentlyOccupied ||
                          hasInvalidDateRange
                        }
                        onConfirm={() => handleInitiatePayment()}
                        trackColor="#262626"
                        handleColor="#f5f5f5"
                        successColor="#10b981"
                        dangerColor="#ef4444"
                        width={300}
                        height={56}
                        radius={28}
                      />
                    </div>
                  </form>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==========================================
          LIVE HOST CHAT DRAWER
      ========================================== */}
      <AnimatePresence>
        {isChatOpen && (
          <div className="fixed inset-0 z-[110] flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setIsChatOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="relative w-full max-w-md bg-white dark:bg-[#080B10] h-full border-l border-zinc-200 dark:border-white/10 flex flex-col shadow-2xl"
            >
              <div className="h-20 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between px-6 bg-zinc-50 dark:bg-[#0A0E14] shrink-0">
                <div className="flex items-center gap-3.5">
                  <div className="h-11 w-11 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-200 dark:border-emerald-500/25">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-zinc-900 dark:text-white text-base tracking-tight truncate max-w-[210px]">
                      {decodedHotelName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsE2eeModalOpen(true)}
                      className="text-[10px] font-bold uppercase tracking-widest mt-0.5 flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      End-to-End Encrypted
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsChatOpen(false)}
                  className="h-9 w-9 bg-white dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-full flex items-center justify-center transition-colors border border-zinc-200 dark:border-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar flex flex-col gap-3.5">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-center px-6">
                    <div className="h-14 w-14 bg-zinc-100 dark:bg-white/5 border border-zinc-200 dark:border-white/10 rounded-2xl flex items-center justify-center mb-4">
                      <MessageSquare className="h-6 w-6 text-zinc-400" />
                    </div>
                    <p className="text-sm font-bold text-zinc-900 dark:text-white mb-1">Start a conversation</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Messages and documents sent here are end-to-end encrypted with the hotel host.
                    </p>
                  </div>
                ) : (
                  chatMessages.map((msg) => {
                    const isMe = msg.senderId === user?.uid;
                    const dec = decryptedHotelMsgs[msg.id];
                    const bodyText =
                      msg.e2eeVersion === 2
                        ? dec?.decryptFailed
                          ? "🔒 Sent from an earlier session"
                          : dec?.text ?? (msg.ciphertext ? "Unlocking message..." : "")
                        : msg.text;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`px-4 py-3 rounded-2xl max-w-[85%] space-y-2 ${
                            isMe
                              ? "bg-emerald-500 dark:bg-emerald-400 text-white dark:text-zinc-950 rounded-br-sm"
                              : "bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-white rounded-bl-sm border border-zinc-200 dark:border-white/10"
                          }`}
                        >
                          {msg.attachment && (
                            <EncryptedChatAttachmentView
                              attachment={msg.attachment}
                              aesKey={dec?.msgKey || null}
                              isMe={isMe}
                              compact
                            />
                          )}
                          {bodyText && <p className="text-sm font-medium leading-relaxed break-words">{bodyText}</p>}
                          {msg.timestamp && (
                            <p
                              className={`text-[10px] font-mono mt-1.5 text-right ${
                                isMe ? "text-white/80 dark:text-zinc-900/70" : "text-zinc-500 dark:text-zinc-400"
                              }`}
                            >
                              {new Date(msg.timestamp.toDate()).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {pendingChatFile && (
                <div className="px-4 py-2 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#0A0E14] flex items-center justify-between text-xs">
                  <span className="truncate font-bold flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    {pendingChatFile.name}
                  </span>
                  <button type="button" onClick={() => setPendingChatFile(null)} className="text-rose-500 font-bold ml-2">
                    Remove
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSendHotelMessage}
                className="p-4 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#0A0E14] flex items-center gap-2 shrink-0"
              >
                <input
                  ref={chatFileInputRef}
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx,.xls"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && f.size > 10 * 1024 * 1024) {
                      toast.error("File exceeds 10 MB limit.");
                      e.target.value = "";
                      return;
                    }
                    if (f) setPendingChatFile(f);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => chatFileInputRef.current?.click()}
                  title="Attach encrypted PDF, image, or doc (max 10 MB)"
                  className="p-2.5 rounded-full text-zinc-500 hover:text-emerald-500 hover:bg-zinc-200/60 dark:hover:bg-white/10 transition-colors shrink-0"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Encrypted message to host..."
                  className="flex-1 min-w-0 bg-white dark:bg-black/60 border border-zinc-200 dark:border-white/15 rounded-full px-4 py-2.5 text-sm text-zinc-900 dark:text-white outline-none focus:border-emerald-500 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  disabled={(!chatInput.trim() && !pendingChatFile) || isSendingChat}
                  className="h-11 w-11 bg-emerald-500 dark:bg-emerald-400 hover:bg-emerald-600 dark:hover:bg-emerald-300 text-white dark:text-zinc-950 rounded-full flex items-center justify-center transition-all shrink-0 disabled:opacity-40 cursor-pointer"
                >
                  {isSendingChat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {user && (
        <E2eeModal
          isOpen={isE2eeModalOpen}
          onClose={() => setIsE2eeModalOpen(false)}
          uid={user.uid}
          myKeyId={myIdentity?.keyId}
          scopeTitle={`Hotel Chat: ${decodedHotelName}`}
          statusText="Active AES-256-GCM encryption enabled automatically for your concierge conversation."
          onKeyRestored={() => setKeyRestoreTick((t) => t + 1)}
        />
      )}
    </div>
  );
}

export default function PartnerHotelPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-[#FDFDFD] dark:bg-[#05070A]">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-500 dark:text-emerald-400" />
        </div>
      }
    >
      <PartnerHotelContent />
    </Suspense>
  );
}
