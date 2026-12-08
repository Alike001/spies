"use client";

import { useEffect, useState } from "react";
import { isMuted, setMuted, play } from "@/lib/sound";

export function MuteButton() {
  const [muted, setM] = useState(false);
  useEffect(() => setM(isMuted()), []);
  return (
    <button
      onClick={() => {
        setMuted(!muted);
        setM(!muted);
        if (muted) play("tap");
      }}
      aria-label={muted ? "Unmute sounds" : "Mute sounds"}
      title={muted ? "Sound off" : "Sound on"}
      className="rounded px-2.5 py-2 text-muted transition hover:bg-raised hover:text-text"
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
