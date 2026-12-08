"use client";

import { errMsg } from "@/lib/game";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { decodeEventLog } from "viem";
import { spiesAbi } from "@/lib/abi";
import { useSpiesWrite } from "@/hooks/useSpies";

export default function PlayPage() {
  const { isConnected } = useAccount();
  const { send } = useSpiesWrite();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [joinId, setJoinId] = useState("");

  async function create(vsBot: boolean) {
    setErr(null);
    setBusy(vsBot ? "bot" : "pvp");
    try {
      const rc = await send("createGame", [vsBot], { viaWallet: true, gas: vsBot ? 14_000_000n : undefined });
      for (const log of rc.logs) {
        try {
          const ev = decodeEventLog({ abi: spiesAbi, data: log.data, topics: log.topics });
          if (ev.eventName === "GameCreated") return router.push(`/game/${ev.args.id}`);
        } catch {}
      }
      throw new Error("Game created but its id was not found in the receipt");
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function join() {
    setErr(null);
    const id = joinId.replace(/\D/g, "");
    if (!id) return setErr("Enter a game number");
    setBusy("join");
    try {
      await send("join", [BigInt(id)], { viaWallet: true });
      router.push(`/game/${id}`);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-14">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Choose your battle</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Every game runs on Ethereum Sepolia. You&apos;ll need a little test ETH:{" "}
        <a className="text-steel underline-offset-4 hover:underline" href="https://cloud.google.com/application/web3/faucet/ethereum/sepolia" target="_blank" rel="noreferrer">
          free faucet ↗
        </a>
      </p>

      {!isConnected ? (
        <div className="mt-10 rounded-xl border border-line bg-surface p-8 text-center">
          <p className="mb-5 text-muted">Connect a wallet to start. It is your identity on the board.</p>
          <div className="inline-block">
            <ConnectButton />
          </div>
        </div>
      ) : (
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Card
            title="Vs the Computer"
            badge="Fastest"
            body="The computer's army is generated on-chain from FHE randomness: even the bot can't see it. Great for learning."
            action={busy === "bot" ? "Building its secret army…" : "Start a game"}
            disabled={!!busy}
            onClick={() => create(true)}
            primary
          />
          <Card
            title="Challenge a friend"
            body="Create a game and send the link. Neither of you can see the other's ranks. Nobody else can either."
            action={busy === "pvp" ? "Creating…" : "Create game"}
            disabled={!!busy}
            onClick={() => create(false)}
          />
          <div className="flex flex-col rounded-xl border border-line bg-surface p-6">
            <h2 className="font-display text-xl font-bold">Join a game</h2>
            <p className="mt-2 flex-1 text-sm text-muted">Got a game number from a friend? Enter it here.</p>
            <input
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
              inputMode="numeric"
              placeholder="Game #"
              className="mt-4 rounded-md border border-line bg-ink px-3 py-2.5 outline-none focus:border-brass"
            />
            <button
              onClick={join}
              disabled={!!busy}
              className="mt-3 rounded-md border border-line px-4 py-2.5 font-semibold transition hover:bg-raised disabled:opacity-50"
            >
              {busy === "join" ? "Joining…" : "Join"}
            </button>
          </div>
        </div>
      )}
      {err && <p className="mt-6 rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-sm text-loss">{err}</p>}
    </main>
  );
}

function Card(p: { title: string; body: string; action: string; onClick: () => void; disabled?: boolean; primary?: boolean; badge?: string }) {
  return (
    <div className={`flex flex-col rounded-xl border bg-surface p-6 ${p.primary ? "border-brass/50" : "border-line"}`}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">{p.title}</h2>
        {p.badge && <span className="rounded bg-brass/15 px-2 py-0.5 text-[11px] font-semibold text-brass">{p.badge}</span>}
      </div>
      <p className="mt-2 flex-1 text-sm text-muted">{p.body}</p>
      <button
        onClick={p.onClick}
        disabled={p.disabled}
        className={`mt-5 rounded-md px-4 py-2.5 font-semibold transition disabled:opacity-60 ${
          p.primary ? "bg-brass text-ink hover:bg-[#ffdc3d]" : "border border-line hover:bg-raised"
        }`}
      >
        {p.action}
      </button>
    </div>
  );
}
