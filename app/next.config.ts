import type { NextConfig } from "next";

// No COOP/COEP: cross-origin isolation would break wallet pop-ups and WalletConnect, and the Zama SDK
// falls back to single-threaded WASM, which is plenty for encrypting 21 small ranks once per game.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // wagmi's Base Account connector imports Coinbase's optional x402 payment packages, which we never use.
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@x402/core/client": false,
      "@x402/evm": false,
      "@x402/evm/exact/client": false,
      "@x402/evm/upto/client": false,
      "@x402/svm/exact/client": false,
      "@react-native-async-storage/async-storage": false,
    };
    config.externals = [...(config.externals || []), "pino-pretty", "lokijs", "encoding"];
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
