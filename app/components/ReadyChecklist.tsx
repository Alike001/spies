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
  useEffect(() => setTrained(localStorage.getItem("spies.bootcamp") === "done"), []);

  const onSepolia = isConnected && chainId === SEPOLIA_ID;
  const funded = !!bal && bal.value >= MIN;
  const ready = isConnected && onSepolia && funded;
  useEffect(() => onReady(ready), [ready, onReady]);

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
              {l} ↗
            </a>
          ))}
        </div>
      ),
    },
    {
      done: trained,
      optional: true,
      title: "Boot Camp (optional)",
      body: "Learn moves, battles and the Spy in one minute. Free, no wallet.",
      action: !trained && (
        <Link href="/learn" className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-raised">
          Start Boot Camp
        </Link>
      ),
    },
  ];

  if (ready && trained) return null;

  return (
    <section className="mt-8 rounded-xl border border-line bg-surface p-5">
      <h2 className="font-display text-lg font-bold">{ready ? "You're ready to play" : "Get ready in under a minute"}</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className={clsx("rounded-lg border p-4", s.done ? "border-win/30 bg-win/[0.04]" : "border-line bg-ink/50")}>
            <div className="flex items-center gap-2">
              <span className={clsx("grid h-6 w-6 place-items-center rounded-full text-xs font-bold", s.done ? "bg-win text-ink" : "bg-raised text-muted")}>
                {s.done ? "✓" : i + 1}
              </span>
              <span className="font-semibold">{s.title}</span>
            </div>
            <p className="mt-2 text-xs text-muted">{s.body}</p>
            {s.action && <div className="mt-3">{s.action}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}
