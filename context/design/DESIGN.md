---
version: alpha
name: Spies war room
description: A tactile, legible tabletop game whose hidden ranks are the central visual idea.
colors:
  primary: "#ffd208"
  dark:
    canvas: "#0e0e0e"
    surface: "#1c1e23"
    raised: "#24262b"
    line: "#34373e"
    text: "#f5f5f2"
    muted: "#a3a6ad"
    enemy: "#7aa2ff"
    success: "#3ddc97"
    danger: "#ff5a5f"
  light:
    canvas: "#f3efe5"
    surface: "#fffdf8"
    raised: "#e9e3d5"
    line: "#c7bdab"
    text: "#17191d"
    muted: "#4a5059"
    enemy: "#284ea8"
    success: "#126c49"
    danger: "#a32533"
typography:
  display: { fontFamily: Bricolage Grotesque, fontSize: 64px, fontWeight: 800, lineHeight: 1.02, letterSpacing: -0.04em }
  title: { fontFamily: Bricolage Grotesque, fontSize: 32px, fontWeight: 700, lineHeight: 1.1, letterSpacing: -0.025em }
  body: { fontFamily: Figtree, fontSize: 16px, fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: Figtree, fontSize: 12px, fontWeight: 700, lineHeight: 1.25, letterSpacing: 0.08em }
rounded: { sm: 6px, md: 12px, lg: 20px, full: 999px }
spacing: { xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 40px, xxl: 64px }
motion:
  state-change: { duration: 180ms, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }
  surface-enter: { duration: 500ms, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }
components:
  primary-action: { backgroundColor: "{colors.primary}", textColor: "{colors.dark.canvas}", rounded: "{rounded.sm}", height: 48px }
  panel: { backgroundColor: "{colors.dark.surface}", textColor: "{colors.dark.text}", rounded: "{rounded.md}", padding: 24px }
---

# Spies design

## Overview
Status: proposed. This direction follows the existing build plan and 3D pieces. The actual board is the product, so the opening uses it as the dominant image. The seal, referee proof and post-game reveal form the visual story. Keep the 3D play surface tactile and the controls crisp enough to work at a glance.

## Colors
Dark is the current game theme. Brass means your side and the primary action; steel means the unknown opponent. Green and red indicate a confirmed result only. Keep the public network label visible. The light tokens are reserved for a later accessible theme and are not a request to introduce a toggle before submission.

## Typography
Self-hosted Bricolage Grotesque carries short headlines; Figtree carries instructions and live status. Use tabular figures for game numbers, timers and move counts. Avoid paragraphs wider than 65 characters on the landing page.

## Layout
The board receives most of the visual area. Desktop game: board and a 300–320 px rail. At phone widths, status and proof controls follow the board in document order; actions remain reachable without horizontal scrolling. Landing: a clear hero, a single three-beat demonstration of the core loop, then real game and proof links. The lobby groups readiness above two clear modes and join-by-ID below.

## Elevation & Depth
Depth belongs to the board, figurines, wax seals and battle stage. Interface panels use a quiet hairline and dark surface; avoid stacking cards within cards. The board lighting is warm on ivory and cooler on sealed enemy pieces.

## Shapes
Slightly squared controls and rails belong to a war-room instrument panel. Round pills are for network and phase badges. Piece silhouettes carry rank meaning; sealed enemy silhouettes remain identical during play.

## Motion & Micro-interaction
Selected pieces lift, legal targets light, and battles use the actual referee stages. Slow chain operations show their real phase and transaction link. Follow `prefers-reduced-motion`; never simulate a final verdict before a signed result arrives.

## Voice & Content Strategy
Lead with the game: “Your army has ranks. Theirs is sealed. Move, clash, find the flag.” Explain FHE only after the user understands that choice. State precisely that positions, moves, verdicts and the winner are public; ranks are hidden from opponents during play and can be revealed after a finished game for audit. Say “no entry fee or stakes; Sepolia test ETH pays gas.” Never imply that sponsor prizes come from player wagers.

## Components
- **Hero board:** an illustrative state of the same 3D board and figurines used in play, with a clear “illustration” label; no fake chain activity.
- **Mode selection:** a primary computer route and a human challenge route with one verb each.
- **Live game row:** real Sepolia game ID, phase, moves and direct watch/replay route.
- **Result panel:** natural win reason, replay verification and play-again path.

## Do's and Don'ts
Do show the real game before explaining cryptography. Do make hidden ranks tangible through identical sealed enemy pieces. Do preserve wallet, gas and transaction truths. Don't return to text-labelled tile art, emoji badges, walls of cards, fake live counters or unverified fairness promises.

## References and picks
| Screen and part | Pick | What we take and why |
| --- | --- | --- |
| Landing hierarchy | [Ruckus playable game gallery](https://playruckus.xyz) | A large game title and real rendered game content above explanatory copy. At a 780 px viewport, its display heading measured 48 px with 60 px line height; lead copy measured 18 px with 28 px line height. We keep Spies' own brand, board and typography. |
| Fast play entry | [Chess.com play modes](https://www.chess.com/play) | The route is organized by the player's intent: computer, friend, learn. The live page blocked automated visual inspection, so this is an information-architecture reference only. |
| Spies visual identity | [Existing board scene](../../app/components/three/BoardScene.tsx) | War-room tabletop, ivory versus sealed obsidian, and the 3D scene already implemented. |

Left out: Ruckus' four-game catalog, token balance and VRF claim; Spies has one strategic game and no player stake.

Hand-built: the board showcase and proof strip, because they are product-specific and already exist in local components.

## Screens and states
| Screen | Required states |
| --- | --- |
| Landing | Hero illustration; play and learn actions; honest secret/public boundary; real game links; proof and source links. |
| Lobby | Disconnected, wrong network, unfunded, ready, create pending, create error, join pending, live/open/finished game. |
| Game | Setup, proof pending, each turn, real battle stages, signed verdict, normal victory, loss, audit pending and verified. |
| Boot Camp | Each lesson, explanation of what the chain can see, completion. |

## Proposed changes to the look
None open. This direction extends the current palette and typography; visual approval remains with the project owner after reviewing the running screens.
