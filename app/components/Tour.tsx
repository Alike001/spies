"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

export type TourStep = { target: string; title: string; body: string };

/**
 * Coach marks: dims the page, cuts a spotlight around one feature (found by `data-tour`),
 * and explains it in a card beside it. Runs once per tour id; `useTour().start()` replays it.
 */
export function Tour({ id, steps, open, onClose }: { id: string; steps: TourStep[]; open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = steps[i];

  const measure = useCallback(() => {
    const el = step && document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  useEffect(() => {
    if (!open) return;
    setI(0);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !step) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    const t = setTimeout(measure, 380);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step, measure]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight" || e.key === "Enter") next();
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  function close() {
    localStorage.setItem(`spies.tour.${id}`, "done");
    onClose();
  }
  function next() {
    if (i === steps.length - 1) close();
    else setI(i + 1);
  }

  if (!open || !step) return null;
  const pad = 8;
  const hole = rect && { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  // Place the card below the target if there is room, else above; centre it when the target is huge.
  const vw = typeof window === "undefined" ? 1200 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const cardW = Math.min(340, vw - 24);
  let top = vh / 2 - 90;
  let left = vw / 2 - cardW / 2;
  if (hole) {
    const H = 270; // card height budget
    const below = hole.top + hole.height + 12;
    const above = hole.top - 12 - H;
    left = Math.min(vw - cardW - 12, Math.max(12, hole.left + hole.width / 2 - cardW / 2));
    if (hole.height > vh * 0.6) top = Math.min(vh - H, Math.max(12, hole.top + 24));
    else if (below + H < vh) top = below;
    else if (above > 12) top = above;
    else {
      // No room above or below: sit beside the target.
      top = Math.min(vh - H, Math.max(12, hole.top));
      left = hole.left - cardW - 12 > 12 ? hole.left - cardW - 12 : Math.min(vw - cardW - 12, hole.left + hole.width + 12);
    }
  }
  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={`Guided tour: ${step.title}`}>
      <div className="absolute inset-0" onClick={close} />
      <motion.div
        className="pointer-events-none absolute rounded-xl border-2 border-brass shadow-[0_0_0_9999px_rgba(6,7,9,.72),0_0_30px_rgba(255,210,8,.35)]"
        initial={false}
        animate={hole ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height, opacity: 1 } : { top: vh / 2, left: vw / 2, width: 0, height: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
      />
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          style={{ top, left, width: cardW }}
          className="absolute rounded-xl border border-brass/50 bg-[#1b1c20] p-5 shadow-2xl"
        >
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-brass">Tour · {i + 1} of {steps.length}</p>
          <h3 className="mt-1.5 font-display text-xl font-bold">{step.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#c9c9c3]">{step.body}</p>
          <div className="mt-4 flex items-center justify-between">
            <button onClick={close} className="text-xs text-muted hover:text-text">Skip tour</button>
            <div className="flex gap-2">
              {i > 0 && <button onClick={() => setI(i - 1)} className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-raised">Back</button>}
              <button onClick={next} autoFocus className="rounded-md bg-brass px-4 py-1.5 text-sm font-bold text-ink hover:bg-[#ffe055]">{i === steps.length - 1 ? "Let's play" : "Next"}</button>
            </div>
          </div>
          <div className="mt-3 flex gap-1">{steps.map((_, n) => <span key={n} className={`h-1 flex-1 rounded-full ${n <= i ? "bg-brass" : "bg-raised"}`} />)}</div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Opens a tour automatically on the first visit (after `delay`), and lets a button replay it. */
export function useTour(id: string, auto = true, delay = 900) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!auto || localStorage.getItem(`spies.tour.${id}`) === "done") return;
    const t = setTimeout(() => setOpen(true), delay);
    return () => clearTimeout(t);
  }, [id, auto, delay]);
  return { open, start: () => setOpen(true), close: () => setOpen(false) };
}
