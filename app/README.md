# Spies app

Next.js 15 frontend for Spies. See the root README.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # rule tests (mirror the on-chain Arbiter)
npm run build
```

Optional env: `NEXT_PUBLIC_SEPOLIA_RPC`. Set `NEXT_PUBLIC_WC_PROJECT_ID` to a public [Reown Project ID](https://dashboard.reown.com/) for WalletConnect and mobile wallet connections on a deployed site.

The `cuer` override keeps WalletConnect QR rendering compatible with `qr@0.7`: RainbowKit 2.2.11 pins `cuer@0.0.3`, which crashes on `border=0`. See [RainbowKit issue #2677](https://github.com/rainbow-me/rainbowkit/issues/2677) and its [0.0.4 fix](https://github.com/rainbow-me/rainbowkit/pull/2716).
