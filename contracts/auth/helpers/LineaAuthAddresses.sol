// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract LineaAuthAddresses {
    // AdminVault and address used in constructor
    address internal constant ADMIN_VAULT_ADDR = 0x71A9eF13C960c2F1Dd17962d3592A5bcdFaD6De0;
    address internal constant ADMIN_ADDR = 0x6271D249271A9bc9E0285D9865c74a812cEF57b0;

    // MockDSGuardFactory without real newGuard functionality
    address internal constant DSGUARD_FACTORY_ADDRESS = 0x02a516861f41262F22617511d00B6FCcAb65f762;

    // Automation is not supported on Linea yet
    address internal constant PROXY_AUTH_ADDRESS = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    address internal constant MODULE_AUTH_ADDRESS = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
}
