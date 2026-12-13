import type { Metadata } from "next";
import Link from "next/link";
import { SPIES_ADDRESS, CUSDT_ADDRESS, explorerAddr } from "@/lib/contracts";
import { RANKS } from "@/lib/game";

export const metadata: Metadata = { title: "Docs · Spies", description: "Rules, how the FHE referee works, fairness, and the contract reference." };

const toc = [
  ["start", "Getting started"],
  ["rules", "Rules"],
  ["referee", "How the referee works"],
  ["proof", "The Army Proof"],
  ["fair", "Fairness & security"],
  ["prizes", "Sponsored prizes"],
  ["contract", "Contract reference"],
  ["faq", "FAQ"],
] as const;

export default function Docs() {
  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav className="hidden lg:block">
        <div className="sticky top-24 space-y-1 text-sm">
          <p className="mb-3 text-xs uppercase tracking-widest text-muted">Docs</p>
          {toc.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="block rounded px-2 py-1.5 text-muted hover:bg-raised hover:text-text">
              {label}
            </a>
          ))}
        </div>
      </nav>
      <article className="prose-spies min-w-0 max-w-3xl">
        <p className="text-xs uppercase tracking-widest text-brass">Documentation</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Spies, explained</h1>
        <p className="mt-4 text-lg text-muted">
          Spies is a two-player strategy game where every piece is face down. Ranks are encrypted with Zama&apos;s Fully
          Homomorphic Encryption (FHE), so the Ethereum contract can compare them <em>without decrypting them</em>. The
          contract is the referee: during play, no person or server needs to see both armies. After the game, anyone may reveal ranks for an audit.
        </p>
        <div className="mt-7 flex flex-col gap-3 border-l-2 border-brass bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.16em] text-brass">Real Sepolia match</p>
            <p className="mt-1 text-sm text-muted">Game #7 ended by a Flag capture after four signed battles. Replay its post-game audit.</p>
          </div>
          <Link href="/game/7" className="shrink-0 text-sm font-bold text-brass underline-offset-4 hover:underline">Open game #7 →</Link>
        </div>

        <Section id="start" title="Getting started">
          <ol className="list-decimal space-y-2 pl-5">
            <li>New to the game? Take the free <Link href="/learn" className="text-brass">Boot Camp</Link> (five quick lessons, no wallet).</li>
            <li>Install a wallet such as MetaMask and switch it to the <b>Sepolia</b> test network.</li>
            <li>Get free test ETH from a faucet (Google Cloud, Alchemy or Infura). 0.05 ETH is plenty for many games.</li>
            <li>Open <Link href="/play" className="text-brass">Play</Link>, connect, and start a game vs the computer, or invite a friend.</li>
            <li>Arrange your army and seal it. Keep <b>One-tap play</b> on: a burner key in your browser then signs your moves, so you aren&apos;t asked to confirm every turn.</li>
          </ol>
        </Section>

        <Section id="rules" title="Rules">
          <p>
            The board is 9 columns × 8 rows. Each side has 21 pieces in its three home rows. On your turn, move one piece one square
            up, down, left or right. Moving onto an enemy piece starts a <b>battle</b>.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-raised text-left text-xs uppercase tracking-wider text-muted">
                <tr><th className="px-3 py-2">Piece</th><th className="px-3 py-2">Count</th><th className="px-3 py-2">Notes</th></tr>
              </thead>
              <tbody>
                {RANKS.slice().reverse().map((r) => (
                  <tr key={r.rank} className="border-t border-line">
                    <td className="px-3 py-1.5">{r.name}</td>
                    <td className="px-3 py-1.5">{r.count}</td>
                    <td className="px-3 py-1.5 text-muted">
                      {r.rank === 1 ? "Beats Sergeant and above; loses to a Private" : r.rank === 0 ? "Lose it and you lose the game" : r.rank === 2 ? "The only piece that beats a Spy" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-4 list-disc space-y-1 pl-5">
            <li>Higher rank wins. Equal ranks both fall.</li>
            <li>Any piece captures the Flag. If both Flags meet, the attacker wins.</li>
            <li><b>Win</b> by capturing the enemy Flag, or by moving your own Flag to the far row with no enemy beside it (<i>flag run</i>).</li>
            <li>A player who stalls for 10 minutes can be timed out; you can also resign.</li>
          </ul>
        </Section>

        <Section id="referee" title="How the referee works">
          <Steps
            items={[
              ["Encrypt", "Your browser encrypts each rank (euint8) with the Zama SDK and sends it with an input proof. During play, only you (and your session key) are allowed to decrypt your ranks."],
              ["Compare in FHE", "When pieces clash, Arbiter.battle() runs on the ciphertexts: comparisons, the Spy rule and the Flag rule, combined with FHE.select. The result is an encrypted verdict code."],
              ["Decrypt the verdict", "The contract marks that single verdict publicly decryptable. Zama's threshold KMS decrypts it and signs the result. The ranks stay hidden during play; a post-game audit can reveal them."],
              ["Verify the signature", "Anyone submits the result to resolveBattle(). FHE.checkSignatures() rejects anything the KMS didn't sign, so nobody (not even us) can fake a verdict."],
            ]}
          />
          <p className="mt-4 text-sm text-muted">
            The app does steps 3–4 automatically. In a match you&apos;ll see the encrypted value and the signed verdict in the referee
            panel beside the board.
          </p>
        </Section>

        <Section id="proof" title="The Army Proof">
          <p>
            Before the battle starts, the contract must know your secret army is legal (exactly one Flag, two Spies, six Privates and one
            of each officer) without seeing it. It computes, in FHE:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-ink p-4 text-sm text-brass">Σ 8^rank(i)  over your 21 pieces  ==  1·8⁰ + 2·8¹ + 6·8² + Σ 8^r (r = 3…14)</pre>
          <p className="mt-3">
            Each rank count is written as one base-8 digit. With exactly 21 pieces no digit can reach 8, so the sum is equal
            <em> only</em> for the legal multiset. One encrypted boolean is decrypted, legal or not, and a KMS signature settles it on-chain.
            Cost: about 12M HCU, within the 20M per-transaction limit.
          </p>
        </Section>

        <Section id="fair" title="Fairness & security">
          <ul className="list-disc space-y-2 pl-5">
            <li><b>No peeking during play:</b> ranks stay ciphertexts on-chain. ACLs allow only the owner (and their session key) to decrypt their own pieces until the post-game audit.</li>
            <li><b>No forged results:</b> every verdict, Army Proof and flag-run check carries a threshold-KMS signature verified by the contract.</li>
            <li><b>Computer setup:</b> <code>FHE.randEuint8</code> selects one of eight legal army layouts on-chain. The bot does not read its own ranks; its move policy is public.</li>
            <li><b>Audit after the game:</b> <code>revealForAudit()</code> makes all 42 ranks public, and the Verify panel re-judges every battle against its signed verdict.</li>
            <li><b>Session keys</b> can only play your moves in that game. They hold a few cents of test ETH and live in your browser.</li>
          </ul>
        </Section>

        <Section id="prizes" title="Sponsored prizes (never stakes)">
          <p>
            Spies has no wagers or entry fee; players need Sepolia test ETH for gas. A <b>third party</b> (a fan, a club, a brand) can sponsor a prize in the deployed
            cUSDTMock test token (ERC-7984) for the winner of a game. The amount is encrypted, so only the sponsor and the winner can read it. Players can&apos;t
            sponsor their own game, and if the computer wins, the prize goes back to the sponsor.
          </p>
        </Section>

        <Section id="contract" title="Contract reference">
          <p>
            SpiesGame on Sepolia:{" "}
            <a className="break-all text-brass" href={explorerAddr(SPIES_ADDRESS)} target="_blank" rel="noreferrer">{SPIES_ADDRESS}</a> (verified).
            Prize token (cUSDTMock): <a className="break-all text-brass" href={explorerAddr(CUSDT_ADDRESS)} target="_blank" rel="noreferrer">{CUSDT_ADDRESS}</a>.
          </p>
          <div className="mt-4 overflow-hidden rounded-lg border border-line text-sm">
            {[
              ["createGame(bool vsBot)", "Open a game; vs the computer, its encrypted army is built from FHE randomness."],
              ["join(id) / setSession(id, key)", "Join a friend's game; register a one-tap session key."],
              ["sealArmy(id, squares, ranks, proof)", "Place 21 pieces with encrypted ranks; starts the Army Proof."],
              ["proveArmy(id, side, legal, sig)", "Settle the Army Proof with the KMS-signed result."],
              ["move(id, piece, to)", "Move one square; onto an enemy starts an encrypted battle."],
              ["resolveBattle(id, verdict, sig)", "Apply a KMS-signed verdict (anyone can call)."],
              ["claimFlagRun / resolveFlagRun", "Win by bringing your Flag to the far row (checked in FHE)."],
              ["resign / claimTimeout", "End a game early."],
              ["sponsorPrize(id, amount, proof)", "Third parties fund an encrypted cUSDT prize."],
              ["revealForAudit(id)", "After the game: make all ranks public for verification."],
            ].map(([f, d]) => (
              <div key={f} className="grid gap-1 border-b border-line px-3 py-2 last:border-0 sm:grid-cols-[260px_1fr]">
                <code className="text-brass">{f}</code>
                <span className="text-muted">{d}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            Source, tests (44 contract tests) and scripts: <a className="text-brass" href="https://github.com/Alike001/spies" target="_blank" rel="noreferrer">github.com/Alike001/spies</a>
          </p>
        </Section>

        <Section id="faq" title="FAQ">
          {[
            ["Why is a move ~20 seconds?", "Every move is a real Ethereum transaction, and battles also wait for the threshold KMS to decrypt the verdict. Spies is a thinking game, so the pace fits: think of it as correspondence chess."],
            ["What happens if I close the tab?", "Nothing is lost. The game lives on-chain; open the same link to continue. Your ranks are remembered in this browser and can always be decrypted again from the chain."],
            ["Can the developers see my army?", "Not during play. Only addresses you authorise can decrypt your ranks then. After the game, anyone can publish the ranks for audit."],
            ["Is this gambling?", "No. There is no stake or entry fee; Sepolia test ETH pays transaction gas. Prizes, when they exist, are funded by third-party sponsors."],
          ].map(([q, a]) => (
            <details key={q} className="mt-2 rounded-lg border border-line bg-surface px-4 py-3">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-muted">{a}</p>
            </details>
          ))}
        </Section>
      </article>
    </main>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-14 scroll-mt-24 leading-relaxed">
      <h2 className="mb-4 font-display text-2xl font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Steps({ items }: { items: [string, string][] }) {
  return (
    <ol className="space-y-3">
      {items.map(([t, d], i) => (
        <li key={t} className="flex gap-4 rounded-lg border border-line bg-surface p-4">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brass font-bold text-ink">{i + 1}</span>
          <div>
            <p className="font-semibold">{t}</p>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
