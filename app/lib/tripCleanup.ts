import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";

interface CloudinaryAssetRef {
  publicId: string;
  resourceType?: string;
}

const activeExpiryCleanups = new Set<string>();

export function getLocalTodayStr(): string {
  const today = new Date();
  const localMonth = String(today.getMonth() + 1).padStart(2, "0");
  const localDay = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${localMonth}-${localDay}`;
}

export function isTripExpired(endDate?: string): boolean {
  if (!endDate) return false;
  return endDate < getLocalTodayStr();
}

async function deleteCloudinaryAssets(assets: CloudinaryAssetRef[]) {
  if (assets.length === 0) return;
  try {
    await fetch("/api/cloudinary/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assets }),
    });
  } catch (err) {
    console.error("Failed deleting Cloudinary assets:", err);
  }
}

async function collectTripCloudinaryAssets(tripId: string) {
  const [vaultSnap, messagesSnap] = await Promise.all([
    getDocs(collection(db, "trips", tripId, "vault")),
    getDocs(collection(db, "trips", tripId, "messages")),
  ]);

  const assetsMap = new Map<string, CloudinaryAssetRef>();

  vaultSnap.docs.forEach((d) => {
    const data = d.data();
    // Preserve assets shared from a user's permanent Personal Vault when trips expire or get deleted.
    if (data?.publicId && data?.fromPersonalVault !== true) {
      assetsMap.set(data.publicId, {
        publicId: data.publicId,
        resourceType: data.resourceType || "image",
      });
    }
  });

  messagesSnap.docs.forEach((d) => {
    const data = d.data();
    const att = data?.attachment;
    if (att?.publicId) {
      assetsMap.set(att.publicId, {
        publicId: att.publicId,
        resourceType: att.resourceType || "image",
      });
    }
  });

  return {
    vaultDocs: vaultSnap.docs,
    messageDocs: messagesSnap.docs,
    assets: Array.from(assetsMap.values()),
  };
}

/**
 * Deletes a Cloudinary file only if no remaining Vault doc or Chat message in the trip references it.
 */
export async function deleteCloudinaryAssetIfUnused(
  tripId: string,
  publicId: string,
  resourceType: string,
  excluding: { collection: "vault" | "messages"; docId: string }
) {
  if (!publicId) return;

  const [vaultSnap, messagesSnap] = await Promise.all([
    getDocs(collection(db, "trips", tripId, "vault")),
    getDocs(collection(db, "trips", tripId, "messages")),
  ]);

  const isFromPersonalVault =
    excluding.collection === "vault" &&
    vaultSnap.docs.some(
      (d) => d.id === excluding.docId && d.data()?.fromPersonalVault === true
    );

  if (isFromPersonalVault) {
    return;
  }

  const referencedInVault = vaultSnap.docs.some(
    (d) =>
      !(excluding.collection === "vault" && d.id === excluding.docId) &&
      d.data()?.publicId === publicId
  );

  const referencedInMessages = messagesSnap.docs.some(
    (d) =>
      !(excluding.collection === "messages" && d.id === excluding.docId) &&
      d.data()?.attachment?.publicId === publicId
  );

  if (!referencedInVault && !referencedInMessages) {
    await deleteCloudinaryAssets([{ publicId, resourceType }]);
  }
}

/**
 * Clears all uploaded documents from Cloudinary and Firestore (Vault docs + Chat attachments)
 * once a trip has expired. Keeps text chat history intact with a cleared-attachment notice.
 */
export async function cleanupTripDocumentsOnExpiry(tripId: string) {
  if (!tripId || activeExpiryCleanups.has(tripId)) return;
  activeExpiryCleanups.add(tripId);

  try {
    const { vaultDocs, messageDocs, assets } = await collectTripCloudinaryAssets(tripId);

    if (assets.length > 0) {
      await deleteCloudinaryAssets(assets);
    }

    const vaultDeletes = vaultDocs.map((d) => deleteDoc(d.ref));

    const messageUpdates = messageDocs
      .filter((d) => Boolean(d.data()?.attachment))
      .map((d) => {
        const data = d.data();
        const hasText = typeof data?.text === "string" && data.text.trim().length > 0;
        if (hasText) {
          return updateDoc(d.ref, {
            attachment: deleteField(),
            attachmentExpired: true,
          });
        }
        return deleteDoc(d.ref);
      });

    await Promise.allSettled([...vaultDeletes, ...messageUpdates]);

    await updateDoc(doc(db, "trips", tripId), {
      docsCleanedOnExpiry: true,
    }).catch(() => {});
  } catch (err) {
    console.error("Failed cleaning expired trip documents:", err);
  } finally {
    activeExpiryCleanups.delete(tripId);
  }
}

/**
 * Permanently deletes a trip from History along with all Cloudinary files,
 * subcollections (vault, messages, typing, hotel_polls), and linked root records.
 */
export async function deleteTripCompletely(tripId: string) {
  const { vaultDocs, messageDocs, assets } = await collectTripCloudinaryAssets(tripId);

  if (assets.length > 0) {
    await deleteCloudinaryAssets(assets);
  }

  const [typingSnap, pollsSnap, activitiesSnap, packingSnap, expensesSnap] =
    await Promise.all([
      getDocs(collection(db, "trips", tripId, "typing")),
      getDocs(collection(db, "trips", tripId, "hotel_polls")),
      getDocs(query(collection(db, "activities"), where("tripId", "==", tripId))),
      getDocs(query(collection(db, "packingList"), where("tripId", "==", tripId))),
      getDocs(query(collection(db, "expenses"), where("tripId", "==", tripId))),
    ]);

  const allDeletes = [
    ...vaultDocs.map((d) => deleteDoc(d.ref)),
    ...messageDocs.map((d) => deleteDoc(d.ref)),
    ...typingSnap.docs.map((d) => deleteDoc(d.ref)),
    ...pollsSnap.docs.map((d) => deleteDoc(d.ref)),
    ...activitiesSnap.docs.map((d) => deleteDoc(d.ref)),
    ...packingSnap.docs.map((d) => deleteDoc(d.ref)),
    ...expensesSnap.docs.map((d) => deleteDoc(d.ref)),
  ];

  await Promise.allSettled(allDeletes);
  await deleteDoc(doc(db, "trips", tripId));
}

