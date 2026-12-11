"use client";

import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import type { Abi, Address, Hex } from "viem";
import { spiesAbi } from "@/lib/abi";
import { SPIES_ADDRESS } from "@/lib/contracts";
import { sessionAccount, sessionClient, SESSION_MIN, SESSION_TOPUP } from "@/lib/session";

export const Phase = { None: 0, Lobby: 1, Setup: 2, Playing: 3, Finished: 4 } as const;
export const REASONS = ["", "Flag captured", "Flag lost in battle", "Flag reached the far side", "Resignation", "Timeout", "No moves"];

export type PieceView = { index: number; square: number; alive: boolean; rank: Hex };
export type GameView = {
  players: readonly [Address, Address];
  sessions: readonly [Address, Address];
  vsBot: boolean;
  phase: number;
  turn: number;
  /** Winning side (0 or 1); 255 while the game is running. */
  winner: number;
  reason: number;
  sealed_: readonly [boolean, boolean];
  proven: readonly [boolean, boolean];
  armyOk: readonly [Hex, Hex];
  lastActionAt: number;
  moves: number;
  battlePending: boolean;
  attacker: number;
  defender: number;
  verdict: Hex;
  claimPending: boolean;
  claimPiece: number;
  claimIsFlag: Hex;
  sponsor: Address;
  prize: Hex;
  revealed: boolean;
};

const ZERO = "0x0000000000000000000000000000000000000000";
let lastBalanceCheck = 0;
const contract = { address: SPIES_ADDRESS, abi: spiesAbi } as const;
/** Untyped view of the same contract, for the generic write dispatcher below. */
const anyContract = { address: SPIES_ADDRESS, abi: spiesAbi as Abi } as const;

export function useGame(id: bigint | undefined) {
  const client = usePublicClient();
  return useQuery({
    queryKey: ["spies", "game", id?.toString()],
    enabled: !!client && id !== undefined,
    refetchInterval: 2000,
    queryFn: async () => {
      const [g, pieces, board] = await Promise.all([
        client!.readContract({ ...contract, functionName: "getGame", args: [id!] }),
        client!.readContract({ ...contract, functionName: "getPieces", args: [id!] }),
        client!.readContract({ ...contract, functionName: "getBoard", args: [id!] }),
      ]);
      const view: GameView = {
        ...g,
        phase: Number(g.phase),
        turn: Number(g.turn),
        winner: Number(g.winner),
        reason: Number(g.reason),
        lastActionAt: Number(g.lastActionAt),
        moves: Number(g.moves),
        attacker: Number(g.attacker),
        defender: Number(g.defender),
        claimPiece: Number(g.claimPiece),
      };
      const ps: PieceView[] = pieces.map((p, index) => ({
        index,
        square: Number(p.square),
        alive: Boolean(p.alive),
        rank: p.rank as Hex,
      }));
      return { game: view, pieces: ps, board: (board as readonly number[]).map(Number) };
    },
  });
}

/** Which side the connected wallet plays in this game, or null for spectators. */
export function useMySide(game: GameView | undefined) {
  const { address } = useAccount();
  return useMemo(() => {
    if (!game || !address) return null;
    const a = address.toLowerCase();
    if (game.players[0].toLowerCase() === a) return 0 as const;
    if (!game.vsBot && game.players[1].toLowerCase() === a) return 1 as const;
    return null;
  }, [game, address]);
}

/**
 * Sends a SpiesGame call from the session key if it is registered for this game, otherwise from the wallet.
 * Calls that may trigger the computer's reply get a fixed gas limit (its move depends on block randomness).
 */
export function useSpiesWrite() {
  const { address } = useAccount();
  const { data: wallet } = useWalletClient();
  const client = usePublicClient();
  const qc = useQueryClient();

  const send = useCallback(
    async (
      functionName: string,
      args: readonly unknown[],
      opts: { game?: GameView; viaWallet?: boolean; gas?: bigint; value?: bigint } = {},
    ) => {
      if (!address || !client) throw new Error("Connect your wallet first");
      const session = sessionAccount(address);
      const useSession =
        !opts.viaWallet &&
        opts.game &&
        opts.game.sessions.some((s) => s.toLowerCase() === session.address.toLowerCase());
      let hash: Hex;
      if (useSession) {
        // Check the one-tap key's balance at most once a minute: it saves a round trip on every move.
        const fresh = Date.now() - lastBalanceCheck < 60_000;
        const bal = fresh ? SESSION_MIN : await client.getBalance({ address: session.address });
        if (!fresh) lastBalanceCheck = Date.now();
        if (bal < SESSION_MIN) {
          if (!wallet) throw new Error("Wallet not ready");
          const top = await wallet.sendTransaction({ to: session.address, value: SESSION_TOPUP });
          await client.waitForTransactionReceipt({ hash: top });
        }
        // Generic dispatcher: functionName/args are checked by the contract, not the type system.
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          hash = await sessionClient(address).writeContract({ ...anyContract, functionName, args, gas: opts.gas } as any);
        } catch (e) {
          lastBalanceCheck = 0; // re-check (and top up) the one-tap key next time
          throw e;
        }
      } else {
        if (!wallet) throw new Error("Wallet not ready");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        hash = await wallet.writeContract({ ...anyContract, functionName, args, gas: opts.gas, value: opts.value } as any);
      }
      const rc = await client.waitForTransactionReceipt({ hash, pollingInterval: 1_000 });
      if (rc.status !== "success") throw new Error(`Transaction reverted: ${hash}`);
      await qc.invalidateQueries({ queryKey: ["spies"] });
      return rc;
    },
    [address, wallet, client, qc],
  );

  return { send, address };
}

export const isZero = (a?: string) => !a || a.toLowerCase() === ZERO;
