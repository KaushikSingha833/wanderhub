"use client";

import { useEffect, useState } from "react";
import AeroBrandWordmark from "./AeroBrandWordmark";
import { loadStory } from "./wrapped/loadStory";
import { type Story } from "./wrapped/story";
import { StoryPlayer, WrappedDialog } from "./wrapped/StoryPlayer";

interface Props {
  tripId: string;
  onClose: () => void;
  isOpen: boolean;
}

function Recap({ tripId, onClose }: Omit<Props, "isOpen">) {
  const [attempt, setAttempt] = useState(0);
  const [story, setStory] = useState<Story | null>(null);
  const [failed, setFailed] = useState(false);
  const [partial, setPartial] = useState(false);
  useEffect(() => {
    let active = true;
    loadStory(tripId)
      .then((data) => {
        if (active) setStory(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [tripId, attempt]);
  function retry() {
    setFailed(false);
    setStory(null);
    setAttempt((i) => i + 1);
  }
  return (
    <WrappedDialog onClose={onClose}>
      {story && (!story.missing.length || partial) ? (
        <StoryPlayer story={story} onClose={onClose} />
      ) : (
        <div className="aw-notice">
          <AeroBrandWordmark className="aw-logo" />
          <h2 role="status">
            {failed
              ? "We couldn’t open this trip"
              : story
                ? "Part of your recap is missing"
                : "Gathering your trip highlights…"}
          </h2>
          {failed && <p>Check your connection and make sure you still have access to this trip.</p>}
          {story && (
            <>
              <p>
                Unavailable data includes {story.missing.join(", ")}. You can watch the available chapters
                or try loading again.
              </p>
              <button className="aw-primary" onClick={() => setPartial(true)}>
                Watch available chapters
              </button>
            </>
          )}
          {(failed || story) && <button onClick={retry}>Try again</button>}
          <button onClick={onClose}>Close</button>
        </div>
      )}
    </WrappedDialog>
  );
}
export default function TripWrappedModal({ isOpen, tripId, onClose }: Props) {
  return isOpen ? <Recap key={tripId} tripId={tripId} onClose={onClose} /> : null;
}
