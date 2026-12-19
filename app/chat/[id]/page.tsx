"use client";
import Sidebar from "../../components/Sidebar";
import ChatTextureBackground from "../../components/ChatTextureBackground";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, getDoc, updateDoc, deleteDoc, arrayUnion, arrayRemove, setDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import TopBarUserPill from "../../components/TopBarUserPill";
import LiquidGlassSurface from "../../components/LiquidGlassSurface";
import ConfirmDialog from "../../components/ConfirmDialog";
import TravelerBioModal, { TravelerProfile } from "../../components/TravelerBioModal";
import LoadingWidget from "../../components/LoadingWidget";
import { sendGroupNotification } from "../../lib/notifications";
import { cleanupTripDocumentsOnExpiry, deleteCloudinaryAssetIfUnused, isTripExpired } from "../../lib/tripCleanup";
import { uploadFileToCloudinary } from "../../lib/cloudinaryClient";
import { useTravelerAuth } from "../../lib/useTravelerAuth";
import {
  decryptAttachmentMetadata,
  decryptText,
  E2eePublicKeyRecord,
  EncryptedChatAttachment,
  encryptFileForUpload,
  encryptText,
  ensureIdentityKeyPair,
  escrowTripRoomKey,
  generateAesRoomKey,
  getOrProvisionTripRoomKey,
  IdentityKeyBundle,
  unwrapTripRoomKey,
  wrapTripKeyForMember,
} from "../../lib/e2ee";
import E2eeModal from "../../components/E2eeModal";
import EncryptedChatAttachmentView from "../../components/EncryptedChatAttachment";
import SwipeToReplyBubble from "../../components/SwipeToReplyBubble";
import { Map, Calendar, CreditCard, Settings, PlaneTakeoff, Menu, X, BedDouble, Plane, MessageSquare, Send, Loader2, ArrowLeft, Trash2, Smile, Check, CheckCheck, Clock, Eye, Info, History, LogOut, Paperclip, FileText, Image as ImageIcon, ShieldCheck, Lock, Reply } from "lucide-react";
import EmojiPicker from 'emoji-picker-react';

interface ReplyMetadata {
  id: string;
  senderId: string;
  senderName: string;
  hasAttachment?: boolean;
  replyCiphertext?: string;
  replyIv?: string;
  preview?: string;
}

interface Message {
  id: string;
  text: string;
  ciphertext?: string;
  iv?: string;
  e2eeVersion?: number;
  senderId: string;
  senderName: string;
  createdAt: any;
  seenBy?: string[];
  reactions?: Record<string, string[]>;
  attachment?: EncryptedChatAttachment;
  attachmentExpired?: boolean;
  replyTo?: ReplyMetadata;
}

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏'];

export default function TripChatPage() {
  const params = useParams();
  const router = useRouter();
  const tripId = params.id as string;
  const { user, isAuthLoading } = useTravelerAuth({ redirectIfPartner: false });
  
  const [tripName, setTripName] = useState("Loading Trip...");
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});
  const [memberProfiles, setMemberProfiles] = useState<Record<string, TravelerProfile>>({});
  const [viewingProfile, setViewingProfile] = useState<{ uid: string; fallbackName?: string } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [infoMessageId, setInfoMessageId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [savedToVaultIds, setSavedToVaultIds] = useState<Record<string, boolean>>({});
  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);
  const [isDeletingMessage, setIsDeletingMessage] = useState(false);
  const [isExpiredTrip, setIsExpiredTrip] = useState(false);
  const [tripMembers, setTripMembers] = useState<string[]>([]);
  const [myIdentity, setMyIdentity] = useState<IdentityKeyBundle | null>(null);
  const [tripRoomKey, setTripRoomKey] = useState<CryptoKey | null>(null);
  const [keySyncStatus, setKeySyncStatus] = useState<"loading" | "ready" | "waiting">("loading");
  const [memberPubKeys, setMemberPubKeys] = useState<Record<string, E2eePublicKeyRecord | null>>({});
  const [keyDocsByUid, setKeyDocsByUid] = useState<Record<string, { recipientKeyId?: string }>>({});
  const [decryptedTexts, setDecryptedTexts] = useState<Record<string, string>>({});
  const [decryptedReplies, setDecryptedReplies] = useState<Record<string, string>>({});
  const [decryptFailedIds, setDecryptFailedIds] = useState<Record<string, boolean>>({});
  const [replyingTo, setReplyingTo] = useState<{
    id: string;
    senderId: string;
    senderName: string;
    preview: string;
    hasAttachment: boolean;
  } | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isE2eeModalOpen, setIsE2eeModalOpen] = useState(false);
  const [keyRestoreTick, setKeyRestoreTick] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const touchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const activeMenuRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Dismiss message reaction/action menu cleanly when clicking/tapping anywhere else or pressing Escape
  useEffect(() => {
    if (!selectedMessageId) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (activeMenuRef.current && activeMenuRef.current.contains(e.target as Node)) {
        return;
      }
      setSelectedMessageId(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedMessageId(null);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedMessageId]);

  useEffect(() => {
    if (!tripId || !user) return;

    let profileUnsubs: Array<() => void> = [];
    let active = true;

    ensureIdentityKeyPair(user.uid)
      .then((bundle) => {
        if (active) setMyIdentity(bundle);
      })
      .catch((err) => console.error("E2EE identity init error:", err));

    const fetchTrip = async () => {
      const tripDoc = await getDoc(doc(db, "trips", tripId));
      if (tripDoc.exists()) {
        const data = tripDoc.data();
        if (!data.members?.includes(user.uid)) {
          alert("You are not a member of this trip.");
          router.push("/");
          return;
        }
        setTripName(data.title);
        setMemberNames(data.memberNames || {});
        const expired = isTripExpired(data.endDate);
        setIsExpiredTrip(expired);
        if (expired && !data.docsCleanedOnExpiry) {
          cleanupTripDocumentsOnExpiry(tripId);
        }

        const memberIds: string[] = Array.isArray(data.members) ? data.members : [];
        if (active) setTripMembers(memberIds);
        profileUnsubs = memberIds.map((mUid) =>
          onSnapshot(
            doc(db, "users", mUid),
            (snap) => {
              const uData = snap.exists() ? snap.data() : {};
              if (active) {
                setMemberPubKeys((prev) => ({
                  ...prev,
                  [mUid]: (uData.e2eePublicKey as E2eePublicKeyRecord) || null,
                }));
              }
              if (mUid === user.uid && user.photoURL && !uData.photoURL) {
                setDoc(
                  doc(db, "users", user.uid),
                  {
                    photoURL: user.photoURL,
                    displayName: uData.displayName || user.displayName || "",
                    email: uData.email || user.email || "",
                  },
                  { merge: true }
                ).catch(() => {});
              }
              setMemberProfiles((prev) => ({
                ...prev,
                [mUid]: {
                  uid: mUid,
                  displayName: uData.displayName || data.memberNames?.[mUid] || "Traveler",
                  email: uData.email || "",
                  photoURL: uData.photoURL || (mUid === user.uid ? user.photoURL || "" : ""),
                  bio: uData.bio || "",
                  tagline: uData.tagline || "",
                  travelStyle: uData.travelStyle || "",
                  homeCity: uData.homeCity || "",
                  languages: uData.languages || "",
                  bucketList: uData.bucketList || "",
                  socialHandle: uData.socialHandle || "",
                  phoneNumber: uData.phoneNumber || "",
                },
              }));
            },
            (err) => console.warn("Profile listener error:", err)
          )
        );
      }
    };
    fetchTrip().catch((err) => {
      console.error("Failed loading trip chat:", err);
      if (active) setIsLoading(false);
    });

    const q = query(collection(db, "trips", tripId, "messages"), orderBy("createdAt", "asc"));
    const unsubscribeMessages = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Message[];
      setMessages(msgs);
      setIsLoading(false);
      setTimeout(scrollToBottom, 100);

      msgs.forEach(msg => {
        if (msg.senderId !== user.uid && (!msg.seenBy || !msg.seenBy.includes(user.uid))) {
          updateDoc(doc(db, "trips", tripId, "messages", msg.id), {
            seenBy: arrayUnion(user.uid)
          }).catch(err => console.error("Error updating read receipt:", err));
        }
      });
    });

    const tq = query(collection(db, "trips", tripId, "typing"));
    const unsubscribeTyping = onSnapshot(tq, (snapshot) => {
      const typing = snapshot.docs
        .map(doc => doc.data())
        .filter(d => d.isTyping && d.uid !== user.uid)
        .map(d => d.name);
      setTypingUsers(typing);
    });

    return () => {
      active = false;
      unsubscribeMessages();
      unsubscribeTyping();
      profileUnsubs.forEach((unsub) => unsub());
    };
  }, [tripId, user, router]);

  // Automatically initialize or fetch trip room encryption key with zero user setup
  useEffect(() => {
    if (!tripId || !user) return;
    let active = true;
    let hasResolvedKey = false;

    const resolveRoomKey = async () => {
      // Uses local cache immediately (~1ms on repeat visits) or single deduplicated API call
      const escrowed = await getOrProvisionTripRoomKey(tripId);
      if (!active) return;
      if (escrowed) {
        hasResolvedKey = true;
        setTripRoomKey(escrowed);
        setKeySyncStatus("ready");
      }
    };

    void resolveRoomKey();

    const unsubKeys = onSnapshot(
      collection(db, "trips", tripId, "e2ee_keys"),
      async (snapshot) => {
        const byUid: Record<string, { recipientKeyId?: string }> = {};
        let myKeyData: Record<string, unknown> | null = null;

        snapshot.docs.forEach((d) => {
          byUid[d.id] = { recipientKeyId: d.data()?.recipientKeyId };
          if (d.id === user.uid) {
            myKeyData = d.data();
          }
        });
        if (active) setKeyDocsByUid(byUid);

        if (hasResolvedKey) return;

        if (myKeyData && myIdentity) {
          try {
            const unwrapped = await unwrapTripRoomKey(tripId, user.uid, myKeyData);
            if (unwrapped && active) {
              hasResolvedKey = true;
              setTripRoomKey(unwrapped);
              setKeySyncStatus("ready");
              void escrowTripRoomKey(tripId, unwrapped);
              return;
            }
          } catch {
            // Fall back cleanly to escrowed key
          }
        }

        const autoKey = await getOrProvisionTripRoomKey(tripId);
        if (autoKey && active) {
          hasResolvedKey = true;
          setTripRoomKey(autoKey);
          setKeySyncStatus("ready");
          return;
        }

        if (snapshot.empty && myIdentity && active) {
          try {
            const newRoomKey = await generateAesRoomKey();
            await wrapTripKeyForMember(
              tripId,
              user.uid,
              myIdentity.privateKey,
              myIdentity.publicJwk,
              user.uid,
              { keyId: myIdentity.keyId, jwk: myIdentity.publicJwk, updatedAt: "" },
              newRoomKey,
              1
            );
            hasResolvedKey = true;
            void escrowTripRoomKey(tripId, newRoomKey);
            setTripRoomKey(newRoomKey);
            setKeySyncStatus("ready");
          } catch (err) {
            console.error("Failed creating initial trip room key:", err);
          }
        }
      }
    );

    return () => {
      active = false;
      unsubKeys();
    };
  }, [tripId, user, myIdentity, keyRestoreTick]);

  // Automatically wrap the trip room key for any member whose e2eePublicKey is ready or rotated
  useEffect(() => {
    if (!tripId || !user || !myIdentity || !tripRoomKey || tripMembers.length === 0) return;

    tripMembers.forEach((mUid) => {
      if (mUid === user.uid) return;
      const pub = memberPubKeys[mUid];
      if (!pub?.jwk || !pub?.keyId) return;
      const existing = keyDocsByUid[mUid];
      if (existing?.recipientKeyId === pub.keyId) return;

      void wrapTripKeyForMember(
        tripId,
        user.uid,
        myIdentity.privateKey,
        myIdentity.publicJwk,
        mUid,
        pub,
        tripRoomKey,
        1
      ).catch((err) => console.warn("Failed wrapping room key for member:", mUid, err));
    });
  }, [tripId, user, myIdentity, tripRoomKey, tripMembers, memberPubKeys, keyDocsByUid]);

  // Decrypt E2EE text payloads & quoted reply previews whenever messages or room key update
  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!tripRoomKey) return;
      const nextTexts: Record<string, string> = {};
      const nextReplies: Record<string, string> = {};
      const nextFailed: Record<string, boolean> = {};

      await Promise.all(
        messages.map(async (msg) => {
          if (msg.e2eeVersion === 2 && msg.ciphertext && msg.iv) {
            try {
              nextTexts[msg.id] = await decryptText(tripRoomKey, msg.iv, msg.ciphertext);
            } catch {
              nextFailed[msg.id] = true;
            }
          }
          if (msg.replyTo?.replyCiphertext && msg.replyTo?.replyIv) {
            try {
              nextReplies[msg.id] = await decryptText(
                tripRoomKey,
                msg.replyTo.replyIv,
                msg.replyTo.replyCiphertext
              );
            } catch {
              // Ignore undecryptable legacy reply snippets
            }
          }
        })
      );

      if (active) {
        setDecryptedTexts(nextTexts);
        setDecryptedReplies(nextReplies);
        setDecryptFailedIds(nextFailed);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [messages, tripRoomKey]);

  const startReply = (msg: Message) => {
    if (!user) return;
    const rawBody =
      msg.e2eeVersion === 2
        ? decryptedTexts[msg.id] || ""
        : msg.text || "";
    const trimmed = rawBody.trim().replace(/\s+/g, " ");
    const preview =
      trimmed.length > 120
        ? `${trimmed.slice(0, 120)}…`
        : trimmed || (msg.attachment ? "Attachment" : "Message");
    const displayName =
      msg.senderId === user.uid
        ? memberProfiles[user.uid]?.displayName || user.displayName?.split(" ")[0] || "You"
        : memberProfiles[msg.senderId]?.displayName || msg.senderName || "Traveler";

    setReplyingTo({
      id: msg.id,
      senderId: msg.senderId,
      senderName: displayName,
      preview,
      hasAttachment: Boolean(msg.attachment),
    });
    setSelectedMessageId(null);
    requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
  };

  const jumpToMessage = (targetId: string) => {
    const el = document.getElementById(`msg-${targetId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === targetId ? null : prev));
    }, 1600);
  };

  const handleInputText = (text: string) => {
    setNewMessage(text);
    
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollH = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = Math.min(scrollH, 120) + 'px';
      setIsScrolled(scrollH > 120);
    }

    if (!user) return;

    setDoc(doc(db, "trips", tripId, "typing", user.uid), { 
      uid: user.uid, 
      name: user.displayName?.split(' ')[0] || "Someone", 
      isTyping: true 
    }, { merge: true });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setDoc(doc(db, "trips", tripId, "typing", user.uid), { isTyping: false }, { merge: true });
    }, 2000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("File exceeds 10 MB limit.");
      e.target.value = "";
      return;
    }
    setPendingFile(file);
    e.target.value = "";
  };

  const handleSaveAttachmentToVault = async (msg: Message) => {
    if (!msg.attachment || !user) return;
    try {
      const shortName = user.displayName?.split(' ')[0] || "Someone";
      let resolvedName = msg.attachment.fileName || "Encrypted Document";
      let resolvedMime = msg.attachment.mimeType || "application/octet-stream";

      if (msg.attachment.encrypted && tripRoomKey) {
        const meta = await decryptAttachmentMetadata(tripRoomKey, msg.attachment).catch(
          () => null
        );
        if (meta) {
          resolvedName = meta.fileName;
          resolvedMime = meta.mimeType;
        }
      }
      const isImage = resolvedMime.startsWith("image/");

      await addDoc(collection(db, "trips", tripId, "vault"), {
        title: resolvedName,
        category: isImage ? "Ticket / Photo" : "Document",
        visibility: "group",
        url: msg.attachment.url,
        publicId: msg.attachment.publicId,
        resourceType: msg.attachment.resourceType,
        fileName: resolvedName,
        mimeType: resolvedMime,
        bytes: msg.attachment.bytes,
        ...(msg.attachment.encrypted
          ? {
              encrypted: true,
              fileIv: msg.attachment.fileIv,
              encMeta: msg.attachment.encMeta,
            }
          : {}),
        uploadedBy: user.uid,
        uploadedByName: shortName,
        createdAt: serverTimestamp(),
      });
      setSavedToVaultIds((prev) => ({ ...prev, [msg.id]: true }));
    } catch (err) {
      console.error("Failed to save to vault:", err);
      setUploadError("Could not save document to Travel Vault.");
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !pendingFile) || !user || isUploadingFile) return;

    const activeRoomKey = tripRoomKey || (await getOrProvisionTripRoomKey(tripId));
    if (!activeRoomKey) {
      setUploadError("Could not initialize message protection. Please check your connection and try again.");
      return;
    }
    if (!tripRoomKey) {
      setTripRoomKey(activeRoomKey);
      setKeySyncStatus("ready");
    }

    const messageText = newMessage.trim();
    const fileToUpload = pendingFile;
    const replySnapshot = replyingTo;

    setUploadError(null);
    setNewMessage("");
    setPendingFile(null);
    setReplyingTo(null);
    setShowEmojiPicker(false);
    setIsScrolled(false);
    
    if (textareaRef.current) {
      textareaRef.current.style.height = isMobile ? '44px' : '56px';
    }
    
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    setDoc(doc(db, "trips", tripId, "typing", user.uid), { isTyping: false }, { merge: true });

    try {
      let attachment: EncryptedChatAttachment | undefined;

      if (fileToUpload) {
        setIsUploadingFile(true);
        try {
          const { encryptedFile, fileIv, encMeta } = await encryptFileForUpload(
            activeRoomKey,
            fileToUpload
          );
          const uploadData = await uploadFileToCloudinary(
            encryptedFile,
            `aero-travel/trips/${tripId}/chat`
          );
          attachment = {
            url: uploadData.url,
            publicId: uploadData.publicId,
            resourceType: uploadData.resourceType,
            bytes: fileToUpload.size,
            encrypted: true,
            fileIv,
            encMeta,
          };
        } catch (uploadErr) {
          setUploadError(
            uploadErr instanceof Error ? uploadErr.message : "File upload failed."
          );
          setPendingFile(fileToUpload);
          setNewMessage(messageText);
          setIsUploadingFile(false);
          return;
        }
      }

      const shortName = user.displayName?.split(' ')[0] || "Someone";
      const encPayload = messageText ? await encryptText(activeRoomKey, messageText) : null;
      let replyToPayload: ReplyMetadata | undefined;
      if (replySnapshot) {
        const encReply = await encryptText(activeRoomKey, replySnapshot.preview);
        replyToPayload = {
          id: replySnapshot.id,
          senderId: replySnapshot.senderId,
          senderName: replySnapshot.senderName,
          hasAttachment: replySnapshot.hasAttachment,
          replyCiphertext: encReply.ct,
          replyIv: encReply.iv,
        };
      }
      
      await addDoc(collection(db, "trips", tripId, "messages"), {
        text: "",
        ...(encPayload ? { ciphertext: encPayload.ct, iv: encPayload.iv } : {}),
        e2eeVersion: 2,
        senderId: user.uid,
        senderName: shortName,
        createdAt: serverTimestamp(),
        seenBy: [],
        reactions: {},
        ...(attachment ? { attachment } : {}),
        ...(replyToPayload ? { replyTo: replyToPayload } : {}),
      });

      const notifSummary = attachment
        ? "Shared an encrypted document"
        : "Sent an encrypted message";

      await sendGroupNotification(
        tripId, 
        user.uid, 
        shortName,
        notifSummary, 
        'chat'
      );

    } catch (error) {
      console.error("Error sending message:", error);
      setUploadError("Failed to send message.");
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleConfirmDeleteMessage = async () => {
    if (!messageToDelete || isDeletingMessage) return;
    setIsDeletingMessage(true);
    try {
      if (messageToDelete.attachment?.publicId) {
        await deleteCloudinaryAssetIfUnused(
          tripId,
          messageToDelete.attachment.publicId,
          messageToDelete.attachment.resourceType || "image",
          { collection: "messages", docId: messageToDelete.id }
        );
      }
      await deleteDoc(doc(db, "trips", tripId, "messages", messageToDelete.id));
      setSelectedMessageId(null);
      setMessageToDelete(null);
    } catch (err) {
      console.error("Error deleting message:", err);
      setUploadError("Could not delete message.");
    } finally {
      setIsDeletingMessage(false);
    }
  };

  const handleReact = async (msgId: string, emoji: string) => {
    if (!user) return;
    
    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;

    const currentReactions = msg.reactions || {};
    const updates: Record<string, any> = {};

    if (currentReactions[emoji]?.includes(user.uid)) {
      updates[`reactions.${emoji}`] = arrayRemove(user.uid);
    } else {
      Object.keys(currentReactions).forEach(key => {
        if (currentReactions[key]?.includes(user.uid)) {
          updates[`reactions.${key}`] = arrayRemove(user.uid);
        }
      });
      updates[`reactions.${emoji}`] = arrayUnion(user.uid);
    }

    try {
      await updateDoc(doc(db, "trips", tripId, "messages", msgId), updates);
      setSelectedMessageId(null);
    } catch (err) {
      console.error("Error reacting:", err);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/");
    } catch (error) {
      console.error(error);
    }
  };

  const handleTouchStart = (msgId: string) => {
    touchTimerRef.current = setTimeout(() => {
      setSelectedMessageId(msgId);
    }, 500);
  };
  
  const handleTouchEnd = () => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
  };

  const toDateSafe = (timestamp: any): Date | null => {
    if (!timestamp) return null;
    if (typeof timestamp?.toDate === "function") return timestamp.toDate();
    if (timestamp instanceof Date) return timestamp;
    if (typeof timestamp?.seconds === "number") return new Date(timestamp.seconds * 1000);
    const parsed = new Date(timestamp);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const formatTime = (timestamp: any) => {
    const d = toDateSafe(timestamp);
    if (!d) return "";
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getDateLabel = (timestamp: any) => {
    const date = toDateSafe(timestamp);
    if (!date) return "Today";
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderMessageText = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.split('\n').map((line, i) => (
      <span key={i} className="block min-h-[1.5rem]">
        {line.split(urlRegex).map((part, j) => 
          urlRegex.test(part) ? (
            <a key={j} href={part} target="_blank" rel="noopener noreferrer" className="text-emerald-500 hover:text-emerald-400 underline decoration-emerald-500/50 underline-offset-2">
              {part}
            </a>
          ) : part
        )}
      </span>
    ));
  };

  if (isAuthLoading || !user) {
    return <LoadingWidget fullScreen label="Loading chat" />;
  }

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-zinc-950 font-sans text-zinc-900 dark:text-zinc-100 overflow-hidden transition-colors duration-300 selection:bg-emerald-500/20">
      
      {infoMessageId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-900/40 dark:bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setInfoMessageId(null)}>
          <div className="bg-white dark:bg-zinc-900 p-8 rounded-3xl w-[320px] shadow-2xl border border-zinc-200 dark:border-zinc-800 animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-lg flex items-center gap-2 tracking-tight"><CheckCheck className="text-emerald-500" /> Message Info</h3>
              <button onClick={() => setInfoMessageId(null)} className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors"><X className="h-4 w-4 text-zinc-400" /></button>
            </div>
            
            <div className="space-y-4">
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-200 dark:border-zinc-800 pb-2">Read by</p>
              
              {(() => {
                const msg = messages.find(m => m.id === infoMessageId);
                const viewers = msg?.seenBy?.filter(id => id !== user.uid).map(id => memberNames[id] || "Someone") || [];
                
                if (viewers.length === 0) {
                  return <p className="text-zinc-500 font-medium text-sm">Delivered, but nobody has read it yet.</p>;
                }
                
                return viewers.map((v, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white flex items-center justify-center font-bold text-xs shadow-inner">
                      {v.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-bold text-zinc-900 dark:text-white tracking-tight">{v}</span>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      )}

      <Sidebar isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="flex-1 flex flex-col h-screen relative overflow-hidden bg-zinc-50 dark:bg-zinc-950">
        <ChatTextureBackground />



        <div className="md:hidden h-16 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between px-3 shrink-0 z-40 sticky top-0">
          <button onClick={() => router.push(`/trips/${tripId}`)} className="p-2 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 rounded-full transition-colors shrink-0"><ArrowLeft className="h-5 w-5" /></button>
          
          <div className="flex flex-col items-center flex-1 min-w-0 px-2">
            <span className="font-bold text-zinc-900 dark:text-white truncate w-full text-center tracking-tight text-sm">{tripName}</span>
            {typingUsers.length > 0 ? (
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 truncate w-full text-center">{typingUsers.join(', ')} is typing</span>
            ) : (
              <button
                type="button"
                onClick={() => setIsE2eeModalOpen(true)}
                className="text-[10px] font-bold flex items-center gap-1 mt-0.5 text-emerald-600 dark:text-emerald-400"
              >
                <ShieldCheck className="h-3 w-3" />
                End-to-End Encrypted
              </button>
            )}
          </div>
          
          <div className="flex items-center gap-1 shrink-0">
            <TopBarUserPill compact onLogout={handleLogout} />
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-1.5 -mr-1 text-zinc-600 dark:text-zinc-400 rounded-full transition-colors"><Menu className="h-5 w-5" /></button>
          </div>
        </div>

        <header className="hidden md:flex h-24 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl border-b border-zinc-200/80 dark:border-white/10 items-center justify-between px-10 z-40 shrink-0 sticky top-0">
          <div>
            <div className="flex items-center gap-3">
              <MessageSquare className="h-6 w-6 text-zinc-400" />
              <h2 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tighter">{tripName}</h2>
              <button
                type="button"
                onClick={() => setIsE2eeModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                End-to-End Encrypted
              </button>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mt-1 h-4 transition-all">
              {typingUsers.length > 0 ? (
                <span className="text-emerald-500 animate-pulse">{typingUsers.join(', ')} is typing...</span>
              ) : "Encrypted Trip Chat • Text & Documents Protected"}
            </p>
          </div>
          
          <div className="relative flex items-center gap-3 px-2.5 py-2 rounded-full">
            <LiquidGlassSurface borderRadius={999} blur={11} distortionScale={-120} className="!absolute inset-0 h-full w-full pointer-events-none" />
            <Link href={`/trips/${tripId}`} className="relative z-10 flex items-center text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-200 bg-zinc-100/80 dark:bg-white/5 hover:bg-zinc-200/70 dark:hover:bg-white/10 px-5 py-2 rounded-full transition-colors border border-zinc-200/80 dark:border-white/10 shadow-sm active:scale-95">
              <ArrowLeft className="h-4 w-4 mr-2" /> Itinerary
            </Link>

            <div className="relative z-10 flex items-center border-l border-zinc-300/60 dark:border-white/15 pl-3">
              <TopBarUserPill embedded onLogout={handleLogout} />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-8 custom-scrollbar z-10 flex flex-col relative">
          {isLoading ? (
            <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 text-emerald-500 animate-spin" /></div>
          ) : messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 animate-in fade-in zoom-in-95 duration-500">
              <div className="h-20 w-20 bg-zinc-100 dark:bg-zinc-900 rounded-full flex items-center justify-center mb-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
                <MessageSquare className="h-8 w-8 text-zinc-400" />
              </div>
              <h3 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight mb-2">Start the conversation</h3>
              <p className="text-zinc-500 dark:text-zinc-400 font-medium max-w-sm text-sm">Say hello to your travel crew and start planning the details of your trip.</p>
            </div>
          ) : (
            <div className="space-y-4 max-w-4xl mx-auto w-full pb-4">
              {messages.map((msg, index) => {
                const isMe = msg.senderId === user.uid;
                const showName = !isMe && (index === 0 || messages[index - 1].senderId !== msg.senderId);
                
                const currentDate = getDateLabel(msg.createdAt);
                const previousDate = index > 0 ? getDateLabel(messages[index - 1].createdAt) : null;
                const showDateDivider = currentDate !== previousDate;

                const isSent = !!msg.createdAt;
                const isSeen = msg.seenBy && msg.seenBy.length > 0;

                return (
                  <div key={msg.id} className="flex flex-col">
                    {showDateDivider && (
                      <div className="flex justify-center my-8">
                        <span className="bg-zinc-200/50 dark:bg-zinc-800/50 text-zinc-500 dark:text-zinc-400 text-[10px] font-bold uppercase tracking-widest px-4 py-1.5 rounded-full border border-zinc-300/50 dark:border-zinc-700/50 backdrop-blur-sm">
                          {currentDate}
                        </span>
                      </div>
                    )}

                    <div
                      id={`msg-${msg.id}`}
                      className={`flex flex-col relative group ${isMe ? "items-end" : "items-start"} mt-2 animate-in fade-in slide-in-from-bottom-2 rounded-2xl transition-all duration-300 ${
                        highlightedMsgId === msg.id
                          ? "bg-emerald-500/15 ring-2 ring-emerald-500/40 px-2 py-1.5 -mx-2"
                          : ""
                      }`}
                    >
                      <SwipeToReplyBubble
                        onReply={() => startReply(msg)}
                        className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                      >
                      <div className={`flex flex-col ${isMe ? "items-end" : "items-start"} w-full`}>
                      {showName && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewingProfile({
                              uid: msg.senderId,
                              fallbackName: memberProfiles[msg.senderId]?.displayName || msg.senderName,
                            })
                          }
                          className="text-[10px] font-bold text-zinc-500 hover:text-emerald-500 uppercase tracking-widest mb-1.5 ml-14 transition-colors text-left"
                        >
                          {memberProfiles[msg.senderId]?.displayName || msg.senderName}
                        </button>
                      )}

                      <div className={`flex items-end gap-2 sm:gap-3 max-w-[88%] sm:max-w-[80%] md:max-w-[70%] min-w-0 relative ${isMe ? 'flex-row-reverse' : ''}`}>
                        
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingProfile({
                                uid: msg.senderId,
                                fallbackName: memberProfiles[msg.senderId]?.displayName || msg.senderName,
                              })
                            }
                            title={`View ${memberProfiles[msg.senderId]?.displayName || msg.senderName}'s profile`}
                            className={`h-9 w-9 rounded-full text-zinc-900 dark:text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-sm mb-1 overflow-hidden transition-all hover:ring-2 hover:ring-emerald-500 ${
                              showName
                                ? 'bg-zinc-200 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 cursor-pointer'
                                : 'opacity-0 pointer-events-none'
                            }`}
                          >
                            {memberProfiles[msg.senderId]?.photoURL ? (
                              <img
                                src={memberProfiles[msg.senderId].photoURL}
                                alt={msg.senderName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              (memberProfiles[msg.senderId]?.displayName || msg.senderName || "Traveler").charAt(0).toUpperCase()
                            )}
                          </button>
                        )}

                        <div 
                          className={`px-3.5 py-3 sm:px-5 sm:py-3.5 rounded-3xl shadow-sm relative cursor-pointer min-w-0 max-w-full ${
                            isMe ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-br-sm" : "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-bl-sm"
                          }`}
                          onDoubleClick={() => setSelectedMessageId((prev) => (prev === msg.id ? null : msg.id))}
                          onTouchStart={() => handleTouchStart(msg.id)}
                          onTouchEnd={handleTouchEnd}
                          onTouchMove={handleTouchEnd}
                        >
                          {msg.replyTo && (() => {
                            const quoteText =
                              decryptedReplies[msg.id] ||
                              msg.replyTo.preview ||
                              (msg.replyTo.hasAttachment ? "Attachment" : "Message");
                            const quoteSender =
                              msg.replyTo.senderId === user.uid
                                ? "You"
                                : msg.replyTo.senderName || "Traveler";
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpToMessage(msg.replyTo!.id);
                                }}
                                className={`w-full text-left mb-2 px-3 py-1.5 rounded-xl border-l-4 border-emerald-500 transition-opacity hover:opacity-90 flex flex-col gap-0.5 ${
                                  isMe
                                    ? "bg-white/10 dark:bg-zinc-900/10"
                                    : "bg-zinc-100 dark:bg-zinc-800/80"
                                }`}
                              >
                                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500 truncate">
                                  {quoteSender}
                                </span>
                                <span
                                  className={`text-xs truncate flex items-center gap-1 ${
                                    isMe
                                      ? "text-white/80 dark:text-zinc-700"
                                      : "text-zinc-600 dark:text-zinc-300"
                                  }`}
                                >
                                  {msg.replyTo.hasAttachment && (
                                    <Paperclip className="h-3 w-3 shrink-0 opacity-75" />
                                  )}
                                  <span className="truncate">{quoteText}</span>
                                </span>
                              </button>
                            );
                          })()}

                          {msg.attachment && (
                            <div className={msg.text || msg.ciphertext ? "mb-2.5" : ""}>
                              <EncryptedChatAttachmentView
                                attachment={msg.attachment}
                                aesKey={tripRoomKey}
                                isMe={isMe}
                                savedToVault={Boolean(savedToVaultIds[msg.id])}
                                onSaveToVault={() => handleSaveAttachmentToVault(msg)}
                              />
                            </div>
                          )}

                          {msg.attachmentExpired && !msg.attachment && (
                            <p className="text-[11px] italic opacity-60 mb-1">
                              Attachment removed after trip ended
                            </p>
                          )}

                          {(() => {
                            const displayBody =
                              msg.e2eeVersion === 2
                                ? msg.ciphertext
                                  ? decryptedTexts[msg.id] ??
                                    (decryptFailedIds[msg.id]
                                      ? "🔒 Sent from an earlier session"
                                      : "Unlocking message...")
                                  : ""
                                : msg.text || "";
                            if (!displayBody) return null;
                            return (
                              <p className="text-[15px] font-medium leading-relaxed break-words whitespace-pre-wrap">
                                {renderMessageText(displayBody)}
                              </p>
                            );
                          })()}
                          
                          {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                            <div className={`absolute -bottom-3 ${isMe ? 'right-2' : 'left-2'} flex gap-1 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 rounded-full px-2 py-0.5 shadow-xl text-xs z-10`}>
                              {Object.entries(msg.reactions).map(([emoji, users]) => (
                                Array.isArray(users) && users.length > 0 && (
                                  <span 
                                    key={emoji} 
                                    onClick={(e) => { e.stopPropagation(); handleReact(msg.id, emoji); }}
                                    className="cursor-pointer hover:scale-125 transition-transform select-none"
                                    title={users.includes(user.uid) ? "Click to remove" : ""}
                                  >
                                    {emoji} {users.length > 1 && <span className="text-[10px] text-zinc-500 font-bold">{users.length}</span>}
                                  </span>
                                )
                              ))}
                            </div>
                          )}
                        </div>

                        {selectedMessageId === msg.id && (
                          <div
                            ref={activeMenuRef}
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute ${
                              index >= messages.length - 2 && index > 0
                                ? "bottom-full mb-2"
                                : "top-full mt-3"
                            } flex flex-col gap-1 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 shadow-2xl rounded-2xl p-2 z-50 animate-in zoom-in-95 duration-100 ${isMe ? 'right-0' : 'left-12'}`}
                          >
                            
                            <div className="flex items-center gap-2 px-2 border-b border-zinc-100 dark:border-white/5 pb-2 mb-1">
                              {REACTION_EMOJIS.map(emoji => (
                                <button key={emoji} onClick={() => handleReact(msg.id, emoji)} className="hover:scale-125 transition-transform p-1.5 text-xl bg-zinc-50 dark:bg-zinc-800 rounded-full">{emoji}</button>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => startReply(msg)}
                              className="flex items-center gap-3 w-full px-3 py-2 text-sm font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-colors"
                            >
                              <Reply className="h-4 w-4 text-emerald-500" /> Reply
                            </button>

                            {isMe && (
                              <button onClick={() => { setInfoMessageId(msg.id); setSelectedMessageId(null); }} className="flex items-center gap-3 w-full px-3 py-2 text-sm font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-colors">
                                <Info className="h-4 w-4 text-zinc-400" /> Message Info
                              </button>
                            )}

                            {isMe && (
                              <button onClick={() => { setMessageToDelete(msg); setSelectedMessageId(null); }} className="flex items-center gap-3 w-full px-3 py-2 text-sm font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors">
                                <Trash2 className="h-4 w-4" /> Delete for everyone
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      
                      <div className={`flex items-center gap-1.5 mt-1.5 ${isMe ? "mr-2" : "ml-12"}`}>
                        <span className="text-[10px] font-bold text-zinc-400">{formatTime(msg.createdAt)}</span>
                        {isMe && (
                          <span className="text-zinc-400">
                            {!isSent ? <Clock className="h-3 w-3" /> : isSeen ? <CheckCheck className="h-3.5 w-3.5 text-emerald-500" /> : <Check className="h-3.5 w-3.5" />}
                          </span>
                        )}
                      </div>
                      </div>
                      </SwipeToReplyBubble>

                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        <div className="bg-white/80 dark:bg-zinc-950/80 backdrop-blur-2xl border-t border-zinc-200 dark:border-white/5 p-2 md:p-6 shrink-0 z-20 sticky bottom-0" onClick={e => e.stopPropagation()}>
          {replyingTo && (
            <div className="max-w-4xl mx-auto mb-2.5 flex items-center justify-between gap-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-emerald-500 px-3.5 py-2.5 animate-in slide-in-from-bottom-2 duration-150">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <Reply className="h-3 w-3" />
                  Replying to {replyingTo.senderId === user.uid ? "yourself" : replyingTo.senderName}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate mt-0.5 flex items-center gap-1">
                  {replyingTo.hasAttachment && <Paperclip className="h-3 w-3 shrink-0 opacity-75" />}
                  <span className="truncate">{replyingTo.preview}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel reply"
                className="h-7 w-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {(pendingFile || uploadError) && (
            <div className="max-w-4xl mx-auto mb-2.5 flex flex-wrap items-center gap-2">
              {pendingFile && (
                <div className="inline-flex items-center gap-2.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-3.5 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  {pendingFile.type.startsWith("image/") ? (
                    <ImageIcon className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <FileText className="h-4 w-4 text-emerald-500 shrink-0" />
                  )}
                  <span className="truncate max-w-[200px] sm:max-w-[300px]">{pendingFile.name}</span>
                  <span className="text-zinc-400 font-medium">{formatBytes(pendingFile.size)}</span>
                  <button
                    type="button"
                    onClick={() => setPendingFile(null)}
                    className="p-0.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
                    title="Remove attachment"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {uploadError && (
                <span className="text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-3 py-1.5 rounded-full">
                  {uploadError}
                </span>
              )}
            </div>
          )}

          <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto relative flex items-end gap-2 md:gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx,.xls"
              onChange={handleFileSelect}
              className="hidden"
            />
            
            <div className="relative flex-1 flex items-center">
              {showEmojiPicker && (
                <div className="absolute bottom-full mb-2 md:mb-4 left-0 z-50 shadow-2xl animate-in slide-in-from-bottom-2">
                  <EmojiPicker 
                    onEmojiClick={(emojiData) => { 
                      handleInputText(newMessage + emojiData.emoji); 
                      setShowEmojiPicker(false); 
                    }}
                    theme={"auto" as any}
                    width={isMobile && typeof window !== "undefined" ? window.innerWidth - 16 : 350}
                    height={400}
                  />
                </div>
              )}

              <button type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="absolute left-1.5 md:left-3 bottom-[8px] md:bottom-3 text-zinc-400 hover:text-emerald-500 transition-colors p-2">
                <Smile className="h-5 w-5 md:h-6 md:w-6" />
              </button>

              {!isExpiredTrip && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach PDF, image, or document (max 10 MB)"
                  className="absolute left-9 md:left-12 bottom-[8px] md:bottom-3 text-zinc-400 hover:text-emerald-500 transition-colors p-2"
                >
                  <Paperclip className="h-5 w-5 md:h-5 md:w-5" />
                </button>
              )}

              <textarea
                ref={textareaRef}
                value={newMessage}
                onChange={(e) => handleInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
                    e.preventDefault();
                    handleSendMessage(e);
                  }
                }}
                placeholder={isMobile ? "Message..." : "Type your message... (Shift+Enter for new line)"}
                className={`w-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-3xl md:rounded-[28px] ${isExpiredTrip ? "pl-12 md:pl-14" : "pl-20 md:pl-24"} pr-4 md:pr-6 py-3 md:py-4 outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium text-sm md:text-base text-zinc-900 dark:text-white placeholder-zinc-500 resize-none ${isScrolled ? 'overflow-y-auto' : 'overflow-hidden'} min-h-[44px] md:min-h-[56px] max-h-[120px] leading-tight md:leading-[24px] custom-scrollbar`}
                rows={1}
                style={{ height: newMessage ? undefined : (isMobile ? '44px' : '56px') }}
              />
            </div>

            <button
              type="submit"
              disabled={(!newMessage.trim() && !pendingFile) || isUploadingFile}
              className="h-[44px] w-[44px] md:h-[56px] md:w-[56px] shrink-0 bg-emerald-500 text-white dark:text-zinc-950 rounded-full flex items-center justify-center hover:bg-emerald-400 transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] disabled:opacity-50 disabled:shadow-none disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 active:scale-95 group mb-[0px]"
            >
              {isUploadingFile ? (
                <Loader2 className="h-5 w-5 md:h-6 md:w-6 animate-spin" />
              ) : (
                <Send className="h-5 w-5 md:h-6 w-6 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform" />
              )}
            </button>
          </form>
        </div>

      </div>

      <ConfirmDialog
        isOpen={Boolean(messageToDelete)}
        title="Delete Message?"
        message={
          messageToDelete?.attachment
            ? `Delete this message and its attachment "${messageToDelete.attachment.fileName || "Encrypted document"}" for everyone?`
            : "Delete this message for everyone? This cannot be undone."
        }
        confirmText="Delete for Everyone"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeletingMessage}
        onConfirm={handleConfirmDeleteMessage}
        onCancel={() => setMessageToDelete(null)}
      />

      <TravelerBioModal
        isOpen={Boolean(viewingProfile)}
        uid={viewingProfile?.uid || null}
        fallbackName={viewingProfile?.fallbackName}
        initialProfile={viewingProfile?.uid ? memberProfiles[viewingProfile.uid] : null}
        isSelf={viewingProfile?.uid === user?.uid}
        onClose={() => setViewingProfile(null)}
      />

      {user && (
        <E2eeModal
          isOpen={isE2eeModalOpen}
          onClose={() => setIsE2eeModalOpen(false)}
          uid={user.uid}
          myKeyId={myIdentity?.keyId}
          scopeTitle={`Trip Group: ${tripName}`}
          statusText={
            keySyncStatus === "ready"
              ? "Active AES-256-GCM encryption enabled for your trip crew."
              : "Connecting secure trip workspace..."
          }
          onKeyRestored={() => setKeyRestoreTick((t) => t + 1)}
        />
      )}
    </div>
  );
}