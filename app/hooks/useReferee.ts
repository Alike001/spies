"use client";
/**
 * The client half of the referee: whenever the chain has an encrypted result waiting
 * (Army Proof, battle verdict, flag-run check), fetch its KMS-signed public decryption
 * and submit it. Anyone may submit; the contract checks the signature, so nobody can lie.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useDecryptPublicValues } from "@zama-fhe/react-sdk";
import type { Hex } from "viem";
import { Phase, useSpiesWrite, type GameView, type PieceView } from "./useSpies";
import { judge, type VerdictCode, errMsg } from "@/lib/game";

export type BattleEvent = { attacker: number; defender: number; verdict: VerdictCode; at: number };
/** One entry of the referee feed: an encrypted value, its KMS-signed decryption, and the settling tx. */
export type RefereeEntry = {
  key: string;
  kind: "proof" | "battle" | "flagrun";
  label: string;
  handle: string;
  stage: "computing" | "decrypting" | "settling" | "settled" | "failed";
  clear?: string;
  proofBytes?: number;
  tx?: string;
  attacker?: number;
  defender?: number;
  from?: number;
  to?: number;
  verdict?: VerdictCode;
  settledAt?: number;
  at: number;
};

const VERDICT_NAMES = ["ATTACKER WINS", "DEFENDER WINS", "BOTH FALL", "FLAG CAPTURED", "ATTACKER FLAG LOST"];
const ZERO_HANDLE = "0x0000000000000000000000000000000000000000000000000000000000000000";

export function useReferee(id: bigint, data: { game: GameView; pieces: PieceView[] } | undefined, mySide: 0 | 1 | null) {
  const { mutateAsync: publicDecrypt } = useDecryptPublicValues();
  const { send } = useSpiesWrite();
  const busy = useRef(new Set<string>());
  const [lastBattle, setLastBattle] = useState<BattleEvent | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feed, setFeed] = useState<RefereeEntry[]>([]);
  const upsert = useCallback((e: Partial<RefereeEntry> & { key: string }) =>
    setFeed((f) => {
      const i = f.findIndex((x) => x.key === e.key);
      if (i < 0) return [{ kind: "battle", label: "", handle: "", stage: "computing", at: Date.now(), ...e } as RefereeEntry, ...f].slice(0, 12);
      const next = [...f];
      next[i] = { ...next[i], ...e };
      return next;
    }), []);

  useEffect(() => {
    if (!data) return;
    const { game } = data;
    const tasks: { key: string; run: () => Promise<void> }[] = [];
    const participant = mySide !== null;

    if (game.phase === Phase.Setup && participant) {
      for (const side of [0, 1] as const) {
        const h = game.armyOk[side];
        if (game.sealed_[side] && !game.proven[side] && h !== ZERO_HANDLE) {
          tasks.push({
            key: `prove-${side}-${h}`,
            run: async () => {
              const key = `prove-${side}-${h}`;
              setStatus("The referee is checking the army is legal (without looking)…");
              upsert({ key, kind: "proof", label: `Army Proof · ${side === mySide ? "your army" : "enemy army"}`, handle: h, stage: "decrypting" });
              const r = await publicDecrypt([h]);
              const legal = Boolean(r.clearValues[h as Hex]);
              upsert({ key, stage: "settling", clear: legal ? "LEGAL" : "ILLEGAL", proofBytes: (r.decryptionProof.length - 2) / 2 });
              const rc = await send("proveArmy", [id, side, legal, r.decryptionProof], { game });
              upsert({ key, stage: "settled", tx: rc.transactionHash });
            },
          });
        }
      }
    }

    if (game.phase === Phase.Playing && game.battlePending && game.verdict !== ZERO_HANDLE) {
      const h = game.verdict;
      tasks.push({
        key: `battle-${h}`,
        run: async () => {
          const key = `battle-${h}`;
          setStatus("Battle! The referee is comparing two secret ranks…");
          upsert({ key, kind: "battle", label: `Battle · piece ${game.attacker} → ${game.defender}`, handle: h, stage: "decrypting", attacker: game.attacker, defender: game.defender, from: data.pieces[game.attacker].square, to: data.pieces[game.defender].square });
          const r = await publicDecrypt([h]);
          const verdict = Number(r.clearValues[h as Hex]) as VerdictCode;
          setLastBattle({ attacker: game.attacker, defender: game.defender, verdict, at: Date.now() });
          upsert({ key, stage: "settling", clear: VERDICT_NAMES[verdict], verdict, proofBytes: (r.decryptionProof.length - 2) / 2 });
          if (participant) {
            const rc = await send("resolveBattle", [id, verdict, r.decryptionProof], { game, gas: game.vsBot ? 3_000_000n : undefined });
            upsert({ key, stage: "settled", tx: rc.transactionHash, settledAt: Date.now() });
          }
        },
      });
    }

    if (game.phase === Phase.Playing && game.claimPending && game.claimIsFlag !== ZERO_HANDLE && participant) {
      const h = game.claimIsFlag;
      tasks.push({
        key: `flagrun-${h}`,
        run: async () => {
          const key = `flagrun-${h}`;
          setStatus("Checking the runner really is the flag…");
          upsert({ key, kind: "flagrun", label: "Flag run check", handle: h, stage: "decrypting" });
          const r = await publicDecrypt([h]);
          const isFlag = Boolean(r.clearValues[h as Hex]);
          upsert({ key, stage: "settling", clear: isFlag ? "IS THE FLAG" : "NOT THE FLAG", proofBytes: (r.decryptionProof.length - 2) / 2 });
          const rc = await send("resolveFlagRun", [id, isFlag, r.decryptionProof], {
            game,
            gas: game.vsBot ? 3_000_000n : undefined,
          });
          upsert({ key, stage: "settled", tx: rc.transactionHash });
        },
      });
    }

    for (const t of tasks) {
      if (busy.current.has(t.key)) continue;
      busy.current.add(t.key);
      t.run()
        .then(() => setError(null))
        .catch((e: unknown) => {
          const msg = errMsg(e);
          // Another participant may have submitted first: that's fine.
          if (!/NothingPending|NotSealed|reverted/i.test(msg)) setError(msg);
          upsert({ key: t.key, stage: "failed" });
          setTimeout(() => busy.current.delete(t.key), 8000);
        })
        .finally(() => setStatus(null));
    }
  }, [data, id, mySide, publicDecrypt, send, upsert]);

  // A spectator can read the KMS verdict but cannot claim settlement until a real tx lands.
  const battlePending = data?.game.battlePending;
  const verdictHandle = data?.game.verdict;
  useEffect(() => {
    if (!verdictHandle || verdictHandle === ZERO_HANDLE) return;
    setFeed((entries) => entries.map((entry) => entry.kind === "battle" && entry.stage === "settling" &&
      (!battlePending || entry.handle !== verdictHandle)
      ? { ...entry, stage: "settled", settledAt: Date.now() }
      : entry));
  }, [battlePending, verdictHandle]);

  return { lastBattle, status, error, feed, clearBattle: () => setLastBattle(null) };
}

export { judge };
