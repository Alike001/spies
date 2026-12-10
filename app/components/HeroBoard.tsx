"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";

/** A looping, illustrative mini-battle: your spy attacks a hidden enemy piece; the referee stamps the verdict. */
const STEPS = ["idle", "move", "judging", "verdict"] as const;

export function HeroBoard() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1600);
    return () => clearInterval(t);
  }, []);
  const phase = STEPS[step];
  const cols = 7;
  const rows = 5;
  const enemy = new Set([1, 2, 4, 5, 8, 10, 12]);
  const mine = new Set([22, 24, 26, 29, 30, 32, 33]);
  const attackerFrom = 24;
  const target = 10;
  const attackerAt = phase === "idle" ? attackerFrom : 17;

  return (
    <div className="relative rounded-2xl border border-line bg-surface/80 p-4 shadow-2xl shadow-black/50">
      <div className="mb-3 flex items-center justify-between text-xs text-muted">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-steel" /> Enemy: ranks hidden
        </span>
        <span className="flex items-center gap-2">
          You: only you see yours <span className="h-2 w-2 rounded-full bg-brass" />
        </span>
      </div>
      <div className="board-grid relative grid gap-1.5 rounded-xl p-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
        {Array.from({ length: cols * rows }, (_, i) => {
          const isEnemy = enemy.has(i) && !(phase === "verdict" && i === target);
          const isMine = mine.has(i) && i !== attackerFrom;
          const isAttacker = i === attackerAt;
          return (
            <div key={i} className="relative aspect-square rounded-md bg-white/[0.02]">
              {isEnemy && (
                <motion.div
                  className={`absolute inset-0.5 rounded-md border border-steel/40 bg-gradient-to-br from-[#26324d] to-[#1a2236] ${
                    i === target && phase === "judging" ? "ring-2 ring-brass" : ""
                  }`}
                  animate={i === target && phase === "judging" ? { x: [0, -2, 2, -2, 0] } : {}}
                  transition={{ duration: 0.4, repeat: phase === "judging" ? Infinity : 0 }}
                >
                  <span className="absolute inset-0 grid place-items-center text-[10px] font-bold text-steel/70">?</span>
                </motion.div>
              )}
              {isMine && (
                <div className="absolute inset-0.5 grid place-items-center rounded-md border border-brass/40 bg-gradient-to-br from-[#3a3214] to-[#221e0d] text-[9px] font-bold text-brass">
                  {["PVT", "CPT", "★★", "MAJ", "PVT", "FLG", "COL"][[22, 24, 26, 29, 30, 32, 33].indexOf(i)]}
                </div>
              )}
              {isAttacker && (
                <motion.div
                  layoutId="attacker"
                  className="absolute inset-0.5 z-10 grid place-items-center rounded-md border border-brass bg-brass text-[9px] font-extrabold text-ink"
                >
                  SPY
                </motion.div>
              )}
            </div>
          );
        })}
        <AnimatePresence mode="wait">
          {(phase === "judging" || phase === "verdict") && (
            <motion.div
              key={phase}
              initial={{ opacity: 0, scale: 1.4, rotate: -8 }}
              animate={{ opacity: 1, scale: 1, rotate: -4 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className="pointer-events-none absolute inset-0 grid place-items-center"
            >
              {phase === "judging" ? (
                <span className="rounded-md border border-line bg-ink/90 px-4 py-2 text-sm font-semibold text-text">
                  The referee is deciding…
                </span>
              ) : (
                <span className="rounded-md border-4 border-win bg-ink/90 px-5 py-2 font-display text-3xl font-extrabold tracking-tight text-win">
                  VICTORY
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-3 text-center text-xs text-muted">
        {phase === "verdict"
          ? "Your spy took down a hidden general. Its rank stayed secret during the clash."
          : "Ranks are encrypted on-chain. The blockchain compares them and announces only the result."}
      </p>
    </div>
  );
}
