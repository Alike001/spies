// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, ebool} from "@fhevm/solidity/lib/FHE.sol";

/// @title HiddenHand
/// @notice Reusable building blocks for hidden-card games on FHEVM.
/// @dev Cards are encrypted uint8 values. Ranks are 0..3 and JOKER (4) is wild.
///      Every function here keeps values encrypted: nothing is branched on in clear.
library HiddenHand {
    uint8 internal constant RANKS = 4;
    uint8 internal constant JOKER = 4;

    /// @notice Draws a uniform rank in [0, RANKS) from on-chain FHE randomness.
    function draw() internal returns (euint8) {
        return FHE.randEuint8(RANKS);
    }

    /// @notice Draws a card where 1 in 8 is a JOKER and the rest are ranks 0..3.
    /// @dev v = rand(8); v == 7 -> JOKER, otherwise v & 3. Ranks 0,1,2 have p=2/8, rank 3 has p=1/8.
    function drawWithJoker() internal returns (euint8) {
        euint8 v = FHE.randEuint8(8);
        return FHE.select(FHE.eq(v, uint8(7)), FHE.asEuint8(JOKER), FHE.and(v, uint8(3)));
    }

    /// @notice True when `card` does NOT honour `claimed` (a JOKER honours any claim).
    function isLie(euint8 card, uint8 claimed) internal returns (ebool) {
        return FHE.and(FHE.ne(card, claimed), FHE.ne(card, JOKER));
    }

    /// @notice Folds a new card into an accumulated lie bit.
    function accumulateLie(ebool acc, euint8 card, uint8 claimed) internal returns (ebool) {
        ebool l = isLie(card, claimed);
        return FHE.isInitialized(acc) ? FHE.or(acc, l) : l;
    }

    /// @notice A fuse "pull": BOOM when the hidden spark sits at the next segment to burn.
    function fuseBoom(euint8 spark, uint8 burned) internal returns (ebool) {
        return FHE.eq(spark, burned);
    }

    /// @notice Grants decrypt rights on a card to a player and (optionally) their session key.
    function grant(euint8 card, address player, address session) internal {
        FHE.allow(card, player);
        if (session != address(0)) FHE.allow(card, session);
    }
}
