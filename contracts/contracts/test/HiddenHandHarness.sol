// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {HiddenHand} from "../kit/HiddenHand.sol";

/// @notice TEST ONLY: exposes the HiddenHand kit so it can be unit-tested in isolation.
contract HiddenHandHarness is ZamaEthereumConfig {
    euint8[] public cards;
    ebool public lastLie;
    ebool public lastBoom;

    function drawMany(uint8 n, bool withJoker) external {
        delete cards;
        for (uint8 i; i < n; ++i) {
            euint8 c = withJoker ? HiddenHand.drawWithJoker() : HiddenHand.draw();
            FHE.allowThis(c);
            FHE.allow(c, msg.sender);
            cards.push(c);
        }
    }

    function setCards(uint8[] calldata clear) external {
        delete cards;
        for (uint256 i; i < clear.length; ++i) {
            euint8 c = FHE.asEuint8(clear[i]);
            FHE.allowThis(c);
            cards.push(c);
        }
    }

    function computeLie(uint8 claimed) external {
        ebool acc;
        for (uint256 i; i < cards.length; ++i) acc = HiddenHand.accumulateLie(acc, cards[i], claimed);
        FHE.allowThis(acc);
        FHE.makePubliclyDecryptable(acc);
        lastLie = acc;
    }

    function computeBoom(uint8 spark, uint8 burned) external {
        ebool b = HiddenHand.fuseBoom(FHE.asEuint8(spark), burned);
        FHE.allowThis(b);
        FHE.makePubliclyDecryptable(b);
        lastBoom = b;
    }

    function grantAll(address to) external {
        for (uint256 i; i < cards.length; ++i) HiddenHand.grant(cards[i], to, address(0));
    }

    function verify(bool clear, bytes calldata proof) external {
        bytes32[] memory h = new bytes32[](1);
        h[0] = FHE.toBytes32(lastLie);
        FHE.checkSignatures(h, abi.encode(clear), proof);
    }

    function allCards() external view returns (euint8[] memory) {
        return cards;
    }
}
