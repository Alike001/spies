# Spies

**The war game where every piece is a secret.**

[![Spies: the war game where every piece is a secret](docs/assets/landing.png)](https://github.com/Alike001/spies)

Spies is a two-player strategy game (think chess, but every piece is face down). When two pieces clash, **the blockchain is the referee**: it compares the two encrypted ranks with Zama FHE and announces only who falls. Nobody sees your army: not your opponent, not a server, not us.

- **Play:** _Vercel URL (coming)_
- **Contract (Sepolia, verified):** [`0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF`](https://sepolia.etherscan.io/address/0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF)
- **Prize token:** cUSDTMock (ERC-7984) [`0x4E7B06D78965594eB5EF5414c357ca21E1554491`](https://sepolia.etherscan.io/address/0x4E7B06D78965594eB5EF5414c357ca21E1554491)
- **Video:** _(coming)_
- **Learn in one minute (no wallet):** `/learn` · **Docs:** `/docs`

## The problem

Hidden-rank war games (the family of *Game of the Generals*) have always needed a **third person**: an arbiter who looks at both pieces and announces the result. Players build electronic arbiters ([GGArbiter](https://github.com/tentenponce/GGArbiter): "tired of calling a person to be the arbiter?") and online servers, but each of these still sees both armies. Online, you trust the server every game.

**Spies removes the referee.** Ranks are encrypted in your browser. The contract compares them *without decrypting them* (Fully Homomorphic Encryption), and only the verdict is made public, with a threshold-KMS signature the contract checks.

> Would it break if it were public? **Completely.** If ranks were visible on-chain, the game would be over before the first move.

## How a game works

1. **Arrange** 21 pieces in your 3 home rows (or tap *Shuffle*).
2. **Seal.** Ranks are encrypted client-side and sent with an input proof.
3. **Army Proof.** In FHE, the contract computes `Σ 8^rank` over your 21 encrypted ranks and compares it with the legal constant. With 21 pieces and every count below 8, that sum is unique, so the chain proves your army is legal **without seeing a single rank**. Only the yes/no bit is decrypted.
4. **Move** one piece one square per turn. Squares are public; ranks are not.
5. **Battle.** Moving onto an enemy makes the contract compute the verdict in FHE (`Arbiter.battle`), mark *only that verdict* publicly decryptable, and wait. Anyone can fetch the KMS-signed decryption and call `resolveBattle`; `FHE.checkSignatures` rejects forgeries.
6. **Win** by capturing the flag, or by marching your own flag to the far row (`claimFlagRun`, checked in FHE).
7. **Verify.** After the game, `revealForAudit` makes all 42 ranks public, and the app re-judges every battle against its signed on-chain verdict.

### Rules of battle
Higher rank wins; equal ranks both fall. A **Spy** beats Sergeant and above, but a **Private** beats a Spy. Any piece captures the **Flag**.

## Judging criteria, and where each is met

| Criterion | Where to look |
|---|---|
| **Gameplay & UX** | One-minute Boot Camp (`/learn`); ready checklist (wallet → Sepolia → test ETH); one-tap session keys, so no wallet pop-ups while playing; battle stamps, sound, private guess tags; live games and spectating |
| **Confidentiality** ("would it break if public?") | Ranks are `euint8` from the browser to the end of the game. Only verdicts are ever decrypted. If ranks were public, the game would be over before the first move. |
| **Fairness** | Army Proof (legal army without decrypting it); KMS-signed verdicts checked by `FHE.checkSignatures`; the computer's army is chosen from `FHE.randEuint8`; Replay & Verify re-judges every battle |
| **End-to-end on Sepolia** | Verified contract, real games #1 and #2 played on-chain (tx links above), app reads and writes live |
| **Code quality** | 44 contract tests + 16 rule tests; the `Arbiter` library is reusable for any hidden-rank game; `scripts/play-round.ts` and `app/scripts/sdk-e2e.mts` exercise the real network |
| **Real problem** | Hidden-rank games have always needed a third-person referee who sees both armies. Spies removes that person. |

| Boot Camp | Lobby | Live board |
|---|---|---|
| ![Boot Camp](docs/assets/bootcamp.png) | ![Lobby](docs/assets/lobby.png) | ![Board](docs/assets/board.png) |

## Fairness

| Concern | How Spies handles it |
|---|---|
| Cheating army (three 5-star generals) | Army Proof in FHE, settled with a KMS signature |
| Lying about a battle result | Verdict computed on-chain; KMS signature checked by `FHE.checkSignatures` |
| Computer opponent peeking | The bot's army is chosen by `FHE.randEuint8` from 8 legal layouts; even the bot never sees it |
| Stalling | `claimTimeout` after 10 minutes of inactivity |
| "Trust me" | Replay & Verify re-checks every verdict after the game |

## Halal by design: sponsored prizes, never stakes

Players never pay to play and never wager. A **third party** (a fan, club or brand) can sponsor a confidential cUSDT prize (ERC-7984) for the winner. Players cannot sponsor their own game, the amount stays encrypted, and if the computer wins the prize is refunded to the sponsor.

## Built with Zama

- `@fhevm/solidity` 0.11: `euint8` ranks, `FHE.select` verdict tree, `FHE.randEuint8`, `makePubliclyDecryptable` + `checkSignatures`
- OpenZeppelin Confidential Contracts (ERC-7984) for the prize escrow
- `@zama-fhe/react-sdk` 3.9: `useEncrypt`, `useDecryptPublicValues`
- One-tap session keys (`setSession`): a burner key in your browser signs moves, so there are no wallet pop-ups during play.

## Measured on Sepolia

| Step | Time |
|---|---|
| Encrypt 21 ranks | 17.5 s |
| Seal + Army Proof | 18.5 s + 7.0 s + 13.6 s |
| Move (incl. computer reply) | ~20 s |
| Battle verdict decrypt + settle | 8.7 s + 8.2 s |

FHE cost of `sealArmy`: 12.0M HCU global / 1.3M depth (limits: 20M / 5M). A battle costs 0.83M.

## Repo layout

```
contracts/   Hardhat + fhEVM: SpiesGame.sol, kit/Arbiter.sol, 44 tests, Sepolia scripts
app/         Next.js 15 + wagmi + RainbowKit + Zama React SDK (pages: /, /learn, /play, /game/[id], /docs)
```

```bash
cd contracts && npm install && npx hardhat test      # 44 passing
cd app && npm install && npm test && npm run dev
```

## License

BSD-3-Clause-Clear
