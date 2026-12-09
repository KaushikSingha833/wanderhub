"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  updateDoc,
  doc,
  limit,
} from "firebase/firestore";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Flame,
  Loader2,
  MessageSquare,
  UserPlus,
} from "lucide-react";
import toast from "react-hot-toast";
import { requestPushPermission } from "../lib/push";
import { acceptTripInvite, declineTripInvite } from "../lib/tripInvites";

interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: "chat" | "vote" | "system" | "invite";
  isRead: boolean;
  createdAt: any;
  tripId?: string;
  status?: "pending" | "accepted" | "declined";
}

export default function NotificationBell() {
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isInitialLoad = useRef(true);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, setUser);
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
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
    const q = query(
      collection(db, "users", user.uid, "notifications"),
      orderBy("createdAt", "desc"),
      limit(20)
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
                data.type === "chat"
                  ? "💬"
                  : data.type === "vote"
                  ? "🔥"
                  : data.type === "invite"
                  ? "📩"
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

  const markAllAsRead = () => {
    notifications.filter((n) => !n.isRead).forEach((n) => markAsRead(n.id));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const timeAgo = (timestamp: any) => {
    if (!timestamp) return "Just now";
    const dateObj =
      typeof timestamp.toDate === "function"
        ? timestamp.toDate()
        : new Date(timestamp);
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
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        className={`relative h-10 w-10 rounded-full flex items-center justify-center border transition-all active:scale-95 ${
          isOpen
            ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-transparent shadow-md"
            : "bg-white/80 dark:bg-zinc-900/70 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400"
        }`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-emerald-500 text-white dark:text-zinc-950 text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 shadow-[0_0_10px_rgba(16,185,129,0.5)]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed sm:absolute right-4 sm:right-0 top-20 sm:top-full sm:mt-3 w-[calc(100vw-2rem)] sm:w-96 max-w-sm bg-white/95 dark:bg-zinc-950/95 backdrop-blur-2xl border border-zinc-200 dark:border-white/10 shadow-2xl rounded-3xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-zinc-900/50">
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
          </div>

          <div className="bg-emerald-500/10 px-5 py-2.5 border-b border-zinc-200/70 dark:border-white/5 flex justify-between items-center gap-3">
            <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
              Get live alerts when app is closed
            </span>
            <button
              type="button"
              onClick={async () => {
                const token = await requestPushPermission(user.uid);
                if (token) toast.success("Push notifications enabled!");
                else
                  toast.error(
                    "Please allow notifications in your browser settings."
                  );
              }}
              className="text-[10px] uppercase tracking-widest bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 px-3 py-1.5 rounded-full font-black transition-colors shrink-0 active:scale-95 shadow-sm"
            >
              Enable Push
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
            {notifications.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="h-12 w-12 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center mx-auto mb-3">
                  <Bell className="h-5 w-5 text-zinc-400" />
                </div>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  You&apos;re all caught up
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Trip chat messages and poll alerts will appear here.
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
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
                        : "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
                    }`}
                  >
                    {notif.type === "chat" ? (
                      <MessageSquare className="h-4 w-4" />
                    ) : notif.type === "vote" ? (
                      <Flame className="h-4 w-4" />
                    ) : notif.type === "invite" ? (
                      <UserPlus className="h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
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

                  {!notif.isRead && (
                    <div className="h-2 w-2 rounded-full bg-emerald-500 mt-2 shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
