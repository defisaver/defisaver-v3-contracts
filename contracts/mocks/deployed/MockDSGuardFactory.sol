// SPDX-License-Identifier: MIT
pragma solidity =0.8.24;

/// @notice Helper mock contract used for networks without DSGuard support
contract MockDSGuardFactory {
    /// @dev Will always return false.
    mapping(address => bool) public isGuard;

    function newGuard() public returns (address guard) {
        revert();
    }
}
