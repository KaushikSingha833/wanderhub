"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  doc,
  limit,
  writeBatch,
} from "firebase/firestore";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import {
  BedDouble,
  Bell,
  CheckCheck,
  CheckCircle2,
  Flame,
  Loader2,
  MessageSquare,
  PlaneTakeoff,
  RefreshCw,
  Sparkles,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  requestPushPermission,
  syncExistingPushTokenIfGranted,
} from "../lib/push";
import { NotificationType, triggerTravelNudges } from "../lib/notifications";
import { acceptTripInvite, declineTripInvite } from "../lib/tripInvites";

interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType | string;
  isRead: boolean;
  createdAt?: { toDate?: () => Date } | string | number | Date | null;
  tripId?: string;
  link?: string;
  status?: "pending" | "accepted" | "declined";
}

export default function NotificationBell() {
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<
    "default" | "granted" | "denied" | "unsupported"
  >("default");
  const [isEnablingPush, setIsEnablingPush] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [isPartnerAccount, setIsPartnerAccount] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    right: number;
    isMobile: boolean;
  } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isInitialLoad = useRef(true);
  const nudgesSyncedUid = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, setUser);
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushStatus(Notification.permission);
    } else {
      setPushStatus("unsupported");
    }
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const inTrigger = dropdownRef.current?.contains(target);
      const inPopover = popoverRef.current?.contains(target);
      if (!inTrigger && !inPopover) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      unsubscribeAuth();
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    isInitialLoad.current = true;

    if (typeof window !== "undefined" && "Notification" in window) {
      setPushStatus(Notification.permission);
    }
    void syncExistingPushTokenIfGranted(user.uid);

    if (nudgesSyncedUid.current !== user.uid) {
      nudgesSyncedUid.current = user.uid;
      void getDoc(doc(db, "users", user.uid))
        .then((snap) => {
          const isPartner = snap.exists() && snap.data()?.role === "hotel_partner";
          setIsPartnerAccount(isPartner);
          if (!isPartner) {
            void triggerTravelNudges(user);
          }
        })
        .catch(() => {
          setIsPartnerAccount(false);
        });
    }

    const q = query(
      collection(db, "users", user.uid, "notifications"),
      orderBy("createdAt", "desc"),
      limit(25)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as AppNotification[];
      setNotifications(fetched);
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added" && !isInitialLoad.current) {
          const data = change.doc.data() as AppNotification;
          if (!data.isRead) {
            toast(data.message, {
              icon:
                data.type === "chat" || data.type === "hotel_chat"
                  ? "💬"
                  : data.type === "vote"
                  ? "🔥"
                  : data.type === "invite"
                  ? "📩"
                  : data.type === "expense"
                  ? "💸"
                  : data.type === "booking"
                  ? "🏨"
                  : data.type === "tip"
                  ? "✨"
                  : "✈️",
            });
          }
        }
      });
      setTimeout(() => {
        isInitialLoad.current = false;
      }, 1000);
    });
    return () => unsubscribe();
  }, [user]);

  const markAsRead = async (notifId: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, "users", user.uid, "notifications", notifId), {
        isRead: true,
      });
    } catch (err) {
      console.error("Error marking read:", err);
    }
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    if (notif.type === "invite" && notif.tripId) {
      if (notif.status === "declined") {
        if (!notif.isRead) await markAsRead(notif.id);
        return;
      }
      setIsOpen(false);
      router.push(
        notif.status === "accepted"
          ? `/trips/${notif.tripId}`
          : `/invite?tripId=${encodeURIComponent(notif.tripId)}`
      );
      return;
    }
    if (!notif.isRead) {
      await markAsRead(notif.id);
    }
    if (notif.link) {
      setIsOpen(false);
      router.push(notif.link);
      return;
    }
    if (notif.tripId) {
      setIsOpen(false);
      router.push(
        notif.type === "chat"
          ? `/chat/${notif.tripId}`
          : `/trips/${notif.tripId}`
      );
    }
  };

  const handleInviteDecision = async (
    e: React.MouseEvent,
    notif: AppNotification,
    decision: "accept" | "decline"
  ) => {
    e.stopPropagation();
    if (!user || !notif.tripId || respondingId) return;
    setRespondingId(notif.id);
    try {
      if (decision === "accept") {
        await acceptTripInvite(notif.tripId, user);
        toast.success(`Joined "${notif.title}"!`);
        setIsOpen(false);
        router.push(`/trips/${notif.tripId}`);
      } else {
        await declineTripInvite(notif.tripId, user);
        toast("Invitation declined");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not respond.");
    } finally {
      setRespondingId(null);
    }
  };

  const markAllAsRead = async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;

    // Optimistically clear unread badge immediately
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, "users", user.uid, "notifications", n.id), {
          isRead: true,
        });
      });
      await batch.commit();
    } catch (err) {
      console.error("Error marking all read:", err);
    }
  };

  const updatePopoverPosition = useCallback(() => {
    if (!dropdownRef.current || typeof window === "undefined") return;
    const rect = dropdownRef.current.getBoundingClientRect();
    const isMobile = window.innerWidth < 640;
    setPopoverCoords({
      top: Math.max(12, Math.round(rect.bottom + 12)),
      right: Math.max(12, Math.round(window.innerWidth - rect.right)),
      isMobile,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePopoverPosition();
    window.addEventListener("resize", updatePopoverPosition);
    window.addEventListener("scroll", updatePopoverPosition, true);
    return () => {
      window.removeEventListener("resize", updatePopoverPosition);
      window.removeEventListener("scroll", updatePopoverPosition, true);
    };
  }, [isOpen, updatePopoverPosition]);

  const handleBellToggle = () => {
    const nextOpen = !isOpen;
    if (nextOpen) {
      updatePopoverPosition();
    }
    setIsOpen(nextOpen);
    if (nextOpen && unreadCount > 0) {
      void markAllAsRead();
    }
  };

  const handleDismissNotification = async (
    e: React.MouseEvent,
    notifId: string
  ) => {
    e.stopPropagation();
    if (!user) return;
    setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    try {
      await deleteDoc(doc(db, "users", user.uid, "notifications", notifId));
    } catch (err) {
      console.error("Error dismissing notification:", err);
    }
  };

  const clearAllNotifications = async () => {
    if (!user || isClearingAll || notifications.length === 0) return;
    setIsClearingAll(true);
    const snapshotBackup = notifications;
    setNotifications([]);
    try {
      const allSnap = await getDocs(
        collection(db, "users", user.uid, "notifications")
      );
      const docs = allSnap.docs;
      for (let i = 0; i < docs.length; i += 450) {
        const batch = writeBatch(db);
        docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      toast.success("All notifications cleared");
    } catch (err) {
      console.error("Error clearing notifications:", err);
      setNotifications(snapshotBackup);
      toast.error("Could not clear notifications.");
    } finally {
      setIsClearingAll(false);
    }
  };

  const handleEnablePush = async () => {
    if (!user || isEnablingPush) return;
    setIsEnablingPush(true);
    try {
      const token = await requestPushPermission(user.uid);
      if (typeof window !== "undefined" && "Notification" in window) {
        setPushStatus(Notification.permission);
      }
      if (token) {
        toast.success("Background alerts activated!");
      } else {
        toast.error("Please allow notifications in your browser settings.");
      }
    } finally {
      setIsEnablingPush(false);
    }
  };

  const visibleNotifications = isPartnerAccount
    ? notifications.filter((n) => n.type === "booking" || n.type === "hotel_chat")
    : notifications;

  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;

  const renderNotifIcon = (type: string) => {
    switch (type) {
      case "chat":
      case "hotel_chat":
        return <MessageSquare className="h-4 w-4" />;
      case "vote":
        return <Flame className="h-4 w-4" />;
      case "invite":
        return <UserPlus className="h-4 w-4" />;
      case "expense":
        return <Wallet className="h-4 w-4" />;
      case "booking":
        return <BedDouble className="h-4 w-4" />;
      case "trip":
        return <PlaneTakeoff className="h-4 w-4" />;
      case "tip":
        return <Sparkles className="h-4 w-4" />;
      default:
        return <CheckCircle2 className="h-4 w-4" />;
    }
  };

  const timeAgo = (timestamp: AppNotification["createdAt"]) => {
    if (!timestamp) return "Just now";
    const dateObj =
      typeof timestamp === "object" &&
      "toDate" in timestamp &&
      typeof timestamp.toDate === "function"
        ? timestamp.toDate()
        : new Date(timestamp as string | number | Date);
    const seconds = Math.floor((Date.now() - dateObj.getTime()) / 1000);
    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  if (!user) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={handleBellToggle}
        aria-label="Notifications"
        className={`relative h-9 w-9 rounded-full flex items-center justify-center border transition-all active:scale-95 ${
          isOpen
            ? "bg-emerald-500 text-zinc-950 border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.45)]"
            : "bg-zinc-100/80 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-200 border-zinc-200/80 dark:border-white/10 hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400"
        }`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-emerald-500 text-white dark:text-zinc-950 text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 shadow-[0_0_10px_rgba(16,185,129,0.5)]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen &&
        popoverCoords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            style={
              popoverCoords.isMobile
                ? { top: `${popoverCoords.top}px`, left: "12px", right: "12px" }
                : { top: `${popoverCoords.top}px`, right: `${popoverCoords.right}px` }
            }
            className="fixed sm:w-96 max-w-sm sm:max-w-none bg-white dark:bg-[#0c0f14] border border-zinc-200 dark:border-zinc-800 shadow-[0_24px_64px_rgba(0,0,0,0.6)] rounded-3xl z-[9999] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
          >
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/80 dark:bg-zinc-900/70">
            <div className="flex items-center gap-2.5">
              <h3 className="font-black text-base text-zinc-900 dark:text-white tracking-tight">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 transition-colors"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark read
                </button>
              )}
              {visibleNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllNotifications}
                  disabled={isClearingAll}
                  aria-label="Clear all notifications"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 transition-colors disabled:opacity-50"
                >
                  {isClearingAll ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="bg-emerald-500/10 px-5 py-2.5 border-b border-zinc-200/70 dark:border-white/5 flex justify-between items-center gap-3">
            {pushStatus === "granted" ? (
              <>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Background push alerts active
                </span>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={isEnablingPush}
                  title="Refresh device push registration"
                  className="text-[10px] uppercase tracking-widest bg-white/80 dark:bg-zinc-900 hover:bg-white dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10 px-2.5 py-1 rounded-full font-bold transition-colors shrink-0 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${isEnablingPush ? "animate-spin" : ""}`} />
                  Sync
                </button>
              </>
            ) : pushStatus === "denied" ? (
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                Alerts blocked — allow Notifications in browser site settings
              </span>
            ) : pushStatus === "unsupported" ? (
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                In-app alerts active (Push unsupported in this browser)
              </span>
            ) : (
              <>
                <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                  Get alerts even when browser is closed
                </span>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={isEnablingPush}
                  className="text-[10px] uppercase tracking-widest bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 px-3 py-1.5 rounded-full font-black transition-colors shrink-0 active:scale-95 shadow-sm disabled:opacity-50"
                >
                  {isEnablingPush ? "Enabling..." : "Enable Push"}
                </button>
              </>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
            {visibleNotifications.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="h-12 w-12 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center mx-auto mb-3">
                  <Bell className="h-5 w-5 text-zinc-400" />
                </div>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  You&apos;re all caught up
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {isPartnerAccount
                    ? "Guest bookings, extension requests, and concierge messages appear here."
                    : "Invites, trip reminders, expenses, bookings, and chat alerts appear here."}
                </p>
              </div>
            ) : (
              visibleNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`flex items-start gap-3 p-3 rounded-2xl cursor-pointer transition-all border ${
                    notif.isRead
                      ? "border-transparent hover:bg-zinc-100/80 dark:hover:bg-zinc-900/70"
                      : "bg-emerald-500/[0.07] dark:bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/[0.12]"
                  }`}
                >
                  <div
                    className={`mt-0.5 shrink-0 h-9 w-9 rounded-xl flex items-center justify-center border ${
                      notif.isRead
                        ? "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-500"
                        : notif.type === "vote"
                        ? "bg-amber-500/15 border-amber-500/30 text-amber-500"
                        : notif.type === "expense"
                        ? "bg-sky-500/15 border-sky-500/30 text-sky-500"
                        : notif.type === "tip"
                        ? "bg-violet-500/15 border-violet-500/30 text-violet-500"
                        : "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
                    }`}
                  >
                    {renderNotifIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    {notif.title && (
                      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 truncate mb-0.5">
                        {notif.title}
                      </p>
                    )}
                    <p
                      className={`text-sm tracking-tight leading-snug break-words ${
                        notif.isRead
                          ? "font-medium text-zinc-600 dark:text-zinc-400"
                          : "font-bold text-zinc-900 dark:text-white"
                      }`}
                    >
                      {notif.message}
                    </p>
                    <p className="text-[10px] font-bold text-zinc-400 mt-1 uppercase tracking-widest">
                      {timeAgo(notif.createdAt)}
                    </p>

                    {notif.type === "invite" &&
                      notif.tripId &&
                      notif.status !== "accepted" &&
                      notif.status !== "declined" && (
                        <div className="flex items-center gap-2 mt-2.5">
                          <button
                            type="button"
                            disabled={respondingId === notif.id}
                            onClick={(e) =>
                              handleInviteDecision(e, notif, "accept")
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-[10px] font-black uppercase tracking-widest transition-colors disabled:opacity-50"
                          >
                            {respondingId === notif.id && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={respondingId === notif.id}
                            onClick={(e) =>
                              handleInviteDecision(e, notif, "decline")
                            }
                            className="px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-rose-500/15 text-rose-500 border border-rose-500/20 text-[10px] font-bold uppercase tracking-widest transition-colors disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!notif.isRead && (
                      <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleDismissNotification(e, notif.id)}
                      aria-label="Dismiss notification"
                      title="Clear notification"
                      className="h-6 w-6 rounded-full flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          </div>,
          document.body
        )}
    </div>
  );
}
