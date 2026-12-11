"use client";

import { useEffect, useState } from "react";
import { isMuted, setMuted, play } from "@/lib/sound";

export function MuteButton() {
  const [muted, setM] = useState(false);
  useEffect(() => {
    setM(isMuted());
  }, []);
  return (
    <button
      onClick={() => {
        setMuted(!muted);
        setM(!muted);
        if (muted) play("tap");
      }}
      aria-label={muted ? "Unmute sounds" : "Mute sounds"}
      title={muted ? "Sound off" : "Sound on"}
      className="rounded px-2.5 py-2 text-muted transition hover:bg-raised hover:text-text focus-visible:outline-2 focus-visible:outline-brass"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        {muted ? <path d="m16 9 5 6m0-6-5 6" /> : <><path d="M15.5 9a4 4 0 0 1 0 6" /><path d="M18 6a8 8 0 0 1 0 12" /></>}
      </svg>
    </button>
  );
}
