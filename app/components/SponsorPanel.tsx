"use client";

import { errMsg } from "@/lib/game";
import { useState } from "react";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { parseAbi } from "viem";
import { Panel } from "./SetupPanel";
import { Phase, isZero, useSpiesWrite, type GameView } from "@/hooks/useSpies";
import { CUSDT_ADDRESS, SPIES_ADDRESS } from "@/lib/contracts";

const USDT_MOCK = "0xa7da08fafdc9097cc0e7d4f113a61e31d7e8e9b0" as const; // underlying of cUSDTMock (public mint)
const erc20 = parseAbi(["function mint(address,uint256)", "function approve(address,uint256) returns (bool)"]);
const wrapper = parseAbi(["function wrap(address to, uint256 amount)", "function setOperator(address operator, uint48 until)"]);

/**
 * Sponsored prizes, never stakes: a third party (a fan, a club, a brand) funds a confidential cUSDT prize
 * for the winner. Players cannot sponsor their own game, and nobody else sees the amount.
 */
export function SponsorPanel({ id, game, side }: { id: bigint; game: GameView; side: 0 | 1 | null }) {
  const { address } = useAccount();
  const { data: wallet } = useWalletClient();
  const client = usePublicClient();
  const { send } = useSpiesWrite();
  const { mutateAsync: encrypt } = useEncrypt();
  const [amount, setAmount] = useState("10");
  const [step, setStep] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const sponsored = !isZero(game.sponsor);
  if (game.phase === Phase.Finished && !sponsored) return null;

  if (sponsored)
    return (
      <Panel title="🎁 Sponsored prize">
        <p className="text-sm text-muted">
          A sponsor has put up a private cUSDT prize for the winner. The amount is encrypted: only the sponsor and the eventual winner can read it.
        </p>
      </Panel>
    );

  if (side !== null)
    return (
      <Panel title="🎁 Prize: sponsors only">
        <p className="text-sm text-muted">Spies has no stakes. A friend or fan can sponsor a private cUSDT prize for this game. Send them the link.</p>
      </Panel>
    );

  async function sponsor() {
    if (!address || !wallet || !client) return;
    setErr(null);
    try {
      const units = BigInt(Math.round(Number(amount) * 1e6));
      if (units <= 0n) throw new Error("Enter an amount");
      const wait = async (h: `0x${string}`) => client.waitForTransactionReceipt({ hash: h });
      setStep("1/5 Minting test USDT…");
      await wait(await wallet.writeContract({ address: USDT_MOCK, abi: erc20, functionName: "mint", args: [address, units] }));
      setStep("2/5 Approving the confidential wrapper…");
      await wait(await wallet.writeContract({ address: USDT_MOCK, abi: erc20, functionName: "approve", args: [CUSDT_ADDRESS, units] }));
      setStep("3/5 Wrapping into confidential cUSDT…");
      await wait(await wallet.writeContract({ address: CUSDT_ADDRESS, abi: wrapper, functionName: "wrap", args: [address, units] }));
      setStep("4/5 Letting Spies hold the prize in escrow…");
      const until = Math.floor(Date.now() / 1000) + 3600;
      await wait(await wallet.writeContract({ address: CUSDT_ADDRESS, abi: wrapper, functionName: "setOperator", args: [SPIES_ADDRESS, until] }));
      setStep("5/5 Encrypting the amount and sponsoring…");
      const enc = await encrypt({ values: [{ value: units, type: "euint64" }], contractAddress: SPIES_ADDRESS, userAddress: address });
      await send("sponsorPrize", [id, enc.encryptedValues[0], enc.inputProof], { viaWallet: true });
      setStep(null);
    } catch (e) {
      setStep(null);
      setErr(errMsg(e));
    }
  }

  return (
    <Panel title="🎁 Sponsor this game">
      <p className="text-sm text-muted">
        Put up a private prize for the winner in confidential cUSDT (test tokens). The amount stays encrypted. If the computer wins, it comes back to you.
      </p>
      {!address ? (
        <p className="mt-3 text-xs text-muted">Connect a wallet to sponsor.</p>
      ) : (
        <div className="mt-3 flex gap-2">
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="w-24 rounded-md border border-line bg-ink px-3 py-2 text-sm" />
          <button onClick={sponsor} disabled={!!step} className="flex-1 rounded-md border border-brass/60 px-3 py-2 text-sm font-semibold text-brass hover:bg-brass/10 disabled:opacity-60">
            {step ? "Working…" : "Sponsor cUSDT"}
          </button>
        </div>
      )}
      {step && <p className="mt-2 text-xs text-brass">{step}</p>}
      {err && <p className="mt-2 break-words text-xs text-loss">{err}</p>}
    </Panel>
  );
}
