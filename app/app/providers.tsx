"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { useMemo, useState, type ReactNode } from "react";
import { WagmiProvider, http, usePublicClient, useWalletClient } from "wagmi";
import { sepolia } from "wagmi/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RainbowKitProvider, getDefaultConfig, darkTheme } from "@rainbow-me/rainbowkit";
import { ZamaProvider } from "@zama-fhe/react-sdk";
import { createConfig as createZamaConfig } from "@zama-fhe/sdk/viem";
import { web } from "@zama-fhe/sdk/web";
import { sepolia as sepoliaFhe } from "@zama-fhe/sdk/chains";
import { createWalletClient, http as viemHttp, type PublicClient, type WalletClient } from "viem";

const RPC = process.env.NEXT_PUBLIC_SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";

export const wagmiConfig = getDefaultConfig({
  appName: "Spies",
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || "spies-local-dev",
  chains: [sepolia],
  transports: { [sepolia.id]: http(RPC) },
  ssr: true,
});

/**
 * Disconnecting asks the wallet to revoke this site's permission (`wallet_revokePermissions`).
 * A locked MetaMask answers that by popping its unlock window, which feels broken when you only
 * wanted to leave. We skip that call: wagmi still records the disconnect and won't reconnect
 * until you press Connect again.
 */
type Eip1193 = { request: (args: { method: string; params?: unknown }) => Promise<unknown>; __spiesQuietDisconnect?: boolean };
function quietDisconnect(provider: Eip1193 | undefined) {
  if (!provider || provider.__spiesQuietDisconnect || typeof provider.request !== "function") return;
  try {
    const original = provider.request.bind(provider);
    provider.request = (args) => (args?.method === "wallet_revokePermissions" ? Promise.resolve(null) : original(args));
    provider.__spiesQuietDisconnect = true;
  } catch {
    // Some wallets freeze their provider object; they keep the default behaviour.
  }
}
if (typeof window !== "undefined") {
  quietDisconnect((window as unknown as { ethereum?: Eip1193 }).ethereum);
  window.addEventListener("eip6963:announceProvider", (e) => quietDisconnect((e as CustomEvent<{ provider: Eip1193 }>).detail?.provider));
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

/** Read-only fallback so public decryption works before a wallet is connected (spectators, verify). */
const readOnlyWallet = createWalletClient({ chain: sepolia, transport: viemHttp(RPC) });

/**
 * The Zama SDK gets plain viem clients. Its wagmi adapter targets wagmi v3, while RainbowKit
 * still needs wagmi v2, so we bridge through viem and rebuild the config when the wallet changes.
 */
function Zama({ children }: { children: ReactNode }) {
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const key = walletClient?.account?.address ?? "readonly";
  const config = useMemo(
    () =>
      createZamaConfig({
        chains: [sepoliaFhe],
        publicClient: publicClient as PublicClient,
        walletClient: (walletClient ?? readOnlyWallet) as WalletClient,
        relayers: { [sepoliaFhe.id]: web() },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, publicClient],
  );
  return (
    <ZamaProvider key={key} config={config}>
      {children}
    </ZamaProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }));
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={darkTheme({ accentColor: "#FFD208", accentColorForeground: "#0E0E0E", borderRadius: "small" })}>
          <Zama>{children}</Zama>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
