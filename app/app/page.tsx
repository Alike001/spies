import Link from "next/link";
import { HeroBoard } from "@/components/HeroBoard";
import { SPIES_ADDRESS, explorerAddr } from "@/lib/contracts";

const problems = [
  {
    stat: "3 people",
    title: "The game needs a referee",
    body: "Hidden-rank war games have always needed a third person to look at both pieces and judge each battle.",
    source: { label: "Game of the Generals rules", href: "https://en.wikipedia.org/wiki/Game_of_the_Generals" },
  },
  {
    stat: "“Tired of calling a person to be the arbiter?”",
    title: "Players keep building workarounds",
    body: "Electronic arbiters and apps exist only to remove that third person, and each one then sees both armies.",
    source: { label: "GGArbiter on GitHub", href: "https://github.com/tentenponce/GGArbiter" },
  },
  {
    stat: "Trust the server",
    title: "Online, someone always sees everything",
    body: "Online versions advertise a “fair server arbiter”. You have to trust it with both armies, every game.",
    source: { label: "Stack Exchange: play without a referee?", href: "https://boardgames.stackexchange.com/questions/39061" },
  },
];

const steps = [
  ["Arrange your army", "21 pieces, from a 5-star general to a lone flag. Place them in your home rows: or tap Random."],
  ["Seal it", "Ranks are encrypted in your browser. The chain proves your army is legal without seeing it: the Army Proof."],
  ["Move", "One piece, one square per turn. The enemy sees where your pieces are, never what they are."],
  ["Battle", "Step onto an enemy and the blockchain referee compares encrypted ranks. Only the result is announced."],
  ["Win", "Capture the enemy flag, or march your own flag to the far side."],
  ["Verify", "After the game, anyone can reveal all ranks and re-check each battle against its signed verdict."],
];

export default function Home() {
  return (
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 md:grid-cols-[1.05fr_1fr] md:pt-20">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-win" /> Live on Ethereum Sepolia · powered by Zama FHE
          </p>
          <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight md:text-6xl">
            The war game where <span className="text-brass">every piece</span> is a secret.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Spies is strategy like chess, but every piece is face down. When pieces clash, the{" "}
            <span className="text-text">blockchain is the referee</span>: it compares encrypted ranks and announces
            only who falls. You know your army; your opponent and the public chain cannot read its ranks during play.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/play"
              className="rounded-md bg-brass px-6 py-3 font-semibold text-ink shadow-lg shadow-brass/20 transition hover:-translate-y-0.5 hover:bg-[#ffdc3d]"
            >
              Play now
            </Link>
            <Link href="/learn" className="rounded-md border border-line px-6 py-3 font-semibold transition hover:bg-raised">
              Learn in 1 minute
            </Link>
          </div>
          <p className="mt-6 text-xs text-muted">No entry fee or stakes · Sepolia gas required · learn without a wallet</p>
        </div>
        <HeroBoard />
      </section>

      <section className="border-y border-line/60 bg-night/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-display text-3xl font-bold tracking-tight">The problem: someone always has to see both armies</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {problems.map((p) => (
              <article key={p.title} className="rounded-xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-brass/40">
                <p className="font-display text-xl font-bold text-brass">{p.stat}</p>
                <h3 className="mt-3 font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p.body}</p>
                <a href={p.source.href} target="_blank" rel="noreferrer" className="mt-4 inline-block text-xs text-steel underline-offset-4 hover:underline">
                  Source: {p.source.label} ↗
                </a>
              </article>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-muted">
            <span className="font-semibold text-text">Spies removes the rank-knowing referee.</span> Ranks are encrypted with
            Zama&apos;s Fully Homomorphic Encryption, so the chain can compare them <em>without decrypting them</em>.
            Two players can settle battles without trusting a server with both armies.
          </p>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <h2 className="font-display text-3xl font-bold tracking-tight">How a game works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map(([t, b], i) => (
            <li key={t} className="relative rounded-xl border border-line bg-surface p-5">
              <span className="font-display text-4xl font-extrabold text-raised">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-1 font-semibold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{b}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-20 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-6">
          <h3 className="font-display text-xl font-bold">What stays secret</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            <li>🔒 Each rank during play, from everyone but its owner</li>
            <li>🔒 The computer&apos;s army: generated from on-chain FHE randomness, hidden even from the bot</li>
            <li>🔒 Sponsored prize amounts (confidential cUSDT)</li>
          </ul>
          <h3 className="mt-6 font-display text-xl font-bold">What is public, by design</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            <li>👁 Where pieces stand and how they move</li>
            <li>👁 Each battle&apos;s verdict: exactly what a human referee would announce</li>
            <li>👁 After the game: anyone can reveal every rank to audit the verdicts</li>
          </ul>
        </div>
        <div className="rounded-xl border border-line bg-surface p-6">
          <h3 className="font-display text-xl font-bold">Fair by construction</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            <li><span className="font-semibold text-text">Army Proof:</span> the chain checks your secret army has exactly the legal 21 pieces, without decrypting a single rank.</li>
            <li><span className="font-semibold text-text">Signed verdicts:</span> every battle result carries a threshold-KMS signature. A forged result is rejected on-chain.</li>
            <li><span className="font-semibold text-text">Replay & Verify:</span> after the game, re-check every battle yourself.</li>
            <li><span className="font-semibold text-text">Sponsored prizes, never stakes:</span> a third party can fund a private test-token prize. Players only need Sepolia gas.</li>
          </ul>
        </div>
      </section>

      <footer className="border-t border-line/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Spies: built for the Zama Developer Program, Season 5 (Confidential Gaming).</span>
          <span className="flex gap-4">
            <a className="hover:text-text" href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer">Contract ↗</a>
            <Link className="hover:text-text" href="/docs">Docs</Link>
            <a className="hover:text-text" href="https://github.com/Alike001/spies" target="_blank" rel="noreferrer">Source ↗</a>
            <span>BSD-3-Clause-Clear</span>
          </span>
        </div>
      </footer>
    </main>
  );
}
