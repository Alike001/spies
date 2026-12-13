"use client";

import { useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { type Tile } from "./Board";
import { GameBoard } from "./GameBoard";
import { homeSquares, randomSetup, rankName, RANKS, errMsg } from "@/lib/game";
import { SPIES_ADDRESS } from "@/lib/contracts";
import { saveArmy } from "@/lib/army";
import { loadFormation, saveFormation } from "@/lib/formation";
import { play } from "@/lib/sound";
import { sessionAccount, SESSION_TOPUP } from "@/lib/session";
import { useSpiesWrite, isZero, type GameView } from "@/hooks/useSpies";
import { usePublicClient, useWalletClient } from "wagmi";

const ENCRYPT_TRIES = 3;

export function SetupPanel({ id, game, side }: { id: bigint; game: GameView; side: 0 | 1 }) {
  const { address } = useAccount();
  const { send } = useSpiesWrite();
  const { mutateAsync: encrypt } = useEncrypt();
  const { mutateAsync: warmEncrypt } = useEncrypt();
  const { data: wallet } = useWalletClient();
  const client = usePublicClient();
  const [layout, setLayout] = useState(() => {
    const r = randomSetup(side);
    return new Map(r.squares.map((s, i) => [s, r.ranks[i]]));
  });
  const [picked, setPicked] = useState<number | null>(null);
  const [oneTap, setOneTap] = useState(true);
  const [step, setStep] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  // Warm up while the player arranges the army: the first encryption downloads Zama's public key and
  // starts the encryption worker, which on a slow connection is most of the wait. The result is thrown away.
  useEffect(() => {
    if (!address) return;
    warmEncrypt({ values: [{ value: 0n, type: "euint8" }], contractAddress: SPIES_ADDRESS, userAddress: address }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);
  const home = useMemo(() => new Set(homeSquares(side)), [side]);

  const tiles: Record<number, Tile> = {};
  layout.forEach((rank, s) => (tiles[s] = { kind: "mine", piece: s, rank }));

  function onSquare(s: number) {
    if (!home.has(s)) return;
    if (picked === null) return layout.has(s) && setPicked(s);
    if (picked === s) return setPicked(null);
    const next = new Map(layout);
    const a = next.get(picked)!;
    const b = next.get(s);
    next.delete(picked);
    if (b !== undefined) next.set(picked, b);
    next.set(s, a);
    setLayout(next);
    setPicked(null);
  }

  async function seal() {
    if (!address || !client || !wallet) return;
    setErr(null);
    const t0 = Date.now();
    const tick = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    try {
      const session = sessionAccount(address);
      const mySession = game.sessions[side];
      // Who will send sealArmy decides whose address the input proof is bound to. It is known before any
      // transaction, so we encrypt first: a slow or failed encryption never costs a wallet pop-up or gas.
      const sender = oneTap || (!isZero(mySession) && mySession.toLowerCase() === session.address.toLowerCase()) ? session.address : address;
      const squares = [...layout.keys()];
      const ranks = squares.map((s) => layout.get(s)!);
      let enc: Awaited<ReturnType<typeof encrypt>> | undefined;
      for (let attempt = 1; !enc; attempt++) {
        setStep(attempt === 1
          ? "Encrypting your 21 ranks in this browser. Zama's testnet takes up to a minute…"
          : `Zama's network was slow to answer. Trying again (attempt ${attempt} of ${ENCRYPT_TRIES})…`);
        try {
          enc = await encrypt({
            values: ranks.map((r) => ({ value: BigInt(r), type: "euint8" as const })),
            contractAddress: SPIES_ADDRESS,
            userAddress: sender,
          });
        } catch (e) {
          if (attempt >= ENCRYPT_TRIES) throw new Error(`Zama's encryption service didn't answer after ${ENCRYPT_TRIES} tries (${errMsg(e)}). Nothing was sent and no gas was spent. Try again in a minute.`);
          await new Promise((r) => setTimeout(r, 2000 * attempt));
        }
      }
      if (oneTap) {
        if (mySession.toLowerCase() !== session.address.toLowerCase()) {
          setStep("Turning on one-tap play (1/2: register the session key)…");
          await send("setSession", [id, session.address], { viaWallet: true });
        }
        const bal = await client.getBalance({ address: session.address });
        if (bal < SESSION_TOPUP / 2n) {
          setStep("Turning on one-tap play (2/2: fund it with 0.003 test ETH)…");
          const h = await wallet.sendTransaction({ to: session.address, value: SESSION_TOPUP });
          await client.waitForTransactionReceipt({ hash: h, pollingInterval: 1_000 });
        }
      }
      // Remember your own ranks before the transaction, so a slow or dropped receipt can't lose them.
      const mine: Record<number, number> = {};
      ranks.forEach((r, i) => (mine[side * 21 + i] = r));
      saveArmy(id.toString(), address, mine);
      setStep("Sealing your army on-chain…");
      const fresh = { ...game, sessions: (sender === address ? game.sessions : side === 0 ? [session.address, game.sessions[1]] : [game.sessions[0], session.address]) as GameView["sessions"] };
      await send("sealArmy", [id, squares, enc.encryptedValues, enc.inputProof], {
        game: fresh,
        viaWallet: sender === address,
      });
      play("seal");
      setStep("Sealed. The referee is now checking your army is legal…");
    } catch (e) {
      setStep(null);
      setErr(errMsg(e));
    } finally {
      clearInterval(tick);
      setElapsed(0);
    }
  }

  if (game.sealed_[side]) {
    return (
      <Panel title={game.proven[side] ? "Army proven legal" : "Army sealed"}>
        <p className="text-sm text-muted">
          {game.proven[side]
            ? game.proven[1 - side]
              ? "Both armies are proven. The battle begins…"
              : "Waiting for your opponent to seal their army."
            : "The chain is checking your army has exactly the legal 21 pieces, without decrypting any of them."}
        </p>
        <ProofStrip proven={game.proven[side]} />
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-center">
      <div className="mx-auto w-full min-w-0 lg:mx-0" style={{ maxWidth: "calc((100svh - 15rem) * 9 / 7)" }}>
        <GameBoard tiles={tiles} perspective={side} selected={picked} homeRows={home} onSquare={onSquare} disabled={!!step} />
        <p className="mt-3 text-center text-xs text-muted">Select a figurine, then choose another square in your three home rows to move or swap it.</p>
      </div>
      <div className="w-full shrink-0 lg:w-[340px]"><Panel title="Deploy your army">
        <p className="text-sm leading-relaxed text-muted">
          Your opponent cannot read these ranks during play. After the game, anyone may reveal them for an audit.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line text-xs">
          <div className="bg-ink/80 p-3"><span className="font-bold text-brass">The Flag</span><span className="mt-1 block leading-relaxed text-muted">Hide it. Losing it ends the match.</span></div>
          <div className="bg-ink/80 p-3"><span className="font-bold text-brass">Two Spies</span><span className="mt-1 block leading-relaxed text-muted">They defeat officers, but fall to Privates.</span></div>
        </div>
        <button
          onClick={() => {
            const r = randomSetup(side);
            setLayout(new Map(r.squares.map((s, i) => [s, r.ranks[i]])));
          }}
          disabled={!!step}
          className="mt-5 w-full rounded-md border border-line px-4 py-2.5 text-sm font-semibold transition hover:border-brass/60 hover:bg-raised"
        >
          Shuffle layout
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              saveFormation(side, layout);
              setSavedNote("Formation saved in this browser.");
            }}
            disabled={!!step}
            className="rounded-md border border-line px-3 py-2 text-xs font-semibold transition hover:border-brass/60 hover:bg-raised"
          >
            Save formation
          </button>
          <button
            onClick={() => {
              const f = loadFormation(side);
              if (f) setLayout(f);
              setSavedNote(f ? "Your saved formation is deployed." : "No saved formation yet.");
            }}
            disabled={!!step}
            className="rounded-md border border-line px-3 py-2 text-xs font-semibold transition hover:border-brass/60 hover:bg-raised"
          >
            Use saved
          </button>
        </div>
        {savedNote && <p className="mt-2 text-xs text-muted">{savedNote}</p>}
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-md border border-line bg-ink/60 p-3 text-sm">
          <input type="checkbox" checked={oneTap} onChange={(e) => setOneTap(e.target.checked)} className="mt-1 accent-[#FFD208]" />
          <span>
            <b>One-tap play</b>
            <span className="block text-xs text-muted">A burner key in this browser signs your moves: no wallet pop-up every turn. Costs 0.003 test ETH.</span>
          </span>
        </label>
        <button
          onClick={seal}
          disabled={!!step}
          className="mt-4 w-full rounded-md bg-brass px-4 py-3 font-semibold text-ink shadow-lg shadow-brass/20 transition hover:bg-[#ffdc3d] disabled:opacity-70"
        >
          {step ? "Sealing in progress…" : "Seal my army"}
        </button>
        {step && <p role="status" className="mt-3 rounded-md border border-brass/30 bg-brass/[.06] px-3 py-2 text-xs leading-relaxed text-brass">{step}{elapsed > 3 && <span className="ml-1 tabular-nums opacity-70">({elapsed}s)</span>}</p>}
        {err && <p className="mt-3 break-words text-xs text-loss">{err}</p>}
        <details className="mt-5 text-xs text-muted">
          <summary className="cursor-pointer select-none text-text">Ranks & rules</summary>
          <ul className="mt-2 space-y-1">
            {RANKS.slice().reverse().map((r) => (
              <li key={r.rank} className="flex justify-between">
                <span>{rankName(r.rank)}</span>
                <span>×{r.count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2">Higher rank wins. Equal ranks both fall. A Spy beats Sergeant and above, but a Private beats a Spy. Anyone captures the Flag.</p>
        </details>
      </Panel></div>
    </div>
  );
}

function ProofStrip({ proven }: { proven: boolean }) {
  return (
    <div className="mt-4 flex items-center gap-2 text-xs">
      <span className="rounded bg-raised px-2 py-1">21 encrypted ranks</span>
      <span className="text-muted">→</span>
      <span className="rounded bg-raised px-2 py-1">Σ 8^rank (FHE)</span>
      <span className="text-muted">→</span>
      <span className={`rounded px-2 py-1 ${proven ? "bg-win/15 text-win" : "animate-pulse bg-raised"}`}>{proven ? "legal ✓" : "checking…"}</span>
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="font-serif text-xl text-[#f4ecdb]">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
