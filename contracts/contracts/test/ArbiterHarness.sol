// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {Arbiter} from "../kit/Arbiter.sol";

/// @notice TEST ONLY: exposes the Arbiter kit with cleartext inputs so the rules can be unit-tested.
contract ArbiterHarness is ZamaEthereumConfig {
    euint8 public lastVerdict;
    ebool public lastLegal;

    function judge(uint8 a, uint8 d) external {
        euint8 v = Arbiter.battle(FHE.asEuint8(a), FHE.asEuint8(d));
        FHE.allowThis(v);
        FHE.makePubliclyDecryptable(v);
        lastVerdict = v;
    }

    function legal(uint8[] calldata ranks) external {
        euint8[] memory r = new euint8[](ranks.length);
        for (uint256 i; i < ranks.length; ++i) r[i] = Arbiter.clamp(FHE.asEuint8(ranks[i]));
        ebool ok = Arbiter.armyLegal(r);
        FHE.allowThis(ok);
        FHE.makePubliclyDecryptable(ok);
        lastLegal = ok;
    }
}
