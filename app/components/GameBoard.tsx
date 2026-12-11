"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Board, type BoardProps } from "./Board";
import type { BattleMoment } from "./BattleCinematic";

const BoardScene = dynamic(() => import("./three/BoardScene"), {
  ssr: false,
  loading: () => <div className="grid aspect-[9/7] w-full place-items-center rounded-xl border border-line bg-[#121416] text-sm text-muted">Lighting the battlefield…</div>,
});

export function GameBoard(props: BoardProps & { battle?: BattleMoment | null; cameraResetKey?: number }) {
  const [use3D, setUse3D] = useState(false);
  const [resetViewKey, setResetViewKey] = useState(0);
  const [showRanks, setShowRanks] = useState(true);
  useEffect(() => {
    setShowRanks(localStorage.getItem("spies.ranks") !== "off");
  }, []);
  const toggleRanks = () => setShowRanks((on) => {
    localStorage.setItem("spies.ranks", on ? "off" : "on");
    return !on;
  });
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "2d") return;
    try {
      const canvas = document.createElement("canvas");
      setUse3D(!!canvas.getContext("webgl2"));
    } catch {
      setUse3D(false);
    }
  }, []);
  if (!use3D) return <Board {...props} />;
  return <div className="relative min-w-0">
    <BoardScene {...props} showRanks={showRanks} resetViewKey={resetViewKey + (props.cameraResetKey ?? 0)} />
    <button type="button" data-tour="ranks" aria-pressed={showRanks} onClick={toggleRanks} className="absolute bottom-3 left-3 rounded-md border border-[#a38342]/60 bg-[#17181b]/90 px-3 py-1.5 text-xs font-semibold text-[#efe6d2] shadow-lg hover:bg-[#272729] focus-visible:outline-2 focus-visible:outline-brass">{showRanks ? "Hide rank labels" : "Show rank labels"}</button>
    <button type="button" onClick={() => setResetViewKey((n) => n + 1)} className="absolute bottom-3 right-3 rounded-md border border-[#a38342]/60 bg-[#17181b]/90 px-3 py-1.5 text-xs font-semibold text-[#efe6d2] shadow-lg hover:bg-[#272729] focus-visible:outline-2 focus-visible:outline-brass">Reset view</button>
  </div>;
}
