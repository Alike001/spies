"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Board, type BoardProps } from "./Board";
import type { BattleMoment } from "./BattleCinematic";

const BoardScene = dynamic(() => import("./three/BoardScene"), {
  ssr: false,
  loading: () => <div className="grid aspect-[9/7] w-full place-items-center rounded-xl border border-line bg-[#14120f] text-sm text-muted">Lighting the battlefield…</div>,
});

type View = "3d" | "flat";

export function GameBoard(props: BoardProps & { battle?: BattleMoment | null }) {
  const [canRender3D, setCanRender3D] = useState(false);
  const [view, setView] = useState<View>("3d");
  const [showRanks, setShowRanks] = useState(true);
  useEffect(() => {
    setShowRanks(localStorage.getItem("spies.ranks") !== "off");
    const saved = localStorage.getItem("spies.view");
    if (saved === "flat" || new URLSearchParams(window.location.search).get("view") === "2d") setView("flat");
    try {
      setCanRender3D(!!document.createElement("canvas").getContext("webgl2"));
    } catch {
      setCanRender3D(false);
    }
  }, []);
  const toggleRanks = () => setShowRanks((on) => {
    localStorage.setItem("spies.ranks", on ? "off" : "on");
    return !on;
  });
  const choose = (next: View) => {
    localStorage.setItem("spies.view", next);
    setView(next);
  };
  const flat = !canRender3D || view === "flat";
  const pill = (on: boolean) => `rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-brass ${on ? "bg-[#f4ecdb] text-ink" : "text-muted hover:text-text"}`;
  return <div className="min-w-0">
    {flat ? <Board {...props} showRanks={showRanks} /> : <BoardScene {...props} showRanks={showRanks} />}
    <div className="mt-2 flex items-center justify-between gap-2">
      {canRender3D ? <div className="flex rounded-full border border-white/10 p-0.5" role="group" aria-label="Board view">
        <button type="button" aria-pressed={!flat} onClick={() => choose("3d")} className={pill(!flat)}>3D</button>
        <button type="button" aria-pressed={flat} onClick={() => choose("flat")} className={pill(flat)}>Flat</button>
      </div> : <span />}
      <button type="button" data-tour="ranks" aria-pressed={showRanks} onClick={toggleRanks} className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-muted hover:border-white/30 hover:text-text focus-visible:outline-2 focus-visible:outline-brass">{showRanks ? "Hide my rank labels" : "Show my rank labels"}</button>
    </div>
  </div>;
}
