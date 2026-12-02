// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

/// @notice Helper mock contract used for networks without DSProxy support
contract MockDSProxyFactory {
    /// @dev Always returns false for `isProxy` lookup.
    mapping(address => bool) public isProxy;

    /// @dev Unsupported
    function build() public returns (address proxy) {
        revert();
    }

    /// @dev Unsupported
    function build(address owner) public returns (address proxy) {
        revert();
    }
}
