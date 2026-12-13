# Spies

**The war game where every piece is a secret.**

> This project is not audited, endorsed or operated by Zama. Use at your own risk.

[![Spies: the war game where every piece is a secret](docs/assets/landing.png)](https://github.com/Alike001/spies)

Spies is a two-player strategy game (think chess, but every piece is face down). When two pieces clash, **the blockchain is the referee**: it compares encrypted ranks with Zama FHE and announces only the result. During play, you know your own ranks; your opponent and the public chain cannot read them. After the game, anyone can reveal all ranks for an audit.

- **Play:** [spies-lime.vercel.app](https://spies-lime.vercel.app) · **[Practice](https://spies-lime.vercel.app/practice)** against the computer in your browser, no wallet needed
- **Watch a full match, unmasked:** [game #7 replay](https://spies-lime.vercel.app/game/7?replay): every move with all 42 ranks revealed, each battle re-judged live against its KMS-signed verdict
- **Contract (Sepolia, verified):** [`0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF`](https://sepolia.etherscan.io/address/0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF)
- **Prize token:** cUSDTMock (ERC-7984) [`0x4E7B06D78965594eB5EF5414c357ca21E1554491`](https://sepolia.etherscan.io/address/0x4E7B06D78965594eB5EF5414c357ca21E1554491)
- **Normal flag win:** [game #7](https://spies-lime.vercel.app/game/7) · [flag-capture settlement](https://sepolia.etherscan.io/tx/0xdb1fa3ea77e10d7b9557bf4e5d37277236f9d2f7d6cb7986e09c3b1194f7f6a6) · [audit reveal](https://sepolia.etherscan.io/tx/0x81d71a4ea8e8f49fabf2d51bddb00aade491e393cf1bb9a3d764183172a7a3dd) · 9 moves, 4 battles, all 42 ranks and verdicts independently checked
- **Earlier full-round regression:** [game #4 audit](https://sepolia.etherscan.io/tx/0xe785b1c522632fdb4dd8de9076dc1fd31c25ed87009fad7a2b0205eafd2547d6) · 18 moves, 4 battles, finished by resignation
- **Live battle proof:** [game #5 settlement](https://sepolia.etherscan.io/tx/0x0f2fa6b030718fa5aa1223ae7dcda9c86bdb75b07604d5105a1a734bcdf3aca4) · attacker wins, displayed by the battle cinematic after the chain confirmed the KMS-signed proof
- **Video:** [3-minute demo on YouTube](https://youtu.be/APAQLNQFiN4)
- **Learn in five quick lessons (no wallet):** `/learn` · **Docs:** `/docs`

## The problem

Hidden-rank war games (the family of *Game of the Generals*) have always needed a **third person**: an arbiter who looks at both pieces and announces the result. Players build electronic arbiters ([GGArbiter](https://github.com/tentenponce/GGArbiter): "tired of calling a person to be the arbiter?") and online servers, but each of these still sees both armies. Online, you trust the server every game.

**Spies removes the rank-knowing referee.** Ranks are encrypted in your browser. The contract compares them *without decrypting them* (Fully Homomorphic Encryption), and the battle verdict is made public with a threshold-KMS signature the contract checks.

> Would it break if it were public? **Completely.** If ranks were visible on-chain, the game would be over before the first move.

## How a game works

1. **Arrange** 21 pieces in your 3 home rows (or tap *Shuffle*).
2. **Seal.** Ranks are encrypted client-side and sent with an input proof.
3. **Army Proof.** In FHE, the contract computes `Σ 8^rank` over your 21 encrypted ranks and compares it with the legal constant. With 21 pieces and every count below 8, that sum is unique, so the chain proves your army is legal **without seeing a single rank**. Only the yes/no bit is decrypted.
4. **Move** one piece one square per turn. Squares are public; ranks are not.
5. **Battle.** Moving onto an enemy makes the contract compute the verdict in FHE (`Arbiter.battle`), mark *only that verdict* publicly decryptable, and wait. Anyone can fetch the KMS-signed decryption and call `resolveBattle`; `FHE.checkSignatures` rejects forgeries.
6. **Win** by capturing the flag, or by marching your own flag to the far row (`claimFlagRun`, checked in FHE).
7. **Verify.** After the game, anyone can call `revealForAudit` to make all 42 ranks public. The app then re-judges every battle against its signed on-chain verdict.

### Rules of battle
Higher rank wins; equal ranks both fall. A **Spy** beats Sergeant and above, but a **Private** beats a Spy. Any piece captures the **Flag**.

## Judging criteria, and where each is met

| Criterion | Where to look |
|---|---|
| **Gameplay & UX** | Practice mode with no wallet (a computer that only uses what a human could see); chess-style move list, coordinates and player bars; 3D board with a Flat view; guided tours; procedural 3D figurines; battle camera, ciphertext ring and proof-stage cinematic; five-lesson Boot Camp (`/learn`); ready checklist; one-tap session keys; sound, private guess tags and spectating |
| **Confidentiality** ("would it break if public?") | Ranks are `euint8` and hidden from opponents during play. Army legality, battle outcomes and flag-run checks reveal only their results. A post-game audit can reveal all ranks. If ranks were public during play, the hidden-rank game would break. |
| **Fairness** | Army Proof (legal army without decrypting it); KMS-signed verdicts checked by `FHE.checkSignatures`; the computer's army is chosen from `FHE.randEuint8`; Replay & Verify re-judges every battle, and the unmasked replay shows each check move by move |
| **End-to-end on Sepolia** | Verified contract; game #7 ended by a normal Flag capture after 9 moves and 4 battles. All 42 ranks were revealed after the match and all four verdicts matched an independent rules check. Game #4 also passed the browser Replay & Verify panel. |
| **Code quality** | 44 contract tests + 37 app tests (rules, field intel, the practice computer, formations, replay reconstruction); the `Arbiter` library is reusable for any hidden-rank game; `scripts/play-round.ts` and `app/scripts/sdk-e2e.mts` exercise the real network |
| **Real problem** | Hidden-rank games have always needed a third-person referee who sees both armies. Spies removes that person. |

| Practice board | Unmasked replay of game #7 |
|---|---|
| ![Practice board](docs/assets/board.png) | ![Replay](docs/assets/replay.png) |

| Boot Camp | Lobby |
|---|---|
| ![Boot Camp](docs/assets/bootcamp.png) | ![Lobby](docs/assets/lobby.png) |

## Fairness

| Concern | How Spies handles it |
|---|---|
| Cheating army (three 5-star generals) | Army Proof in FHE, settled with a KMS signature |
| Lying about a battle result | Verdict computed on-chain; KMS signature checked by `FHE.checkSignatures` |
| Computer opponent peeking | The bot's army is chosen by `FHE.randEuint8` from 8 legal layouts; even the bot never sees it |
| Stalling | `claimTimeout` after 10 minutes of inactivity |
| "Trust me" | Replay & Verify re-checks every verdict after the game |

## Sponsored prizes: no player stake or entry fee

Players never stake or wager. They need Sepolia test ETH for transaction gas. A **third party** (a fan, club or brand) can sponsor a confidential test-token prize for the winner using the deployed `cUSDTMock` ERC-7984 wrapper. Players cannot sponsor their own game, the amount stays encrypted, and if the computer wins the prize is refunded to the sponsor. This test token is separate from Zama's program rewards.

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
