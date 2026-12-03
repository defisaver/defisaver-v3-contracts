// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract BaseAuthAddresses {
    // AdminVault and address used in constructor
    address internal constant ADMIN_VAULT_ADDR = 0xD8E67968d8a0df4beCf2D50daE1e34d4d80C701C;
    address internal constant ADMIN_ADDR = 0xF8EC1967A719027A95883a89579e7A77699899e4; // Used in AdminVault constructor

    // Used for DSProxy wallets
    address internal constant DSGUARD_FACTORY_ADDRESS = 0x7783da8958013a57a5514737a4FBDFF06A0056e1;

    // Used for DFS automation
    address internal constant PROXY_AUTH_ADDRESS = 0xD34BBE7398F7F08952b033bbaF2D2C84231dCEdc;
    address internal constant MODULE_AUTH_ADDRESS = 0xA9BFa0bFCffBb6d375CE61474BF184E879F4D533;
}
