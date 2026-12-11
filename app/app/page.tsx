import Link from "next/link";
import { HeroBoard } from "@/components/HeroBoard";
import { LiveGames } from "@/components/LiveGames";
import { SPIES_ADDRESS, explorerAddr } from "@/lib/contracts";

const beats = [
  { number: "01", title: "Build your army", body: "Place 21 pieces, including one Flag and two Spies. You see your ranks. Your opponent sees sealed figures." },
  { number: "02", title: "Cross the board", body: "Every move is public. When pieces meet, the contract compares their encrypted ranks and announces only who fell." },
  { number: "03", title: "Find the Flag", body: "Capture the enemy Flag or march yours to the far row. Afterward, anyone can reveal the ranks and check the battles." },
];

export default function Home() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-line/60">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_38%,rgba(191,148,49,.13),transparent_48%)]" />
        <div className="relative mx-auto grid max-w-[1400px] items-center gap-7 px-4 pb-16 pt-10 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-10 lg:py-20 xl:gap-14 xl:px-12">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em] text-[#d9c497]">
              <span className="h-1.5 w-1.5 rounded-full bg-win shadow-[0_0_10px_#3ddc97]" />
              Live on Ethereum Sepolia
            </p>
            <h1 className="mt-6 font-display text-[clamp(3.3rem,6vw,6.2rem)] font-extrabold leading-[.96] tracking-[-.055em] text-text">
              Every piece<br />a secret.<br /><span className="text-brass">Every move</span><br />a risk.
            </h1>
            <p className="mt-7 max-w-[32rem] text-base leading-relaxed text-[#c2c2bc] sm:text-lg">
              Your army has ranks. Theirs is sealed. Move, clash, and find the Flag in a strategy game where the blockchain judges a battle without reading either rank.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/practice" className="inline-flex min-h-12 items-center justify-center rounded-md bg-brass px-6 font-bold text-ink transition hover:-translate-y-0.5 hover:bg-[#ffe055] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass">
                Play now, no wallet <span className="ml-3" aria-hidden="true">→</span>
              </Link>
              <Link href="/play" className="inline-flex min-h-12 items-center justify-center rounded-md border border-[#766951] px-6 font-semibold text-text transition hover:border-brass hover:bg-brass/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass">
                Play on Sepolia
              </Link>
            </div>
            <p className="mt-5 text-xs leading-relaxed text-muted">Practice in your browser in one click, with a guided tour. Real matches are free too: no entry fee or stakes, Sepolia test ETH pays gas. <Link href="/learn" className="text-[#d9c497] underline-offset-4 hover:underline">Or learn the rules in 5 lessons.</Link></p>
          </div>
          <HeroBoard />
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-8 lg:py-24 xl:px-12">
        <div className="grid gap-6 lg:grid-cols-[.42fr_1fr] lg:gap-16">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">The game</p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">One board.<br />Twenty-one secrets each.</h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">Read their movement. Guess their strength. Risk a Spy against a General. The hidden ranks make every encounter a decision.</p>
          </div>
          <ol className="divide-y divide-line border-y border-line">
            {beats.map((item) => (
              <li key={item.number} className="grid gap-3 py-6 sm:grid-cols-[3rem_12rem_1fr] sm:items-start sm:gap-5">
                <span className="font-display text-lg font-bold text-brass">{item.number}</span>
                <h3 className="font-display text-xl font-bold">{item.title}</h3>
                <p className="max-w-lg text-sm leading-relaxed text-muted">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y border-line bg-[#141519]">
        <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_1fr] lg:gap-20 lg:py-24 xl:px-12">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">Why the seal matters</p>
            <h2 className="mt-3 max-w-xl font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">A referee that never knows your army.</h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">In a traditional hidden-rank game, a person or server must inspect both pieces to settle a clash. Spies compares encrypted ranks on Sepolia. During play, your opponent and the public chain cannot read your ranks.</p>
            <Link href="/docs" className="mt-6 inline-block text-sm font-bold text-brass underline decoration-brass/40 underline-offset-4 hover:decoration-brass">See how the proof works →</Link>
          </div>
          <div className="grid gap-0 border-y border-line sm:grid-cols-2 sm:border-y-0 sm:border-x">
            <div className="p-5 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[.16em] text-brass">Sealed during play</p>
              <p className="mt-4 font-display text-2xl font-bold">Piece ranks</p>
              <p className="mt-3 text-sm leading-relaxed text-muted">Your army is encrypted in your browser. The chain checks that it is legal and judges battles without publishing the ranks.</p>
            </div>
            <div className="border-t border-line p-5 sm:border-l sm:border-t-0 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[.16em] text-steel">Public by design</p>
              <p className="mt-4 font-display text-2xl font-bold">Moves & verdicts</p>
              <p className="mt-3 text-sm leading-relaxed text-muted">Positions, moves and the winner are visible. After the game, anyone may reveal the ranks and verify every signed battle result.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-8 lg:py-24 xl:px-12">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-brass">The proof is playable</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">Watch the board. Check the chain.</h2>
          </div>
          <a href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-steel underline-offset-4 hover:underline">Verified Sepolia contract →</a>
        </div>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">Spectate a match without a wallet. Finished games can be opened and audited. Every game shown here is read from the deployed contract.</p>
        <LiveGames limit={4} />
      </section>

      <section className="border-t border-[#665034] bg-[linear-gradient(120deg,#282112,#131418_70%)]">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-12 sm:px-8 lg:flex-row lg:items-center lg:justify-between xl:px-12">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight">The next move is yours.</h2>
            <p className="mt-2 text-sm text-muted">Play the computer, challenge a friend, or watch from the sidelines.</p>
          </div>
          <Link href="/play" className="inline-flex min-h-12 items-center justify-center rounded-md bg-brass px-7 font-bold text-ink hover:bg-[#ffe055]">Choose a match →</Link>
        </div>
      </section>

      <footer className="border-t border-line/60">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-8 text-xs text-muted sm:px-8 lg:flex-row lg:items-center lg:justify-between xl:px-12">
          <span>Spies · built for Zama Developer Program Season 5 · Confidential Gaming</span>
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
            <Link className="hover:text-text" href="/docs">How it works</Link>
            <a className="hover:text-text" href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer">Contract →</a>
            <a className="hover:text-text" href="https://github.com/Alike001/spies" target="_blank" rel="noreferrer">Source →</a>
            <span>BSD-3-Clause-Clear</span>
          </nav>
        </div>
      </footer>
    </main>
  );
}
