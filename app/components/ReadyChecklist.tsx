"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount, useBalance, useSwitchChain } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import clsx from "clsx";
import { SEPOLIA_ID } from "@/lib/contracts";

const MIN = 10_000_000_000_000_000n; // 0.01 ETH

/** First-run onboarding: wallet → Sepolia → test ETH → (optional) Boot Camp. Returns ready state via callback. */
export function ReadyChecklist({ onReady }: { onReady: (ready: boolean) => void }) {
  const { address, chainId, isConnected } = useAccount();
  const { data: bal } = useBalance({ address, chainId: SEPOLIA_ID, query: { refetchInterval: 10_000 } });
  const { switchChain, isPending } = useSwitchChain();
  const [trained, setTrained] = useState(false);
  useEffect(() => {
    setTrained(localStorage.getItem("spies.bootcamp") === "done");
  }, []);

  const onSepolia = isConnected && chainId === SEPOLIA_ID;
  const funded = !!bal && bal.value >= MIN;
  const ready = isConnected && onSepolia && funded;
  useEffect(() => {
    onReady(ready);
  }, [ready, onReady]);

  const steps = [
    {
      done: isConnected,
      title: "Connect a wallet",
      body: "Your wallet is your identity on the board.",
      action: !isConnected && <ConnectButton label="Connect" />,
    },
    {
      done: onSepolia,
      title: "Switch to Sepolia",
      body: "Spies runs on Ethereum's Sepolia test network: free, real blockchain.",
      action: isConnected && !onSepolia && (
        <button onClick={() => switchChain({ chainId: SEPOLIA_ID })} disabled={isPending} className="rounded-md bg-brass px-3 py-1.5 text-sm font-semibold text-ink">
          {isPending ? "Switching…" : "Switch network"}
        </button>
      ),
    },
    {
      done: funded,
      title: "Get free test ETH",
      body: bal ? `Balance: ${(Number(bal.value) / 1e18).toFixed(4)} SepoliaETH. You need about 0.01.` : "You need about 0.01 SepoliaETH for a whole game.",
      action: onSepolia && !funded && (
        <div className="flex flex-wrap gap-2 text-sm">
          {[
            ["Google faucet", "https://cloud.google.com/application/web3/faucet/ethereum/sepolia"],
            ["Alchemy", "https://www.alchemy.com/faucets/ethereum-sepolia"],
            ["PoW faucet", "https://sepolia-faucet.pk910.de/"],
          ].map(([l, h]) => (
            <a key={h} href={h} target="_blank" rel="noreferrer" className="rounded-md border border-line px-3 py-1.5 hover:bg-raised">
              {l} →
            </a>
          ))}
        </div>
      ),
    },
    {
      done: trained,
      optional: true,
      title: "Boot Camp (optional)",
      body: "Learn moves, battles, the Spy and the referee in five quick lessons. Free, no wallet.",
      action: !trained && (
        <Link href="/learn" className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-raised">
          Start Boot Camp
        </Link>
      ),
    },
  ];

  if (ready && trained) return null;

  const active = ready ? 3 : steps.findIndex((step, i) => i < 3 && !step.done);
  const current = steps[Math.max(0, active)];

  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-brass">Before you deploy</p>
          <h2 className="mt-1 font-display text-lg font-bold">{ready ? "Your war room is ready" : "Ready check"}</h2>
        </div>
        <span className="text-xs text-muted">{steps.slice(0, 3).filter((step) => step.done).length} of 3 essentials</span>
      </div>
      <ol className="grid grid-cols-2 border-b border-line sm:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} aria-current={i === active ? "step" : undefined} className={clsx("flex items-center gap-2.5 border-r border-t border-line px-3 py-3 text-xs sm:border-t-0 sm:px-4", i === active ? "bg-brass/[.08] text-text" : s.done ? "text-text" : "text-muted")}>
            <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full border font-bold", s.done ? "border-win bg-win text-ink" : i === active ? "border-brass text-brass" : "border-line text-muted")}>{s.done ? "✓" : i + 1}</span>
            <span className="font-semibold leading-tight">{i === 3 ? "Learn (optional)" : s.title}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="text-sm font-semibold">{current.title}</p>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">{current.body}</p>
        </div>
        {current.action && <div className="shrink-0">{current.action}</div>}
      </div>
    </section>
  );
}
