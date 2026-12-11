"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import type { RefereeEntry } from "@/hooks/useReferee";
import { explorerTx } from "@/lib/contracts";
import type { BattleLog } from "@/hooks/useBattles";

const VERDICT_LABEL = ["Attacker won", "Defender held", "Both fell", "Flag captured", "Attacker's flag lost"];

const STAGES: RefereeEntry["stage"][] = ["decrypting", "settling", "settled"];
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

/**
 * Makes the invisible visible: for every encrypted result the chain produces, shows the ciphertext
 * handle, the threshold-KMS decryption and the on-chain signature check, step by step.
 */
export function RefereeFeed({ feed, history = [] }: { feed: RefereeEntry[]; history?: BattleLog[] }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">The referee, live</h2>
        <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-win">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-win" /> on-chain
        </span>
      </div>
      {feed.length === 0 && history.length > 0 ? (
        <>
          <p className="mt-2 text-xs text-muted">Every battle in this game, judged on encrypted ranks. Each verdict was signed by the KMS and checked on-chain.</p>
          <ol className="mt-3 space-y-1.5">
            {history.map((b, i) => (
              <li key={b.tx} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-ink/60 px-3 py-2 text-xs">
                <span><span className="font-mono text-muted">#{i + 1}</span> <span className="font-semibold text-text">{VERDICT_LABEL[b.verdict] ?? "Verdict"}</span></span>
                <a href={explorerTx(b.tx)} target="_blank" rel="noreferrer" className="text-win hover:underline">Signature ✓ →</a>
              </li>
            ))}
          </ol>
        </>
      ) : feed.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          When pieces clash, you&apos;ll see the encrypted verdict here, then its KMS-signed decryption, then the signature check on-chain.
          Ranks stay hidden during play. After the game, anyone can reveal them for an audit.
        </p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          <AnimatePresence initial={false}>
            {feed.map((e) => {
              const n = e.stage === "failed" ? -1 : STAGES.indexOf(e.stage);
              return (
                <motion.li key={e.key} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg border border-line bg-ink/60 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text">{e.label}</span>
                    {e.clear && (
                      <span className={clsx("rounded px-1.5 py-0.5 font-bold", /LOST|DEFENDER|ILLEGAL|NOT/.test(e.clear) ? "bg-loss/15 text-loss" : "bg-win/15 text-win")}>
                        {e.clear}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 font-mono text-[10.5px] text-steel">ciphertext {short(e.handle)}</p>
                  <div className="mt-2 grid grid-cols-3 gap-1">
                    {["FHE verdict", "KMS decrypt", "Signature ✓"].map((label, i) => (
                      <span
                        key={label}
                        className={clsx(
                          "rounded px-1.5 py-1 text-center text-[10px]",
                          e.stage === "failed" ? "animate-pulse bg-[#3a2f12] text-[#e9c46a]" : i <= n ? "bg-brass/15 text-brass" : i === n + 1 ? "animate-pulse bg-raised text-muted" : "bg-raised/60 text-muted/60",
                        )}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                  {e.stage === "failed" && <p className="mt-2 text-[10px] text-[#e9c46a]">The Zama network didn&apos;t answer yet. Retrying automatically…</p>}
                  {(e.proofBytes || e.tx) && (
                    <p className="mt-2 flex justify-between text-[10px] text-muted">
                      {e.proofBytes ? <span>KMS proof {e.proofBytes} bytes</span> : <span />}
                      {e.tx && (
                        <a href={explorerTx(e.tx)} target="_blank" rel="noreferrer" className="text-steel hover:underline">
                          settled tx →
                        </a>
                      )}
                    </p>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}
