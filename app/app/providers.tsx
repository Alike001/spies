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
