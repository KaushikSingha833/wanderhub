import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { summarize } from "./story";

// Fetch only when the viewer opens Wrapped. Never request chat, GPS history or vault documents.
export async function loadStory(tripId: string) {
  const uid = auth.currentUser?.uid;
  if (!uid || !tripId || tripId.includes("/")) throw new Error("Unavailable");
  const trip = (await getDoc(doc(db, "trips", tripId))).data();
  if (!trip || !Array.isArray(trip.members) || !trip.members.includes(uid) || auth.currentUser?.uid !== uid)
    throw new Error("Unavailable");
  const [activities, expenses, polls] = await Promise.all(
    [
      query(collection(db, "activities"), where("tripId", "==", tripId)),
      query(collection(db, "expenses"), where("tripId", "==", tripId)),
      collection(db, "trips", tripId, "hotel_polls"),
    ].map((q) =>
      getDocs(q)
        .then((snap) => snap.docs.map((d) => d.data()))
        .catch(() => null),
    ),
  );
  if (auth.currentUser?.uid !== uid) throw new Error("Unavailable");
  return summarize(trip, { activities, expenses, polls });
}
