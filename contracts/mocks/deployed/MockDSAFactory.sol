// SPDX-License-Identifier: MIT
pragma solidity =0.8.24;

/// @notice Helper mock contract used for networks without DSA accounts support
contract MockDSAFactory {
    /// @notice By returning 0, no DSA will be detected. Look at SmartWalletUtils.
    function accountID(address) external pure returns (uint64) {
        return 0;
    }
}
