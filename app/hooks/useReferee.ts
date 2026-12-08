"use client";
/**
 * The client half of the referee: whenever the chain has an encrypted result waiting
 * (Army Proof, battle verdict, flag-run check), fetch its KMS-signed public decryption
 * and submit it. Anyone may submit; the contract checks the signature, so nobody can lie.
 */
import { useEffect, useRef, useState } from "react";
import { useDecryptPublicValues } from "@zama-fhe/react-sdk";
import type { Hex } from "viem";
import { Phase, useSpiesWrite, type GameView, type PieceView } from "./useSpies";
import { judge, type VerdictCode, errMsg } from "@/lib/game";

export type BattleEvent = { attacker: number; defender: number; verdict: VerdictCode; at: number };

const ZERO_HANDLE = "0x0000000000000000000000000000000000000000000000000000000000000000";

export function useReferee(id: bigint, data: { game: GameView; pieces: PieceView[] } | undefined, mySide: 0 | 1 | null) {
  const { mutateAsync: publicDecrypt } = useDecryptPublicValues();
  const { send } = useSpiesWrite();
  const busy = useRef(new Set<string>());
  const [lastBattle, setLastBattle] = useState<BattleEvent | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
              setStatus("The referee is checking the army is legal (without looking)…");
              const r = await publicDecrypt([h]);
              const legal = Boolean(r.clearValues[h as Hex]);
              await send("proveArmy", [id, side, legal, r.decryptionProof], { game });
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
          setStatus("Battle! The referee is comparing two secret ranks…");
          const r = await publicDecrypt([h]);
          const verdict = Number(r.clearValues[h as Hex]) as VerdictCode;
          setLastBattle({ attacker: game.attacker, defender: game.defender, verdict, at: Date.now() });
          if (participant) {
            await send("resolveBattle", [id, verdict, r.decryptionProof], { game, gas: game.vsBot ? 3_000_000n : undefined });
          }
        },
      });
    }

    if (game.phase === Phase.Playing && game.claimPending && game.claimIsFlag !== ZERO_HANDLE && participant) {
      const h = game.claimIsFlag;
      tasks.push({
        key: `flagrun-${h}`,
        run: async () => {
          setStatus("Checking the runner really is the flag…");
          const r = await publicDecrypt([h]);
          await send("resolveFlagRun", [id, Boolean(r.clearValues[h as Hex]), r.decryptionProof], {
            game,
            gas: game.vsBot ? 3_000_000n : undefined,
          });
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
          setTimeout(() => busy.current.delete(t.key), 8000);
        })
        .finally(() => setStatus(null));
    }
  }, [data, id, mySide, publicDecrypt, send]);

  return { lastBattle, status, error, clearBattle: () => setLastBattle(null) };
}

export { judge };
