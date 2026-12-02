// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract OptimismAuthAddresses {
    // AdminVault and address used in constructor
    address internal constant ADMIN_VAULT_ADDR = 0x136b1bEAfff362530F98f10E3D8C38f3a3F3d38C;
    address internal constant ADMIN_ADDR = 0x98118fD1Da4b3369AEe87778168e97044980632F;

    // Used for DSProxy wallets
    address internal constant DSGUARD_FACTORY_ADDRESS = 0xc19d0F1E2b38AA283E226Ca4044766A43aA7B02b;

    // Used for DFS automation
    address internal constant PROXY_AUTH_ADDRESS = 0xD6ae16A1aF3002D75Cc848f68060dE74Eccc6043;
    address internal constant MODULE_AUTH_ADDRESS = 0x6D6Bc726955d46AC4EBbEe0f2c3Ed01128E261A6;
}
