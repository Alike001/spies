/** Deployed addresses (Sepolia). Source of truth: contracts/deployments/sepolia/SpiesGame.json */
export const SPIES_ADDRESS = "0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF" as const;
/** cUSDTMock (ERC-7984) from zama-ai/protocol-registry testnet.json (CONFIDENTIAL_USDT_MOCK). */
export const CUSDT_ADDRESS = "0x4E7B06D78965594eB5EF5414c357ca21E1554491" as const;
export const SEPOLIA_ID = 11155111;
export const BOT_ADDRESS = "0x0000000000000000000000000000000000000B07" as const;
export const explorerTx = (h: string) => `https://sepolia.etherscan.io/tx/${h}`;
export const explorerAddr = (a: string) => `https://sepolia.etherscan.io/address/${a}`;
export const DEPLOY_BLOCK = 12296803n;
