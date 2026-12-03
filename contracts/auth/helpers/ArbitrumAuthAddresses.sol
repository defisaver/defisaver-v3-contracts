// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract ArbitrumAuthAddresses {
    // AdminVault and address used in constructor
    address internal constant ADMIN_VAULT_ADDR = 0xd47D8D97cAd12A866900eEc6Cde1962529F25351;
    address internal constant ADMIN_ADDR = 0x6AFEA85cFAB61e3a55Ad2e4537252Ec05796BEfa;

    // Used for DSProxy wallets
    address internal constant DSGUARD_FACTORY_ADDRESS = 0x5261abC3a94a6475D0A1171daE94A5f84fbaEcD2;

    // Used for DFS automation
    address internal constant PROXY_AUTH_ADDRESS = 0xF3A8479538319756e100C386b3E60BF783680d8f;
    address internal constant MODULE_AUTH_ADDRESS = 0xb3D6b7F561C1F250bF7f0F00eFD19FAE6cE533dd;
}
