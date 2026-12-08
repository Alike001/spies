// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @notice TEST ONLY: local stand-in for the Sepolia cUSDTMock (ERC-7984) so stakes can be unit-tested.
contract MockConfidentialToken is ERC7984, ZamaEthereumConfig {
    constructor() ERC7984("Test cUSDT", "tcUSDT", "") {}

    function mint(address to, uint64 amount) external {
        _mint(to, FHE.asEuint64(amount));
    }
}
