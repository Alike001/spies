"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { RefereeEntry } from "@/hooks/useReferee";

export type BattleMoment = {
  handle: string;
  attacker: number;
  defender: number;
  from: number;
  to: number;
  stage: RefereeEntry["stage"];
  verdict?: number;
  settledAt?: number;
};

const stages = ["FHE verdict", "KMS decrypt", "On-chain proof"];
const activeStep = (stage: BattleMoment["stage"]) =>
  stage === "computing" ? 0 : stage === "decrypting" ? 1 : stage === "settling" ? 2 : stage === "settled" ? 3 : -1;

const practiceStages = ["Ranks meet", "Referee decides", "Board updates"];

export function BattleCinematic({ moment, result, tone, onSkip, practice = false }: {
  moment: BattleMoment | null;
  result: string | null;
  tone: "win" | "loss" | "neutral";
  onSkip: () => void;
  /** Practice mode: same show, honest labels (judged in the browser, nothing on-chain). */
  practice?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const step = moment ? activeStep(moment.stage) : -1;
  const isResult = moment?.stage === "settled";
  const title = moment?.stage === "failed" ? "The referee is retrying" :
    isResult ? result ?? "Battle settled" :
    moment?.stage === "settling" ? practice ? "The board updates" : "Settling the result on Sepolia" :
    moment?.stage === "decrypting" ? practice ? "The referee decides" : "The KMS is reading the verdict" : practice ? "Two hidden ranks meet" : "Two encrypted ranks meet";
  const resultColor = tone === "win" ? "border-win text-win" : tone === "loss" ? "border-loss text-loss" : "border-brass text-brass";

  // Practice battles resolve instantly: a small banner over the board, never a curtain over it.
  if (practice) {
    return (
      <AnimatePresence>
        {moment && (
          <motion.div
            key={moment.handle}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3"
            aria-live="polite"
          >
            <div className={`flex items-center gap-3 rounded-full border bg-ink/90 px-4 py-2 shadow-2xl backdrop-blur ${isResult ? resultColor : "border-brass/40 text-text"}`}>
              <span className="text-[10px] font-bold uppercase tracking-[.2em] text-steel">Battle</span>
              <span className="font-display text-base font-extrabold sm:text-lg">{title}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {moment && (
        <motion.div
          key={moment.handle}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden rounded-xl bg-[#090b0d]/45 px-4 text-center"
          aria-live="polite"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_15%,#090b0d_78%)]" />
          {!isResult && (
            <motion.div
              className="absolute h-48 w-48 rounded-full border border-brass/55 shadow-[0_0_45px_#ffd20833,inset_0_0_35px_#ffd20822] sm:h-56 sm:w-56"
              animate={reduceMotion ? {} : { rotate: 360 }}
              transition={{ duration: 14, ease: "linear", repeat: Infinity }}
            >
              <div className="absolute inset-3 rounded-full border border-dashed border-steel/70" />
              <div className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-brass shadow-[0_0_15px_#ffd208]" />
            </motion.div>
          )}
          <div className="relative z-10 max-w-md">
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-steel">{practice ? "Practice battle · judged in your browser" : "On-chain battle · ranks concealed"}</p>
            <AnimatePresence mode="wait">
              <motion.h2
                key={title}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: isResult ? 1.4 : 1 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={reduceMotion ? { duration: 0.1 } : { type: "spring", stiffness: 260, damping: 20 }}
                className={`mt-3 rounded-lg bg-ink/90 px-5 py-3 font-display text-xl font-extrabold shadow-2xl sm:text-3xl ${isResult ? `border-4 ${resultColor}` : "border border-brass/40 text-text"}`}
              >
                {title}
              </motion.h2>
            </AnimatePresence>
            {!practice && <p className="mt-3 break-all font-mono text-[10px] text-steel/90">ciphertext {moment.handle.slice(0, 14)}…{moment.handle.slice(-10)}</p>}
            <div className="mt-3 grid grid-cols-3 gap-1.5 sm:mt-5">
              {(practice ? practiceStages : stages).map((label, index) => (
                <span key={label} className={`rounded border px-1.5 py-2 text-[10px] font-semibold sm:text-xs ${step > index ? "border-win/50 bg-win/15 text-win" : step === index ? "border-brass/60 bg-brass/15 text-brass" : "border-line bg-ink/75 text-muted"}`}>
                  {step > index ? "✓ " : ""}{label}
                </span>
              ))}
            </div>
            <p className="mt-3 hidden text-xs text-muted sm:block">{practice ? "On Sepolia, this verdict is computed on encrypted ranks and signed by the KMS." : isResult ? "The on-chain verdict is final. Piece ranks stay hidden during play." : "The result appears when the real KMS proof and transaction complete."}</p>
          </div>
          <button type="button" onClick={onSkip} className="pointer-events-auto absolute bottom-3 right-3 z-10 rounded border border-line bg-ink/95 px-3 py-1.5 text-xs font-semibold text-text hover:border-brass focus-visible:outline-2 focus-visible:outline-brass">
            Skip animation
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
