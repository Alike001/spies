// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";

/// @title Arbiter: an encrypted referee for hidden-rank games
/// @notice Judges battles between pieces whose ranks stay encrypted, and proves that a secret army
///         has the legal composition, without ever decrypting a rank.
/// @dev Ranks: 0 Flag, 1 Spy (x2), 2 Private (x6), 3..14 Sergeant..5-star General (x1 each). 21 pieces.
library Arbiter {
    uint8 internal constant FLAG = 0;
    uint8 internal constant SPY = 1;
    uint8 internal constant PRIVATE = 2;
    uint8 internal constant SERGEANT = 3;
    uint8 internal constant TOP_RANK = 14;
    uint8 internal constant ARMY_SIZE = 21;

    /// Battle verdicts (the only thing ever made public about a battle).
    uint8 internal constant ATTACKER_WINS = 0;
    uint8 internal constant DEFENDER_WINS = 1;
    uint8 internal constant BOTH_FALL = 2;
    uint8 internal constant FLAG_CAPTURED = 3; // attacker wins and the defender was the Flag
    uint8 internal constant ATTACKER_FLAG_LOST = 4; // attacker was the Flag and lost

    /// @notice Sum of 8^rank over a legal army. Unique for 21 pieces when every count < 8
    ///         (any other multiset of 21 values would need carries, which raise the base-8 digit sum).
    function legalSignature() internal pure returns (uint64 e) {
        e = 1 + (uint64(2) << 3) + (uint64(6) << 6);
        for (uint64 r = SERGEANT; r <= TOP_RANK; r++) e += uint64(1) << (3 * r);
    }

    /// @notice Clamps a submitted rank so anything above TOP_RANK lands in an "invalid" bucket (15).
    function clamp(euint8 r) internal returns (euint8) {
        return FHE.min(r, uint8(TOP_RANK + 1));
    }

    /// @notice Encrypted "is this army legal?" bit. `ranks` must be clamped and length 21.
    function armyLegal(euint8[] memory ranks) internal returns (ebool) {
        uint256 n = ranks.length;
        euint64[] memory terms = new euint64[](n);
        euint64 one = FHE.asEuint64(1);
        for (uint256 i; i < n; ++i) terms[i] = FHE.shl(one, FHE.mul(ranks[i], uint8(3)));
        // Pairwise (tree) sum keeps the dependency depth at log2(21) ~ 5 additions.
        while (n > 1) {
            uint256 half = (n + 1) / 2;
            for (uint256 i; i < n / 2; ++i) terms[i] = FHE.add(terms[2 * i], terms[2 * i + 1]);
            if (n % 2 == 1) terms[half - 1] = terms[n - 1];
            n = half;
        }
        return FHE.eq(terms[0], legalSignature());
    }

    /// @notice Encrypted battle verdict between attacker rank `a` and defender rank `d`.
    function battle(euint8 a, euint8 d) internal returns (euint8) {
        ebool same = FHE.eq(a, d);
        ebool aFlag = FHE.eq(a, FLAG);
        ebool flagVsFlag = FHE.and(same, aFlag);
        ebool spySnipes = FHE.and(FHE.eq(a, SPY), FHE.ge(d, SERGEANT));
        ebool spyDefends = FHE.and(FHE.eq(d, SPY), FHE.ge(a, SERGEANT));
        ebool aWins = FHE.or(FHE.or(FHE.and(FHE.gt(a, d), FHE.not(spyDefends)), spySnipes), flagVsFlag);
        ebool both = FHE.and(same, FHE.not(flagVsFlag));

        euint8 win = FHE.select(FHE.eq(d, FLAG), FHE.asEuint8(FLAG_CAPTURED), FHE.asEuint8(ATTACKER_WINS));
        euint8 lose = FHE.select(aFlag, FHE.asEuint8(ATTACKER_FLAG_LOST), FHE.asEuint8(DEFENDER_WINS));
        lose = FHE.select(both, FHE.asEuint8(BOTH_FALL), lose);
        return FHE.select(aWins, win, lose);
    }

    /// @notice Encrypted "is this piece the Flag?" bit (for Flag-run claims).
    function isFlag(euint8 r) internal returns (ebool) {
        return FHE.eq(r, FLAG);
    }
}
