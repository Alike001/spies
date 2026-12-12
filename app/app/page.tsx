import Link from "next/link";
import { LiveGames } from "@/components/LiveGames";
import { HeroStage, ArmyLineup } from "@/components/LandingScenes";
import { SPIES_ADDRESS, explorerAddr } from "@/lib/contracts";

const WRAP = "mx-auto max-w-6xl px-4 sm:px-6";

const MODES = [
  { href: "/practice", eyebrow: "No wallet", title: "Play the computer", note: "A full game in your browser, with a guided tour." },
  { href: "/play#modes", eyebrow: "Sepolia", title: "Play on-chain", note: "Encrypted ranks. Every clash judged by the contract." },
  { href: "/play#modes", eyebrow: "Two players", title: "Challenge a friend", note: "Send a game number. Both armies stay sealed." },
  { href: "/play#games", eyebrow: "Spectate", title: "Watch a game", note: "Follow live games or audit finished ones." },
];

const STEPS = [
  { n: "I", title: "Deploy", body: "Arrange 21 pieces on your three home rows. Only you can see their ranks." },
  { n: "II", title: "Advance", body: "One square per turn: forward, back or sideways, never diagonal." },
  { n: "III", title: "Clash", body: "Step onto an enemy. The higher rank survives; equal ranks both fall." },
  { n: "IV", title: "Capture", body: "Take their Flag, or walk yours to the far row with no enemy beside it." },
];

const ARMY = [
  { name: "Flag", line: "Lose it, lose the game" },
  { name: "Spy", line: "Beats Sergeant and up" },
  { name: "Private", line: "Six of them; beats the Spy" },
  { name: "Sergeant", line: "The first officer" },
  { name: "Captain", line: "Mid-rank muscle" },
  { name: "Colonel", line: "Top of the field ranks" },
  { name: "5★ General", line: "Beats all but the Spy" },
];

const eyebrow = "text-[11px] font-semibold uppercase tracking-[.28em] text-brass";

export default function Home() {
  return (
    <main>
      {/* Cinematic hero: the real pieces under a lamp, the promise in one line. */}
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10"><HeroStage /></div>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0b0a09_0%,rgba(11,10,9,.55)_28%,rgba(11,10,9,.15)_55%,#0b0a09_100%)]" />
        <div className={`${WRAP} flex min-h-[calc(100svh-4rem)] flex-col pb-8 pt-14 sm:pt-20`}>
          <div className="mx-auto max-w-3xl text-center">
            <p className={eyebrow}>A strategy game on Zama FHE</p>
            <h1 className="mt-5 font-serif text-[clamp(3.2rem,8vw,6.8rem)] font-medium leading-[.92] tracking-[-.03em] text-[#f4ecdb]">
              Every rank, <em className="font-light text-brass">sealed.</em>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-[#cfc8b8] sm:text-lg">
              You know your army. You never see theirs. A blockchain referee settles every clash without reading either piece.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/practice" className="inline-flex min-h-12 items-center rounded-full bg-brass px-7 font-semibold text-ink shadow-[0_10px_40px_rgba(255,210,8,.25)] transition hover:-translate-y-0.5 hover:bg-[#ffe055]">
                Play now, free <span aria-hidden="true" className="ml-2">→</span>
              </Link>
              <Link href="/learn" className="inline-flex min-h-12 items-center rounded-full border border-white/25 bg-white/5 px-7 font-semibold text-[#f4ecdb] backdrop-blur transition hover:border-white/50">
                Learn the rules
              </Link>
            </div>
          </div>

          <nav aria-label="Ways to play" className="mt-auto grid gap-3 pt-16 sm:grid-cols-2 lg:grid-cols-4">
            {MODES.map((m, i) => (
              <Link
                key={m.title}
                href={m.href}
                className={`group rounded-2xl border p-5 backdrop-blur-md transition hover:-translate-y-1 ${
                  i === 0 ? "border-brass/60 bg-[#2a2210]/70" : "border-white/10 bg-[#16140f]/60 hover:border-white/25"
                }`}
              >
                <span className="text-[10px] font-semibold uppercase tracking-[.22em] text-brass/90">{m.eyebrow}</span>
                <span className="mt-2 flex items-center justify-between font-serif text-2xl text-[#f4ecdb]">
                  {m.title}
                  <span aria-hidden="true" className="text-lg text-brass transition group-hover:translate-x-1">→</span>
                </span>
                <span className="mt-1.5 block text-sm leading-snug text-[#b9b2a3]">{m.note}</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {/* Meet the army: the silhouettes carry the ranks. */}
      <section className="border-t border-white/5 bg-[radial-gradient(ellipse_at_50%_0%,rgba(201,163,69,.10),transparent_60%)]">
        <div className={`${WRAP} py-20 text-center lg:py-28`}>
          <p className={eyebrow}>Meet your army</p>
          <h2 className="mx-auto mt-4 max-w-2xl font-serif text-4xl leading-tight text-[#f4ecdb] sm:text-5xl">Fifteen ranks. Read them by shape.</h2>
          <p className="mx-auto mt-4 max-w-xl text-[#b9b2a3]">Higher rank wins a clash. The Spy is the exception: it fells every officer, but any Private can catch it.</p>
          <div className="mt-10 h-[220px] sm:h-[280px]"><ArmyLineup /></div>
          <ol className="mt-2 grid grid-cols-7 gap-1 text-center">
            {ARMY.map((a) => (
              <li key={a.name}>
                <p className="font-serif text-[10px] leading-tight text-[#f4ecdb] sm:text-lg">{a.name}</p>
                <p className="mt-1 hidden text-xs leading-snug text-[#9f9888] md:block">{a.line}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs text-[#8b8577]">Weakest on the left, strongest on the right. The full ladder has eight more ranks in between.</p>
        </div>
      </section>

      {/* The rules, four beats. */}
      <section className="border-y border-white/5 bg-[#100f0d]">
        <div className={`${WRAP} py-20 lg:py-24`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrow}>How a game goes</p>
              <h2 className="mt-4 font-serif text-4xl text-[#f4ecdb] sm:text-5xl">Four moves to learn it.</h2>
            </div>
            <Link href="/practice" className="text-sm font-semibold text-brass underline decoration-brass/40 underline-offset-4 hover:decoration-brass">Try a game now →</Link>
          </div>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t border-brass/30 pt-6">
                <span className="font-serif text-3xl italic text-brass">{s.n}</span>
                <h3 className="mt-3 font-serif text-2xl text-[#f4ecdb]">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#b9b2a3]">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why this needs encryption. */}
      <section>
        <div className={`${WRAP} grid gap-12 py-20 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:py-28`}>
          <div>
            <p className={eyebrow}>Why it needs Zama</p>
            <h2 className="mt-4 font-serif text-4xl leading-tight text-[#f4ecdb] sm:text-5xl">A referee that never sees your army.</h2>
            <p className="mt-5 max-w-lg leading-relaxed text-[#b9b2a3]">
              Every hidden-rank game needs someone to look at both pieces when they meet: a friend, an arbiter, a server. Spies gives that job to a contract that compares encrypted ranks with Zama FHE. Nobody can peek: not your opponent, not the chain, not us.
            </p>
            <Link href="/docs" className="mt-6 inline-block text-sm font-semibold text-brass underline decoration-brass/40 underline-offset-4 hover:decoration-brass">How the proof works →</Link>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2">
            {[
              ["Sealed during play", "Every rank", "Encrypted in your browser. The chain checks your army is legal without seeing it."],
              ["Public by design", "Moves & verdicts", "Positions, battle results and the winner are on-chain for anyone to watch."],
              ["Signed", "Every verdict", "Each result carries a decryption signature the contract checks before the board moves."],
              ["After the game", "Full audit", "Reveal a finished game's ranks and re-check every battle, no wallet needed."],
            ].map(([k, t, b]) => (
              <div key={t} className="bg-[#12110e] p-6">
                <dt className="text-[10px] font-semibold uppercase tracking-[.22em] text-brass/80">{k}</dt>
                <dd>
                  <p className="mt-2 font-serif text-2xl text-[#f4ecdb]">{t}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#a9a293]">{b}</p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-white/5 bg-[#100f0d]">
        <div className={`${WRAP} py-20`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrow}>On Sepolia now</p>
              <h2 className="mt-4 font-serif text-4xl text-[#f4ecdb] sm:text-5xl">Watch a game. Check the chain.</h2>
            </div>
            <a href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-steel underline-offset-4 hover:underline">Verified contract →</a>
          </div>
          <Link href="/game/7?replay" className="group mt-8 flex flex-col gap-4 rounded-2xl border border-brass/40 bg-brass/[.05] p-6 transition hover:border-brass sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.24em] text-win">Finished · audited · Game #7</p>
              <p className="mt-2 font-serif text-2xl text-[#f4ecdb] sm:text-3xl">Replay a full Sepolia match, every rank unmasked.</p>
              <p className="mt-2 max-w-2xl text-sm text-[#b9b2a3]">Two players, nine moves, won by capturing the Flag. After the game the ranks were published for audit, and each battle is re-judged against its KMS-signed verdict as you watch.</p>
            </div>
            <span className="shrink-0 rounded-full bg-brass px-5 py-2.5 text-sm font-bold text-ink group-hover:bg-[#ffe055]">▶ Watch the replay</span>
          </Link>
          <LiveGames limit={4} />
        </div>
      </section>

      <section className="border-t border-white/5">
        <div className={`${WRAP} py-24 text-center`}>
          <h2 className="font-serif text-5xl text-[#f4ecdb] sm:text-6xl">Your move.</h2>
          <p className="mt-4 text-[#b9b2a3]">Free to play. No entry fee or stakes.</p>
          <Link href="/practice" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-brass px-8 font-semibold text-ink transition hover:bg-[#ffe055]">Start a game →</Link>
        </div>
      </section>

      <footer className="border-t border-white/5">
        <div className={`${WRAP} flex flex-col gap-3 py-8 text-xs text-[#8b8577] lg:flex-row lg:items-center lg:justify-between`}>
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
