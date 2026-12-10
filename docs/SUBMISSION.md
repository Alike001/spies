# Spies: Season 5 submission pack

The [official challenge](https://www.zama.org/post/zama-developer-program-mainnet-season-5-confidential-gaming) and [application form](https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming) require a functioning Sepolia game, smart contract and frontend code, a working website, clear documentation, a **real-person three-minute video pitch**, and an X thread or article. Deadline: **December 14, 2026 at 23:59 AoE**. Record and publish early enough to test every link.

## Links to use

- Play: https://spies-lime.vercel.app
- Source and rules: https://github.com/Alike001/spies
- Verified contract: https://sepolia.etherscan.io/address/0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF
- Normal win: https://spies-lime.vercel.app/game/7
- Flag-capture settlement: https://sepolia.etherscan.io/tx/0xdb1fa3ea77e10d7b9557bf4e5d37277236f9d2f7d6cb7986e09c3b1194f7f6a6
- Audit reveal: https://sepolia.etherscan.io/tx/0x81d71a4ea8e8f49fabf2d51bddb00aade491e393cf1bb9a3d764183172a7a3dd

Game #7 is a **controlled two-wallet test** with legal armies and planned moves. It proves the deployed contract can run a full match with four signed battles, a normal Flag capture, and a post-game audit. It is not evidence of an unscripted human match. The independently checked result was 9 moves, winner side 0, `FlagCaptured`, all 42 ranks revealed after play, and all four verdicts matching the clear-text rules.

## Human-recorded three-minute pitch

Use your own face and voice. Capture the real site, a real match or replay, the Sepolia transaction, and the audit. Keep the browser address and game number visible when showing proof. This script is a speaking guide; say it naturally.

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:25 | You, then the board | “This is Spies, a hidden-rank war game. In this kind of game, an arbiter usually needs to inspect both armies. Put that on a public blockchain and every rank is visible before the first move. The strategy disappears.” |
| 0:25–0:55 | Your figurines facing sealed enemy pieces | “Here, I know my army, but my opponent and the public chain cannot read its ranks during play. Positions and moves are public, so I can still read the board and take risks. The unknown rank behind each enemy piece is the game.” |
| 0:55–1:25 | Setup, sealing, Army Proof | “I arrange 21 pieces and seal them in my browser. The contract checks the encrypted army has exactly the legal pieces. It publishes only whether that check passed. Neither a server nor the contract needs to see my full lineup.” |
| 1:25–2:05 | A real clash and referee feed | “When two pieces meet, the contract compares encrypted ranks with FHE. The KMS decrypts only the verdict and signs it. The contract verifies that signature before the board changes. Here is the battle transaction on Sepolia.” |
| 2:05–2:35 | Game #7 Flag capture and settlement | “This completed game has four battles and ends with a real Flag capture. The winning settlement is on-chain. It is a controlled test with two developer wallets, and the transactions are evidence of the full game loop.” |
| 2:35–3:00 | Replay & Verify panel | “After a match, anyone can reveal all ranks and re-check every battle. All four verdicts in this game matched. Spies only works because the ranks are encrypted *while we play*. Try the live game, then inspect the proof yourself.” |

## X thread draft

1. “Introducing **Spies**: a hidden-rank war game on Ethereum Sepolia. Every piece has a secret rank. The board is public, but your opponent cannot read your army during play. [site link] [board screenshot]”
2. “The twist: no referee sees both armies. Zama FHE checks each encrypted lineup and compares ranks when pieces clash. The KMS signs the public battle verdict; the contract verifies it before the board advances. [contract link]”
3. “A full controlled two-wallet test ended with a normal Flag capture after 9 moves and 4 battles. The Sepolia settlement is here: [transaction link]. After the game, all 42 ranks were revealed and all 4 verdicts matched the rules. [game link]”
4. “Play the computer, challenge a friend, or spectate without a wallet. There is no player stake or entry fee; Sepolia test ETH pays gas. Built for Zama Developer Program Season 5: Confidential Gaming. [site link] [source link]”

## Before submitting

- Record the pitch yourself; the challenge excludes AI-generated video or voice.
- Check the final video duration, audio clarity, live site, contract, full-round game and audit links in a clean browser.
- Publish the X thread or article from your account and save its URL.
- Fill in the [official application](https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming) with the site, source, video and X links; retain the confirmation.
