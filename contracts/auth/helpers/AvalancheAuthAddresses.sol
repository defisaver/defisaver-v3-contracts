// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract AvalancheAuthAddresses {
    // AdminVault and address used in constructor
    address internal constant ADMIN_VAULT_ADDR = 0x2dB1d447302E58b79E1fA1ECbb73958AD1C15c8C;
    address internal constant ADMIN_ADDR = 0xcEd18C818b818ee9Cd2501C9D6143EBeD3375f73;

    // MockDSGuardFactory without real newGuard functionality
    address internal constant DSGUARD_FACTORY_ADDRESS = 0xC2e34D779380Feb9120E5C966572290B2C9EA174;

    // Automation is not supported on Avalanche yet
    address internal constant PROXY_AUTH_ADDRESS = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    address internal constant MODULE_AUTH_ADDRESS = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
}
