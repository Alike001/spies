"use client";
/**
 * One-tap session key: a burner key kept in this browser only, registered on-chain with setSession().
 * It signs moves so play has no wallet pop-ups. It never holds more than a few cents of test ETH.
 */
import { createWalletClient, http, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

const RPC = process.env.NEXT_PUBLIC_SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";
const key = (owner: string) => `spies.session.${owner.toLowerCase()}`;

export function getSessionKey(owner: string): Hex {
  const k = key(owner);
  let pk = localStorage.getItem(k) as Hex | null;
  if (!pk) {
    pk = generatePrivateKey();
    localStorage.setItem(k, pk);
  }
  return pk;
}

export function sessionAccount(owner: string) {
  return privateKeyToAccount(getSessionKey(owner));
}

export function sessionClient(owner: string) {
  return createWalletClient({ account: sessionAccount(owner), chain: sepolia, transport: http(RPC) });
}

/** Amount sent to the session key when it runs low: enough for roughly 40 moves on Sepolia. */
export const SESSION_TOPUP = 3_000_000_000_000_000n; // 0.003 ETH
export const SESSION_MIN = 1_000_000_000_000_000n; // 0.001 ETH
