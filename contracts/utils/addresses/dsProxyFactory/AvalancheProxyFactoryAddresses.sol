// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract AvalancheProxyFactoryAddresses {
    /// @dev DS Proxies are not supported on Avalanche. This is the mock factory which will always return false for `isProxy` lookup.
    address internal constant PROXY_FACTORY_ADDR = 0xeb1Cd53B192E639c83D3e16D658Bbbe82421D60d;
}
