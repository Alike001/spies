"use client";

import { AnimatePresence, motion } from "motion/react";

export function Stamp({ text, tone, onDone }: { text: string | null; tone: "win" | "loss" | "neutral"; onDone?: () => void }) {
  const color = tone === "win" ? "border-win text-win" : tone === "loss" ? "border-loss text-loss" : "border-text text-text";
  return (
    <AnimatePresence onExitComplete={onDone}>
      {text && (
        <motion.div
          key={text}
          initial={{ opacity: 0, scale: 2, rotate: -14 }}
          animate={{ opacity: 1, scale: 1, rotate: -6 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 300, damping: 16 }}
          className="pointer-events-none absolute inset-0 z-30 grid place-items-center"
        >
          <span className={`rounded-lg border-[5px] bg-ink/90 px-6 py-3 font-display text-4xl font-extrabold tracking-tight shadow-2xl sm:text-5xl ${color}`}>
            {text}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
