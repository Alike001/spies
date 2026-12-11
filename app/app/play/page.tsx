"use client";

import { errMsg } from "@/lib/game";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { decodeEventLog } from "viem";
import { spiesAbi } from "@/lib/abi";
import { useSpiesWrite } from "@/hooks/useSpies";
import { ReadyChecklist } from "@/components/ReadyChecklist";
import { LiveGames } from "@/components/LiveGames";
import Link from "next/link";

export default function PlayPage() {
  const { send } = useSpiesWrite();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [joinId, setJoinId] = useState("");
  const [ready, setReady] = useState(false);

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
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 lg:pt-16">
      <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">The war room · Ethereum Sepolia</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Choose your operation.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">Deploy a sealed army, hunt the Flag, and let the encrypted referee judge every clash.</p>
        </div>
        <span className="border-l border-brass/60 pl-4 text-xs leading-relaxed text-muted">No entry fee or stakes<br />Sepolia test ETH pays gas</span>
      </div>
      <Link href="/practice" className="group mt-8 flex flex-col gap-4 rounded-xl border border-brass/50 bg-[radial-gradient(circle_at_85%_20%,rgba(255,210,8,.12),transparent_55%),#1c1e23] p-6 transition hover:border-brass sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">New here? Start without a wallet</p>
          <h2 className="mt-1 font-display text-2xl font-bold">Practice against the computer</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">A full game in your browser with a guided tour. No wallet, no test ETH, no waiting for blocks.</p>
        </div>
        <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-brass px-5 py-3 font-bold text-ink transition group-hover:bg-[#ffe055]">Play practice →</span>
      </Link>
      <h2 className="mt-12 font-display text-2xl font-bold">Play on Sepolia</h2>
      <p className="mt-1 text-sm text-muted">Real encrypted ranks, judged on-chain. Three quick checks first.</p>
      <ReadyChecklist onReady={setReady} />

      <section className="mt-12">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold">Start a match</h2>
          <span className="text-xs text-muted">Two ways to play</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <ModeCard
            number="01"
            title="Face the computer"
            eyebrow="Solo · learn the board"
            body="Start immediately. Encrypted randomness chooses the computer's army on-chain; its ranks stay hidden during play."
            action={busy === "bot" ? "Building the sealed army…" : "Play the computer"}
            disabled={!ready || !!busy}
            onClick={() => create(true)}
            primary
          />
          <ModeCard
            number="02"
            title="Challenge a friend"
            eyebrow="Two players · one secret each"
            body="Create a challenge link. Each of you arranges an encrypted army, then the game begins when both pass the Army Proof."
            action={busy === "pvp" ? "Creating the match…" : "Create a challenge"}
            disabled={!ready || !!busy}
            onClick={() => create(false)}
          />
        </div>
        {!ready && <p className="mt-3 text-xs text-muted">Complete the ready check above to start a match.</p>}
      </section>

      <section className="mt-10 flex flex-col gap-4 border-y border-line py-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Have an invitation?</h2>
          <p className="mt-1 text-sm text-muted">Enter the game number your friend sent you.</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <input
            aria-label="Game number"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            inputMode="numeric"
            placeholder="Game #"
            className="min-w-0 flex-1 rounded-md border border-line bg-surface px-4 py-2.5 outline-none focus:border-brass sm:w-40"
          />
          <button onClick={join} disabled={!ready || !!busy} className="rounded-md border border-[#766951] px-5 py-2.5 font-semibold transition hover:border-brass hover:bg-brass/5 disabled:cursor-not-allowed disabled:opacity-50">
            {busy === "join" ? "Joining…" : "Join game"}
          </button>
        </div>
      </section>
      {err && <p className="mt-6 rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-sm text-loss">{err}</p>}
      <LiveGames />
    </main>
  );
}

function ModeCard(p: { number: string; title: string; eyebrow: string; body: string; action: string; onClick: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <article className={`relative flex min-h-[250px] flex-col overflow-hidden rounded-xl border p-6 sm:p-7 ${p.primary ? "border-[#80652d] bg-[radial-gradient(circle_at_90%_5%,rgba(255,210,8,.12),transparent_48%),#1c1e23]" : "border-line bg-[radial-gradient(circle_at_90%_5%,rgba(122,162,255,.10),transparent_48%),#1c1e23]"}`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-[11px] font-bold uppercase tracking-[.18em] ${p.primary ? "text-brass" : "text-steel"}`}>{p.eyebrow}</p>
        <span className="font-display text-4xl font-extrabold text-white/10" aria-hidden="true">{p.number}</span>
      </div>
      <h3 className="mt-3 font-display text-2xl font-bold sm:text-3xl">{p.title}</h3>
      <p className="mt-3 max-w-md flex-1 text-sm leading-relaxed text-muted">{p.body}</p>
      <button
        onClick={p.onClick}
        disabled={p.disabled}
        className={`mt-6 self-start rounded-md px-5 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          p.primary ? "bg-brass text-ink hover:bg-[#ffe055]" : "border border-[#766951] hover:border-steel hover:bg-steel/5"
        }`}
      >
        {p.action} <span aria-hidden="true">→</span>
      </button>
    </article>
  );
}
