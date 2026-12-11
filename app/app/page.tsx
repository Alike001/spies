import Link from "next/link";
import { HeroBoard } from "@/components/HeroBoard";
import { LiveGames } from "@/components/LiveGames";
import { FlatPiece } from "@/components/FlatPiece";
import { SPIES_ADDRESS, explorerAddr } from "@/lib/contracts";

const WRAP = "mx-auto max-w-6xl px-4 sm:px-6";

/** The ways in, like a chess site's home: one verb each, the no-wallet game first. */
const MODES = [
  { href: "/practice", title: "Play the computer", note: "In your browser · no wallet · starts now", primary: true },
  { href: "/play#modes", title: "Play on Sepolia", note: "Encrypted ranks · judged on-chain" },
  { href: "/play#modes", title: "Challenge a friend", note: "Send a game number · both armies sealed" },
  { href: "/play#games", title: "Watch a game", note: "Spectate or audit · no wallet" },
];

const STEPS = [
  { n: "1", title: "Set up", body: "Arrange 21 pieces on your three back rows. You see your ranks. Your opponent sees sealed figures." },
  { n: "2", title: "Move", body: "One square at a time: forward, back or sideways, never diagonal. Step onto an enemy to attack." },
  { n: "3", title: "Clash", body: "Higher rank wins. Equal ranks both fall. The Spy beats every rank from Sergeant up, but loses to a Private." },
  { n: "4", title: "Win", body: "Capture the enemy Flag, or march your own Flag to the far row with no enemy beside it." },
];

const LADDER = [0, 2, 3, 6, 9, 12, 14];

export default function Home() {
  return (
    <main>
      {/* Hero: the board and the ways to play, side by side, nothing else. */}
      <section className="border-b border-line/60">
        <div className={`${WRAP} grid items-center gap-8 py-10 lg:grid-cols-[1.25fr_1fr] lg:gap-12 lg:py-16`}>
          <HeroBoard />
          <div>
            <h1 className="font-display text-[clamp(2.4rem,4.4vw,3.6rem)] font-extrabold leading-[1.02] tracking-[-.04em]">
              A board game where every rank is <span className="text-brass">sealed.</span>
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[#c2c2bc]">
              You know your army. You never see theirs. The blockchain referee settles every clash without reading either piece.
            </p>
            <nav aria-label="Ways to play" className="mt-7 grid gap-2.5">
              {MODES.map((m) => (
                <Link
                  key={m.title}
                  href={m.href}
                  className={`group flex items-center justify-between gap-4 rounded-lg border px-5 py-3.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass ${
                    m.primary ? "border-brass bg-brass text-ink hover:bg-[#ffe055]" : "border-line bg-surface hover:border-[#766951] hover:bg-raised"
                  }`}
                >
                  <span>
                    <span className="block font-display text-lg font-bold leading-tight">{m.title}</span>
                    <span className={`mt-0.5 block text-xs ${m.primary ? "text-ink/70" : "text-muted"}`}>{m.note}</span>
                  </span>
                  <span aria-hidden="true" className="text-xl transition group-hover:translate-x-1">→</span>
                </Link>
              ))}
            </nav>
            <p className="mt-4 text-xs text-muted">
              Free to play. No entry fee or stakes. New to it? <Link href="/learn" className="text-[#d9c497] underline-offset-4 hover:underline">Learn in 5 short lessons</Link>.
            </p>
          </div>
        </div>
      </section>

      {/* The rules on one screen, in chess terms. */}
      <section className={`${WRAP} py-16 lg:py-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">How it plays</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">If you know chess, you know most of it.</h2>
          </div>
          <Link href="/practice" className="text-sm font-bold text-brass underline decoration-brass/40 underline-offset-4 hover:decoration-brass">Try it now →</Link>
        </div>
        <ol className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="bg-surface p-6">
              <span className="grid h-8 w-8 place-items-center rounded-full border border-brass/60 font-display text-sm font-bold text-brass">{s.n}</span>
              <h3 className="mt-4 font-display text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-line bg-night px-6 py-5">
          <span className="text-[11px] font-bold uppercase tracking-[.16em] text-muted">Rank ladder</span>
          <div className="flex flex-1 flex-wrap items-center gap-1.5" aria-label="Ranks from Flag, the weakest, to 5-Star General, the strongest">
            {LADDER.map((r, i) => (
              <span key={r} className="flex items-center gap-1.5">
                <span className="grid h-10 w-10 place-items-center rounded-md bg-[#2a2620]"><FlatPiece rank={r} /></span>
                {i < LADDER.length - 1 && <span className="text-muted/60" aria-hidden="true">‹</span>}
              </span>
            ))}
          </div>
          <span className="flex items-center gap-2 text-xs text-muted">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-[#2a2620]"><FlatPiece rank={1} /></span>
            Spy: beats Sergeant and up, loses to a Private
          </span>
        </div>
      </section>

      {/* Why the encryption matters, in two columns. */}
      <section className="border-y border-line bg-night">
        <div className={`${WRAP} grid gap-10 py-16 lg:grid-cols-2 lg:gap-16 lg:py-20`}>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">Why it needs Zama</p>
            <h2 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">A referee that never sees your army.</h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
              A hidden-rank game always needs someone to look at both pieces in a clash: a friend, an arbiter, a server. Spies hands that job to a contract that compares encrypted ranks with Zama FHE. Nobody can peek, not your opponent, not the chain, not us.
            </p>
            <Link href="/docs" className="mt-5 inline-block text-sm font-bold text-brass underline decoration-brass/40 underline-offset-4 hover:decoration-brass">How the proof works →</Link>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
            {[
              ["Sealed during play", "Every rank", "Encrypted in your browser. The chain checks your army is legal without seeing it.", "text-brass"],
              ["Public by design", "Moves & verdicts", "Positions, battle results and the winner are on-chain for anyone to watch.", "text-steel"],
              ["Signed results", "Every battle", "Each verdict carries a decryption signature the contract checks before the board updates.", "text-brass"],
              ["Open after the game", "Full audit", "Reveal the ranks of a finished game and re-check every battle, no wallet needed.", "text-steel"],
            ].map(([k, t, b, c]) => (
              <div key={t} className="bg-surface p-6">
                <dt className={`text-[11px] font-bold uppercase tracking-[.16em] ${c}`}>{k}</dt>
                <dd>
                  <p className="mt-2 font-display text-xl font-bold">{t}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{b}</p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={`${WRAP} py-16 lg:py-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">On Sepolia right now</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Watch a game. Check the chain.</h2>
          </div>
          <a href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-steel underline-offset-4 hover:underline">Verified contract →</a>
        </div>
        <LiveGames limit={4} />
      </section>

      <footer className="border-t border-line/60">
        <div className={`${WRAP} flex flex-col gap-3 py-8 text-xs text-muted lg:flex-row lg:items-center lg:justify-between`}>
          <span>Spies · Zama Developer Program, Season 5: Confidential Gaming</span>
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
            <Link className="hover:text-text" href="/docs">How it works</Link>
            <a className="hover:text-text" href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer">Contract</a>
            <a className="hover:text-text" href="https://github.com/Alike001/spies" target="_blank" rel="noreferrer">Source</a>
            <span>BSD-3-Clause-Clear</span>
          </nav>
        </div>
      </footer>
    </main>
  );
}
