// SPDX-License-Identifier: MIT
// Varian pembanding: logika sama, deduplikasi dimatikan. Tidak untuk produksi.
pragma solidity 0.8.38;

import {RoyaltyDistribution} from "./RoyaltyDistribution.sol";

contract RoyaltyDistributionNoDedup is RoyaltyDistribution {
    constructor(address admin, address oracle) RoyaltyDistribution(admin, oracle) {}

    function _assertNewBatch(bytes32) internal view override {}

    function _assertNewUsage(bytes32) internal view override {}
}
