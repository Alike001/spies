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

  // On-chain buttons stay clickable: if a step is missing we point at it instead of greying out.
  function needReady(): boolean {
    if (ready) return false;
    setErr("One step left before an on-chain game: finish the ready check below.");
    document.getElementById("ready")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Play</h1>
          <p className="mt-2 text-sm text-muted sm:text-base">Pick an opponent. Every game is free: no entry fee or stakes.</p>
        </div>
      </div>

      <section id="modes" className="mt-8 grid gap-4 md:grid-cols-3">
        <ModeCard
          tag="No wallet"
          title="Practice vs computer"
          body="A full game in your browser with a guided tour. Learn the board in a few minutes."
          action="Start practice"
          href="/practice"
          primary
        />
        <ModeCard
          tag="Sepolia · encrypted"
          title="Computer, on-chain"
          body="The computer's army is chosen by encrypted randomness on-chain. Every clash is judged by the FHE contract."
          action={busy === "bot" ? "Building the sealed army…" : "Play on-chain"}
          disabled={!!busy}
          onClick={() => !needReady() && create(true)}
        />
        <ModeCard
          tag="Sepolia · two players"
          title="Challenge a friend"
          body="Create a game and send its number. Each of you seals an army; nobody sees the other's ranks."
          action={busy === "pvp" ? "Creating the game…" : "Create a challenge"}
          disabled={!!busy}
          onClick={() => !needReady() && create(false)}
        />
      </section>

      <section className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm"><span className="font-semibold">Got a game number from a friend?</span> <span className="text-muted">Join it here.</span></p>
        <div className="flex w-full gap-2 sm:w-auto">
          <input
            aria-label="Game number"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !needReady() && join()}
            inputMode="numeric"
            placeholder="Game #"
            className="min-w-0 flex-1 rounded-md border border-line bg-ink px-4 py-2.5 outline-none focus:border-brass sm:w-36"
          />
          <button onClick={() => !needReady() && join()} disabled={!!busy} className="rounded-md border border-[#766951] px-5 py-2.5 font-semibold transition hover:border-brass hover:bg-brass/5 disabled:cursor-not-allowed disabled:opacity-50">
            {busy === "join" ? "Joining…" : "Join"}
          </button>
        </div>
      </section>
      {err && <p role="alert" className="mt-4 rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-sm text-loss">{err}</p>}

      <section id="ready" className="mt-12 scroll-mt-24">
        <p className="text-sm text-muted">Only Sepolia games need these steps. Practice works without any of them.</p>
        <ReadyChecklist onReady={setReady} />
      </section>

      <div id="games" className="scroll-mt-24">
        <LiveGames />
      </div>
    </main>
  );
}

function ModeCard(p: { tag: string; title: string; body: string; action: string; onClick?: () => void; href?: string; disabled?: boolean; primary?: boolean }) {
  const btn = `mt-5 inline-flex items-center gap-2 self-start rounded-md px-5 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
    p.primary ? "bg-brass text-ink hover:bg-[#ffe055]" : "border border-[#766951] hover:border-brass hover:bg-brass/5"
  }`;
  return (
    <article className={`flex flex-col rounded-xl border p-6 ${p.primary ? "border-brass/70 bg-[radial-gradient(circle_at_90%_0%,rgba(255,210,8,.12),transparent_55%),#1c1e23]" : "border-line bg-surface"}`}>
      <p className={`text-[11px] font-bold uppercase tracking-[.16em] ${p.primary ? "text-brass" : "text-steel"}`}>{p.tag}</p>
      <h2 className="mt-2 font-display text-2xl font-bold">{p.title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{p.body}</p>
      {p.href ? (
        <Link href={p.href} className={btn}>{p.action} <span aria-hidden="true">→</span></Link>
      ) : (
        <button onClick={p.onClick} disabled={p.disabled} className={btn}>{p.action} <span aria-hidden="true">→</span></button>
      )}
    </article>
  );
}
