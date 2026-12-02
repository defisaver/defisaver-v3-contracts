// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract AvalancheDSAProxyFactoryAddresses {
    /// @dev DSA Proxies are not supported on Avalanche. This is the mock factory which will always return 0 for `accountID` lookup.
    address internal constant DSA_LIST_ADDR = 0xD90e339e6ffd6f6fB17b6a87Ef53C58Df4A377cA;
}
