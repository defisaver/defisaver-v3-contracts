// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

contract AvalancheFLAddresses {
    /**
     * DFS Addresses
     *
     */
    address internal constant DFS_REGISTRY_ADDR = 0x3f45907861127fE6Ac657ff56e860026Fb7e16d1;
    address internal constant FEE_FAUCET = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;

    /**
     * Token Addresses
     *
     */
    address internal constant DAI_ADDR = 0xd586E7F844cEa2F87f50152665BCbc2C279D8d70; // DAI.e
    address internal constant ST_ETH_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    address internal constant GHO_ADDR = 0xfc421aD3C883Bf9E7C4f42dE845C4e4405799e73;
    address internal constant CURVEUSD_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;

    /**
     * External Addresses
     *
     */
    // Aave V2 -> Same as Aave V3 for backwards compatibility
    address internal constant AAVE_LENDING_POOL = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
    address internal constant AAVE_LENDING_POOL_ADDRESS_PROVIDER =
        0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb;
    // Aave V3
    address internal constant AAVE_V3_LENDING_POOL = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
    address internal constant AAVE_V3_LENDING_POOL_ADDRESS_PROVIDER =
        0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb;
    // Spark
    address internal constant SPARK_LENDING_POOL_ADDRESS_PROVIDER =
        0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    address internal constant SPARK_LENDING_POOL = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    // Maker
    address internal constant DSS_FLASH_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    // Balancer V2
    address internal constant VAULT_ADDR = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
    // Balancer V3
    address internal constant BALANCER_V3_VAULT_ADDR = 0xbA1333333333a1BA1108E8412f11850A5C319bA9;
    // GHO
    address internal constant GHO_FLASH_MINTER_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    // Uniswap V3
    address internal constant UNI_V3_FACTORY = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    // Morpho Blue
    address internal constant MORPHO_BLUE_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    // Curve USD
    address internal constant CURVEUSD_FLASH_ADDR = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
}
