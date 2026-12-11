"use client";

import { useState } from "react";
import { useDecryptPublicValues } from "@zama-fhe/react-sdk";
import type { Hex } from "viem";
import { Panel } from "./SetupPanel";
import { useBattles } from "@/hooks/useBattles";
import { useSpiesWrite, type GameView, type PieceView } from "@/hooks/useSpies";
import { judge, rankName, errMsg } from "@/lib/game";
import { explorerTx } from "@/lib/contracts";

const VERDICTS = ["Attacker wins", "Defender wins", "Both fall", "Flag captured", "Attacker's flag lost"];

/** After the game: reveal every rank, then re-judge every battle locally against its KMS-signed on-chain verdict. */
export function VerifyPanel({ id, game, pieces, onRevealed }: { id: bigint; game: GameView; pieces: PieceView[]; onRevealed: (r: Record<number, number>) => void }) {
  const { send } = useSpiesWrite();
  const { mutateAsync: publicDecrypt } = useDecryptPublicValues();
  const battles = useBattles(id, game.moves);
  const [ranks, setRanks] = useState<Record<number, number> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function verify() {
    setErr(null);
    try {
      if (!game.revealed) {
        setBusy("Publishing all ranks for audit…");
        await send("revealForAudit", [id], { game });
      }
      setBusy("Decrypting all 42 ranks (public, KMS-signed)…");
      const handles = pieces.map((p) => p.rank).filter((h) => !/^0x0+$/.test(h)) as Hex[];
      const out: Record<number, number> = {};
      for (let i = 0; i < handles.length; i += 16) {
        const r = await publicDecrypt(handles.slice(i, i + 16));
        pieces.forEach((p) => {
          const v = r.clearValues[p.rank as Hex];
          if (v !== undefined) out[p.index] = Number(v);
        });
      }
      setRanks(out);
      onRevealed(out);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  const list = battles.data ?? [];
  const checked = ranks ? list.map((b) => ({ ...b, mine: judge(ranks[b.attacker], ranks[b.defender]) })) : [];
  const allOk = checked.length > 0 && checked.every((c) => c.mine === c.verdict);

  return (
    <Panel title="Replay & Verify">
      <p className="text-sm text-muted">
        Reveal every rank and re-check {battles.data === undefined ? "every battle" : `all ${list.length} battle${list.length === 1 ? "" : "s"}`} yourself. If the referee had lied even once, it would show here.
      </p>
      {!ranks && (
        <button onClick={verify} disabled={!!busy} className="mt-3 w-full rounded-md bg-brass px-4 py-2.5 font-semibold text-ink disabled:opacity-70">
          {busy ?? (game.revealed ? "Verify every verdict (no wallet needed)" : "Reveal & verify")}
        </button>
      )}
      {err && <p className="mt-2 break-words text-xs text-loss">{err}</p>}
      {ranks && (
        <>
          <p className={`mt-3 rounded-md px-3 py-2 text-sm font-semibold ${allOk || list.length === 0 ? "bg-win/15 text-win" : "bg-loss/15 text-loss"}`}>
            {list.length === 0 ? "No battles to check." : allOk ? `✓ All ${list.length} verdicts match the revealed ranks` : "✗ Mismatch found"}
          </p>
          <ol className="mt-3 max-h-72 space-y-1.5 overflow-auto pr-1 text-xs">
            {checked.map((c, i) => (
              <li key={c.tx} className="flex items-center justify-between gap-2 rounded bg-ink/60 px-2 py-1.5">
                <span>
                  {i + 1}. {rankName(ranks[c.attacker])} → {rankName(ranks[c.defender])}: {VERDICTS[c.verdict]}
                </span>
                <a href={explorerTx(c.tx)} target="_blank" rel="noreferrer" className={c.mine === c.verdict ? "text-win" : "text-loss"}>
                  {c.mine === c.verdict ? "✓" : "✗"} →
                </a>
              </li>
            ))}
          </ol>
        </>
      )}
    </Panel>
  );
}
