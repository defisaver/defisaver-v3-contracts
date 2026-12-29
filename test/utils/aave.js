const hre = require('hardhat');
const { expect } = require('chai');
const { getAssetInfo } = require('@defisaver/tokens');
const dfs = require('@defisaver/sdk');

const {
    addrs,
    nullAddress,
    network,
    chainIds,
    fetchAmountInUSDPrice,
    setBalance,
    approve,
    getContractFromRegistry,
    isNetworkFork,
    openStrategyAndBundleStorage,
} = require('./utils');
const { executeAction } = require('./actions');

const {
    createAaveV3GenericBoostStrategy,
    createAaveV3GenericFLBoostStrategy,
    createAaveV3GenericRepayStrategy,
    createAaveV3GenericFLRepayStrategy,
    createAaveV3GenericBoostOnPriceStrategy,
    createAaveV3GenericFLBoostOnPriceStrategy,
    createAaveV3GenericTsiOptimizedBoostOnPriceStrategy,
    createAaveV3GenericFLTsiOptimizedBoostOnPriceStrategy,
    createAaveV3GenericTsiOptimizedRepayOnPriceStrategy,
    createAaveV3GenericFLTsiOptimizedRepayOnPriceStrategy,
    createAaveV3GenericRepayOnPriceStrategy,
    createAaveV3GenericFLRepayOnPriceStrategy,
    createAaveV3GenericFLCloseToDebtStrategy,
    createAaveV3GenericFLCloseToCollStrategy,
    createAaveV3FLCollateralSwitchStrategy,
    createAaveV3GenericFLCollateralSwitchStrategy,
    createAaveV3GenericFLDebtSwitchStrategy,
} = require('../../strategies-spec/mainnet');

const {
    createAaveV3GenericBoostL2Strategy,
    createAaveV3GenericFLBoostL2Strategy,
    createAaveV3GenericRepayL2Strategy,
    createAaveV3GenericFLRepayL2Strategy,
    createAaveV3GenericBoostOnPriceL2Strategy,
    createAaveV3GenericFLBoostOnPriceL2Strategy,
    createAaveV3GenericTsiOptimizedBoostOnPriceL2Strategy,
    createAaveV3GenericFLTsiOptimizedBoostOnPriceL2Strategy,
    createAaveV3GenericTsiOptimizedRepayOnPriceL2Strategy,
    createAaveV3GenericFLTsiOptimizedRepayOnPriceL2Strategy,
    createAaveV3GenericRepayOnPriceL2Strategy,
    createAaveV3GenericFLRepayOnPriceL2Strategy,
    createAaveV3GenericFLCloseToDebtL2Strategy,
    createAaveV3GenericFLCloseToCollL2Strategy,
    createAaveV3FLCollateralSwitchL2Strategy,
    createAaveV3GenericFLCollateralSwitchL2Strategy,
    createAaveV3GenericFLDebtSwitchL2Strategy,
} = require('../../strategies-spec/l2');

const { createStrategy, createBundle } = require('../strategies/utils/utils-strategies');

const aaveV2assetsDefaultMarket = ['ETH', 'DAI', 'SUSD', 'USDC', 'USDT', 'WBTC', 'CRV', 'AAVE'];

const AAVE_MARKET_DATA_ADDR = '0x057835Ad21a177dbdd3090bB1CAE03EaCF78Fc6d';
const LENDING_POOL_ADDRESS_PROVIDER_V2 = '0xB53C1a33016B2DC2fF3653530bfF1848a515c8c5';

const AAVE_NO_DEBT_MODE = 0;
const STABLE_RATE = 1;
const VARIABLE_RATE = 2;
const WETH_ASSET_ID_IN_AAVE_V3_MARKET = 0;
const WSETH_ASSET_ID_IN_AAVE_V3_MARKET = 1;
const LUSD_ASSET_ID_IN_AAVE_V3_MARKET = 10;
const A_WETH_ADDRESS_V3 = '0x4d5F47FA6A74757f35C14fD3a6Ef8E3C9BC514E8';

const AAVE_V3_AUTOMATION_TEST_PAIRS_BOOST = {
    1: [
        // Core Market pairs
        {
            collSymbol: 'WETH',
            debtSymbol: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 2_500,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'USDT',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 165,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        // Prime Market pairs
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_V3_PRIME_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 185,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'GHO',
            marketAddr: addrs[network].AAVE_V3_PRIME_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 185,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
    ],
    42161: [
        {
            collSymbol: 'WETH',
            debtSymbol: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 2_500,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'USDT',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 165,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
    ],
    8453: [
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDbC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'cbBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 2_500,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'GHO',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'USDbC',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 165,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
    ],
    10: [
        {
            collSymbol: 'WETH',
            debtSymbol: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'WBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 2_500,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 180,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
        {
            collSymbol: 'USDT',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioBoost: 190,
            targetRatioBoost: 165,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 15_000,
            boostAmountInUSD: 5_000,
        },
    ],
};
const AAVE_V3_AUTOMATION_TEST_PAIRS_REPAY = {
    1: [
        // Core Market pairs
        {
            collSymbol: 'WETH',
            debtSymbol: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 205,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'USDT',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 210,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        // Prime Market pairs
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_V3_PRIME_MARKET,
            triggerRatioRepay: 200,
            targetRatioRepay: 235,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'GHO',
            marketAddr: addrs[network].AAVE_V3_PRIME_MARKET,
            triggerRatioRepay: 200,
            targetRatioRepay: 235,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
    ],
    42161: [
        {
            collSymbol: 'WETH',
            debtSymbol: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 205,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'USDT',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 210,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
    ],
    8453: [
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDbC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'GHO',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'cbBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 205,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'USDbC',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 210,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
    ],
    10: [
        {
            collSymbol: 'WETH',
            debtSymbol: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WETH',
            debtSymbol: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 225,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'WBTC',
            debtSymbol: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 205,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
        {
            collSymbol: 'USDT',
            debtSymbol: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            triggerRatioRepay: 165,
            targetRatioRepay: 210,
            collAmountInUSD: 40_000,
            debtAmountInUSD: 20_000,
            repayAmountInUSD: 9_000,
        },
    ],
};

const AAVE_V3_COLL_SWITCH_TEST_PAIRS = [
    {
        fromAsset: 'WETH',
        toAsset: 'USDC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 40_000,
        debtAmountInUSD: 15_000,
        amountToSwitchInUSD: 30_000,
        priceState: 1, // UNDER
        price: 100_000, // Trigger when 1 WETH < 100_000 USDC
    },
    {
        fromAsset: 'USDC',
        toAsset: 'WETH',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256,
        priceState: 0, // OVER
        price: 0.00001, // Trigger when 1 USDC > 0.00001 WETH <=> 1 WETH < 100_000 USDC
    },
    {
        fromAsset: 'WETH',
        toAsset: 'WBTC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: 40_000,
        priceState: 1, // UNDER
        price: 1, // Trigger when 1 WETH < 1 WBTC
    },
];

// For generic collateral switch we open a position with collateral in `fromAsset` and debt in `toAsset`,
// then switch the collateral from `fromAsset` to `toAsset`.
// Every direction (WETH<->USDC, WETH<->WBTC, USDC<->WBTC) is covered with both trigger states
// OVER (0) and UNDER (1), and with both a partial `amountToSwitch` and a full switch (MaxUint256).
// priceState: 0 = OVER (fires when current price > `price`), 1 = UNDER (fires when current price < `price`).
const AAVE_V3_GENERIC_COLL_SWITCH_TEST_PAIRS = [
    // WETH -> USDC
    {
        fromAsset: 'WETH',
        toAsset: 'USDC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 40_000,
        debtAmountInUSD: 15_000,
        amountToSwitchInUSD: 30_000, // partial
        priceState: 1, // UNDER
        price: 100_000, // Trigger when 1 WETH < 100_000 USDC
    },
    {
        fromAsset: 'WETH',
        toAsset: 'USDC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
        priceState: 0, // OVER
        price: 1, // Trigger when 1 WETH > 1 USDC
    },
    // USDC -> WETH
    {
        fromAsset: 'USDC',
        toAsset: 'WETH',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: 30_000, // partial
        priceState: 1, // UNDER
        price: 1, // Trigger when 1 USDC < 1 WETH
    },
    {
        fromAsset: 'USDC',
        toAsset: 'WETH',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
        priceState: 0, // OVER
        price: 0.00001, // Trigger when 1 USDC > 0.00001 WETH <=> 1 WETH < 100_000 USDC
    },
    // WETH -> WBTC
    {
        fromAsset: 'WETH',
        toAsset: 'WBTC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: 40_000, // partial
        priceState: 1, // UNDER
        price: 1, // Trigger when 1 WETH < 1 WBTC
    },
    {
        fromAsset: 'WETH',
        toAsset: 'WBTC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
        priceState: 0, // OVER
        price: 0.0001, // Trigger when 1 WETH > 0.0001 WBTC
    },
    // WBTC -> WETH
    {
        fromAsset: 'WBTC',
        toAsset: 'WETH',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: 30_000, // partial
        priceState: 0, // OVER
        price: 0.001, // Trigger when 1 WBTC > 0.001 WETH
    },
    {
        fromAsset: 'WBTC',
        toAsset: 'WETH',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
        priceState: 1, // UNDER
        price: 1_000, // Trigger when 1 WBTC < 1_000 WETH
    },
    // USDC -> WBTC
    {
        fromAsset: 'USDC',
        toAsset: 'WBTC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: 30_000, // partial
        priceState: 0, // OVER
        price: 0.000001, // Trigger when 1 USDC > 0.000001 WBTC
    },
    {
        fromAsset: 'USDC',
        toAsset: 'WBTC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
        priceState: 1, // UNDER
        price: 1, // Trigger when 1 USDC < 1 WBTC
    },
    // WBTC -> USDC
    {
        fromAsset: 'WBTC',
        toAsset: 'USDC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: 30_000, // partial
        priceState: 0, // OVER
        price: 1, // Trigger when 1 WBTC > 1 USDC
    },
    {
        fromAsset: 'WBTC',
        toAsset: 'USDC',
        marketAddr: addrs[network].AAVE_MARKET,
        collAmountInUSD: 50_000,
        debtAmountInUSD: 25_000,
        amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
        priceState: 1, // UNDER
        price: 10_000_000, // Trigger when 1 WBTC < 10_000_000 USDC
    },
];

// For debt switch we open a position with collateral in `collAsset` and debt in `fromAsset`,
// then switch the debt to `toAsset`.
// Pairs are keyed by chain id (L2s only use assets listed on their core market, fewer pairs).
// Mainnet pairs cover: stable<->stable, volatile<->stable, stable<->volatile, volatile<->volatile,
// each combined with both a partial `amountToSwitch` and a full switch (MaxUint256),
// and both trigger states OVER (0) and UNDER (1).
// priceState: 0 = OVER (fires when current price > `price`), 1 = UNDER (fires when current price < `price`).
const AAVE_V3_DEBT_SWITCH_TEST_PAIRS = {
    1: [
        // stable -> stable
        {
            collAsset: 'WETH',
            fromAsset: 'USDC',
            toAsset: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 50_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: 10_000, // partial
            priceState: 1, // UNDER
            price: 1_000, // Trigger when 1 USDC < 1_000 DAI
        },
        {
            collAsset: 'WETH',
            fromAsset: 'DAI',
            toAsset: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 50_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 0, // OVER
            price: 0.001, // Trigger when 1 DAI > 0.001 USDC
        },
        // volatile -> stable
        {
            collAsset: 'WBTC',
            fromAsset: 'WETH',
            toAsset: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 1, // UNDER
            price: 1_000_000, // Trigger when 1 WETH < 1_000_000 USDC
        },
        {
            collAsset: 'WBTC',
            fromAsset: 'WETH',
            toAsset: 'DAI',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: 12_000, // partial
            priceState: 0, // OVER
            price: 1, // Trigger when 1 WETH > 1 DAI
        },
        // stable -> volatile
        {
            collAsset: 'WBTC',
            fromAsset: 'USDC',
            toAsset: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: 10_000, // partial
            priceState: 0, // OVER
            price: 0.000001, // Trigger when 1 USDC > 0.000001 WETH
        },
        {
            collAsset: 'WBTC',
            fromAsset: 'DAI',
            toAsset: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 1, // UNDER
            price: 1, // Trigger when 1 DAI < 1 WETH
        },
        // volatile -> volatile
        {
            collAsset: 'USDC',
            fromAsset: 'WETH',
            toAsset: 'WBTC',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: 12_000, // partial
            priceState: 1, // UNDER
            price: 1_000, // Trigger when 1 WETH < 1_000 WBTC
        },
        {
            collAsset: 'USDC',
            fromAsset: 'WBTC',
            toAsset: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 0, // OVER
            price: 0.001, // Trigger when 1 WBTC > 0.001 WETH
        },
    ],
    42161: [
        {
            collAsset: 'WETH',
            fromAsset: 'USDC',
            toAsset: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 50_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: 10_000, // partial
            priceState: 1, // UNDER
            price: 1_000, // Trigger when 1 USDC < 1_000 USDT
        },
        {
            collAsset: 'WETH',
            fromAsset: 'USDT',
            toAsset: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 50_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 0, // OVER
            price: 0.001, // Trigger when 1 USDT > 0.001 USDC
        },
    ],
    10: [
        {
            collAsset: 'WETH',
            fromAsset: 'USDC',
            toAsset: 'USDT',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 50_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: 10_000, // partial
            priceState: 1, // UNDER
            price: 1_000, // Trigger when 1 USDC < 1_000 USDT
        },
        {
            collAsset: 'WETH',
            fromAsset: 'USDT',
            toAsset: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 50_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 0, // OVER
            price: 0.001, // Trigger when 1 USDT > 0.001 USDC
        },
    ],
    8453: [
        {
            collAsset: 'cbBTC',
            fromAsset: 'USDC',
            toAsset: 'WETH',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 20_000,
            amountToSwitchInUSD: 10_000, // partial
            priceState: 0, // OVER
            price: 0.000001, // Trigger when 1 USDC > 0.000001 WETH
        },
        {
            collAsset: 'cbBTC',
            fromAsset: 'WETH',
            toAsset: 'USDC',
            marketAddr: addrs[network].AAVE_MARKET,
            collAmountInUSD: 60_000,
            debtAmountInUSD: 25_000,
            amountToSwitchInUSD: hre.ethers.constants.MaxUint256, // full
            priceState: 1, // UNDER
            price: 1_000_000, // Trigger when 1 WETH < 1_000_000 USDC
        },
    ],
};

const getAaveDataProvider = async () => {
    const dataProvider = await hre.ethers.getContractAt(
        'IAaveProtocolDataProviderV2',
        AAVE_MARKET_DATA_ADDR,
    );
    return dataProvider;
};

const getAaveLendingPoolV2 = async () => {
    const lendingPoolAddressProvider = await hre.ethers.getContractAt(
        'ILendingPoolAddressesProviderV2',
        LENDING_POOL_ADDRESS_PROVIDER_V2,
    );
    const lendingPoolAddress = await lendingPoolAddressProvider.getLendingPool();
    const lendingPool = await hre.ethers.getContractAt('ILendingPoolV2', lendingPoolAddress);
    return lendingPool;
};

const getPriceOracle = async () => {
    const lendingPoolAddressProvider = await hre.ethers.getContractAt(
        'ILendingPoolAddressesProviderV2',
        LENDING_POOL_ADDRESS_PROVIDER_V2,
    );
    return lendingPoolAddressProvider.getPriceOracle();
};

const getAaveTokenInfo = async (dataProvider, tokenAddr) => {
    const tokens = await dataProvider.getReserveTokensAddresses(tokenAddr);
    return tokens;
};

const getAaveReserveInfo = async (dataProvider, tokenAddr) => {
    const tokens = await dataProvider.getReserveConfigurationData(tokenAddr);
    return tokens;
};

const getAaveReserveData = async (dataProvider, tokenAddr) => {
    const tokens = await dataProvider.getReserveData(tokenAddr);
    return tokens;
};

const getEstimatedTotalLiquidityForToken = async (tokenAddr) => {
    const dataProvider = await hre.ethers.getContractAt(
        'IAaveProtocolDataProvider',
        addrs[network].AAVE_V3_POOL_DATA_PROVIDER,
    );
    const reserveData = await getAaveReserveData(dataProvider, tokenAddr);
    const totalAToken = reserveData.totalAToken;
    const totalDebt = reserveData.totalVariableDebt;
    return totalAToken.sub(totalDebt);
};

const isAssetBorrowableV3 = async (dataProviderAddr, tokenAddr, checkStableBorrow = false) => {
    const protocolDataProvider = await hre.ethers.getContractAt(
        'IAaveProtocolDataProvider',
        dataProviderAddr,
    );

    const isPausedAsset = await protocolDataProvider.getPaused(tokenAddr);
    const { isActive, isFrozen, stableBorrowRateEnabled } =
        await protocolDataProvider.getReserveConfigurationData(tokenAddr);

    const canBorrow = !isPausedAsset && isActive && !isFrozen;

    if (checkStableBorrow) {
        return canBorrow && stableBorrowRateEnabled;
    }

    return canBorrow;
};

const getAaveV3PositionInfo = async (user, aaveV3View) => {
    const market = addrs[network].AAVE_MARKET;
    const pool = await hre.ethers
        .getContractAt('IPoolAddressesProvider', market)
        .then((c) => hre.ethers.getContractAt('IPoolV3', c.getPool()));
    const {
        eMode: emodeCategoryId,
        collAddr,
        enabledAsColl,
        borrowAddr,
    } = await aaveV3View.getLoanData(market, user);

    const collTokenAddresses = collAddr.filter((e) => e !== nullAddress);
    const useAsCollateralFlags = enabledAsColl.slice(0, collTokenAddresses.length);
    const debtTokenAddresses = borrowAddr.filter((e) => e !== nullAddress);

    const { collAssetIds, collATokenAddresses } = await Promise.all(
        collTokenAddresses.map(async (c) => getAaveReserveData(pool, c)),
    ).then((arr) =>
        arr.reduce(
            (acc, { id, aTokenAddress }) => ({
                collAssetIds: [...acc.collAssetIds, id],
                collATokenAddresses: [...acc.collATokenAddresses, aTokenAddress],
            }),
            {
                collAssetIds: [],
                collATokenAddresses: [],
            },
        ),
    );

    const { debtAssetIds } = await Promise.all(
        debtTokenAddresses.map(async (c) => getAaveReserveData(pool, c)),
    ).then((arr) =>
        arr.reduce(
            (acc, { id }) => ({
                debtAssetIds: [...acc.debtAssetIds, id],
            }),
            {
                debtAssetIds: [],
            },
        ),
    );

    const debtAmounts = await aaveV3View
        .getTokenBalances(market, user, debtTokenAddresses)
        .then((r) => r.map(({ borrowsVariable }) => borrowsVariable));

    const collAmounts = await aaveV3View
        .getTokenBalances(market, user, collTokenAddresses)
        .then((r) => r.map(({ balance }) => balance));

    return {
        collAssetIds,
        collATokenAddresses,
        useAsCollateralFlags,
        collAmounts,

        emodeCategoryId,
        debtTokenAddresses,
        debtAssetIds,
        debtAmounts,
    };
};

const expectTwoAaveV3PositionsToBeEqual = (oldPosition, newPosition) => {
    expect(oldPosition.emodeCategoryId).to.be.eq(newPosition.emodeCategoryId);
    oldPosition.collAssetIds.map((e, i) => expect(e).to.be.eq(newPosition.collAssetIds[i]));
    oldPosition.collATokenAddresses.map((e, i) =>
        expect(e).to.be.eq(newPosition.collATokenAddresses[i]),
    );
    oldPosition.useAsCollateralFlags.map((e, i) =>
        expect(e).to.be.eq(newPosition.useAsCollateralFlags[i]),
    );
    oldPosition.debtTokenAddresses.map((e, i) =>
        expect(e).to.be.eq(newPosition.debtTokenAddresses[i]),
    );
    oldPosition.debtAssetIds.map((e, i) => expect(e).to.be.eq(newPosition.debtAssetIds[i]));

    oldPosition.collAmounts.map((e, i) => {
        expect(newPosition.collAmounts[i]).to.be.gte(e);
        expect(newPosition.collAmounts[i].sub(e)).to.be.lte(e.div(1000));
    });
    oldPosition.debtAmounts.map((e, i) => {
        expect(newPosition.debtAmounts[i]).to.be.gte(e);
        expect(newPosition.debtAmounts[i].sub(e)).to.be.lte(e.div(1000));
    });
};

const openAaveV3ProxyPosition = async (
    eoaAddr,
    proxy,
    collSymbol,
    debtSymbol,
    collAmountInUSD,
    debtAmountInUSD,
    marketAddress = null,
) => {
    const eoaSigner = await hre.ethers.getSigner(eoaAddr);
    const proxyAddr = proxy.address;

    const collAsset = getAssetInfo(collSymbol === 'ETH' ? 'WETH' : collSymbol, chainIds[network]);
    const debtAsset = getAssetInfo(debtSymbol === 'ETH' ? 'WETH' : debtSymbol, chainIds[network]);

    const collAmount = await fetchAmountInUSDPrice(collAsset.symbol, collAmountInUSD);
    const debtAmount = await fetchAmountInUSDPrice(debtAsset.symbol, debtAmountInUSD);

    // Set balance for EOA and approve proxy to spend
    await setBalance(collAsset.address, eoaAddr, collAmount);
    await approve(collAsset.address, proxyAddr, eoaSigner);

    // Get asset IDs from the pool
    const marketAddr = marketAddress || addrs[network].AAVE_MARKET;
    const aaveMarketContract = await hre.ethers.getContractAt('IPoolAddressesProvider', marketAddr);
    const poolAddress = await aaveMarketContract.getPool();
    const poolContractName = network !== 'mainnet' ? 'IL2PoolV3' : 'IPoolV3';
    const poolContract = await hre.ethers.getContractAt(poolContractName, poolAddress);
    const collReserveData = await poolContract.getReserveData(collAsset.address);
    const debtReserveData = await poolContract.getReserveData(debtAsset.address);

    // Use DFS actions to create position through proxy
    const supplyAction = new dfs.actions.aaveV3.AaveV3SupplyAction(
        false,
        marketAddr,
        collAmount.toString(),
        eoaAddr,
        collAsset.address,
        collReserveData.id,
        true,
        true,
        proxyAddr,
    );
    const borrowAction = new dfs.actions.aaveV3.AaveV3BorrowAction(
        false, // useDefaultMarket
        marketAddr, // marketAddr
        debtAmount.toString(), // amount
        eoaAddr, // send tokens to EOA
        VARIABLE_RATE, // rateMode
        debtReserveData.id, // assetId (use reserve ID, not address)
        true, // useOnBehalf
        proxyAddr, // onBehalfAddr
    );
    const recipe = new dfs.Recipe('CreateAaveV3ProxyPositionRecipe', [supplyAction, borrowAction]);

    const functionData = recipe.encodeForDsProxyCall()[1];

    await executeAction('RecipeExecutor', functionData, proxy);
    console.log('AaveV3ProxyPosition opened');
};

const openAaveV3EOAPosition = async (
    eoaAddr,
    proxy,
    collSymbol,
    debtSymbol,
    collAmountInUSD,
    debtAmountInUSD,
    marketAddress = null,
) => {
    const eoaSigner = await hre.ethers.getSigner(eoaAddr);
    const proxyAddr = proxy.address;

    const collAsset = getAssetInfo(collSymbol === 'ETH' ? 'WETH' : collSymbol, chainIds[network]);
    const debtAsset = getAssetInfo(debtSymbol === 'ETH' ? 'WETH' : debtSymbol, chainIds[network]);

    const collAmount = await fetchAmountInUSDPrice(collAsset.symbol, collAmountInUSD);
    const debtAmount = await fetchAmountInUSDPrice(debtAsset.symbol, debtAmountInUSD);

    // Use the passed market address or fall back to default
    const marketAddr = marketAddress || addrs[network].AAVE_MARKET;
    const aaveMarketContract = await hre.ethers.getContractAt('IPoolAddressesProvider', marketAddr);
    const poolAddress = await aaveMarketContract.getPool();

    // Use the appropriate interface based on network
    const poolContractName = network !== 'mainnet' ? 'IL2PoolV3' : 'IPoolV3';
    const poolContract = await hre.ethers.getContractAt(poolContractName, poolAddress, eoaSigner);
    const collReserveData = await poolContract.getReserveData(collAsset.address);
    const debtReserveData = await poolContract.getReserveData(debtAsset.address);

    // Set balance and approve pool contract
    await setBalance(collAsset.address, eoaAddr, collAmount);
    await approve(collAsset.address, proxyAddr, eoaSigner);

    // Approve variable debt token delegation to proxy
    const debtTokenContract = await hre.ethers.getContractAt(
        'IDebtToken',
        debtReserveData.variableDebtTokenAddress,
        eoaSigner,
    );
    await debtTokenContract.approveDelegation(proxyAddr, debtAmount);
    console.log('Debt token approved for delegation');

    // Use DFS actions to create position through proxy
    const supplyAction = new dfs.actions.aaveV3.AaveV3SupplyAction(
        false, // useDefaultMarket
        marketAddr, // marketAddr
        collAmount.toString(), // amount
        eoaAddr, // from
        collAsset.address, // asset
        collReserveData.id, // assetId
        true, // enableAsColl
        true, // useOnBehalf
        eoaAddr, // onBehalf
    );
    const borrowAction = new dfs.actions.aaveV3.AaveV3BorrowAction(
        false, // useDefaultMarket
        marketAddr, // marketAddr
        debtAmount.toString(), // amount
        eoaAddr, // send tokens to EOA
        VARIABLE_RATE, // rateMode
        debtReserveData.id, // assetId
        true, // useOnBehalf
        eoaAddr, // onBehalf
    );
    const recipe = new dfs.Recipe('CreateAaveV3EOAPositionRecipe', [supplyAction, borrowAction]);

    const functionData = recipe.encodeForDsProxyCall()[1];

    await executeAction('RecipeExecutor', functionData, proxy);
    console.log('AaveV3EOAPosition opened via recipe');
};

const getAaveV3PositionRatio = async (userAddr, aaveV3ViewParam, marketAddress = null) => {
    const marketAddr = marketAddress || addrs[network].AAVE_MARKET;

    let aaveV3View = aaveV3ViewParam;
    if (!aaveV3View) {
        aaveV3View = await getContractFromRegistry('AaveV3View', isNetworkFork());
    }

    const ratio = await aaveV3View.getRatio(marketAddr, userAddr);
    return ratio;
};

const deployAaveV3BoostGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);

    let boostStrategy;
    let flBoostStrategy;

    if (isL2) {
        boostStrategy = createAaveV3GenericBoostL2Strategy();
        flBoostStrategy = createAaveV3GenericFLBoostL2Strategy();
    } else {
        boostStrategy = createAaveV3GenericBoostStrategy();
        flBoostStrategy = createAaveV3GenericFLBoostStrategy();
    }

    const continuous = true;
    const boostStrategyId = await createStrategy(...boostStrategy, continuous);
    const flBoostStrategyId = await createStrategy(...flBoostStrategy, continuous);
    const bundleId = await createBundle([boostStrategyId, flBoostStrategyId]);
    return bundleId;
};

const deployAaveV3RepayGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);

    let repayStrategy;
    let flRepayStrategy;

    if (isL2) {
        repayStrategy = createAaveV3GenericRepayL2Strategy();
        flRepayStrategy = createAaveV3GenericFLRepayL2Strategy();
    } else {
        repayStrategy = createAaveV3GenericRepayStrategy();
        flRepayStrategy = createAaveV3GenericFLRepayStrategy();
    }

    const continuous = true;
    const repayStrategyId = await createStrategy(...repayStrategy, continuous);
    const flRepayStrategyId = await createStrategy(...flRepayStrategy, continuous);
    const bundleId = await createBundle([repayStrategyId, flRepayStrategyId]);
    return bundleId;
};

const deployAaveV3BoostOnPriceGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);

    let boostStrategy;
    let flBoostStrategy;

    if (isL2) {
        boostStrategy = createAaveV3GenericBoostOnPriceL2Strategy();
        flBoostStrategy = createAaveV3GenericFLBoostOnPriceL2Strategy();
    } else {
        boostStrategy = createAaveV3GenericBoostOnPriceStrategy();
        flBoostStrategy = createAaveV3GenericFLBoostOnPriceStrategy();
    }

    const continuous = false;
    const boostStrategyId = await createStrategy(...boostStrategy, continuous);
    const flBoostStrategyId = await createStrategy(...flBoostStrategy, continuous);
    const bundleId = await createBundle([boostStrategyId, flBoostStrategyId]);
    return bundleId;
};

const deployAaveV3RepayOnPriceGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);

    let repayStrategy;
    let flRepayStrategy;

    if (isL2) {
        repayStrategy = createAaveV3GenericRepayOnPriceL2Strategy();
        flRepayStrategy = createAaveV3GenericFLRepayOnPriceL2Strategy();
    } else {
        repayStrategy = createAaveV3GenericRepayOnPriceStrategy();
        flRepayStrategy = createAaveV3GenericFLRepayOnPriceStrategy();
    }

    const continuous = false;
    const repayStrategyId = await createStrategy(...repayStrategy, continuous);
    const flRepayStrategyId = await createStrategy(...flRepayStrategy, continuous);
    const bundleId = await createBundle([repayStrategyId, flRepayStrategyId]);
    return bundleId;
};

// TsiOptimized boost / repay on price. The strategies are one-time so they can be partially executed
const deployAaveV3TsiOptimizedOnPriceBundle = async (strategy, flStrategy) => {
    await openStrategyAndBundleStorage(isNetworkFork());

    const continuous = false;
    const strategyId = await createStrategy(...strategy, continuous);
    const flStrategyId = await createStrategy(...flStrategy, continuous);
    return createBundle([strategyId, flStrategyId]);
};

const deployAaveV3TsiOptimizedBoostOnPriceGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    return deployAaveV3TsiOptimizedOnPriceBundle(
        isL2
            ? createAaveV3GenericTsiOptimizedBoostOnPriceL2Strategy()
            : createAaveV3GenericTsiOptimizedBoostOnPriceStrategy(),
        isL2
            ? createAaveV3GenericFLTsiOptimizedBoostOnPriceL2Strategy()
            : createAaveV3GenericFLTsiOptimizedBoostOnPriceStrategy(),
    );
};

const deployAaveV3TsiOptimizedRepayOnPriceGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    return deployAaveV3TsiOptimizedOnPriceBundle(
        isL2
            ? createAaveV3GenericTsiOptimizedRepayOnPriceL2Strategy()
            : createAaveV3GenericTsiOptimizedRepayOnPriceStrategy(),
        isL2
            ? createAaveV3GenericFLTsiOptimizedRepayOnPriceL2Strategy()
            : createAaveV3GenericFLTsiOptimizedRepayOnPriceStrategy(),
    );
};

const deployAaveV3CloseGenericBundle = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);
    const flCloseToDebtStrategy = isL2
        ? createAaveV3GenericFLCloseToDebtL2Strategy()
        : createAaveV3GenericFLCloseToDebtStrategy();
    const flCloseToCollStrategy = isL2
        ? createAaveV3GenericFLCloseToCollL2Strategy()
        : createAaveV3GenericFLCloseToCollStrategy();
    const continuous = false;
    const flCloseToDebtStrategyId = await createStrategy(...flCloseToDebtStrategy, continuous);
    const flCloseToCollStrategyId = await createStrategy(...flCloseToCollStrategy, continuous);
    const bundleId = await createBundle([flCloseToDebtStrategyId, flCloseToCollStrategyId]);
    return bundleId;
};

const setupAaveV3EOAPermissions = async (
    userAddress,
    smartWalletAddress,
    collTokenAddr,
    debtTokenAddr,
    marketAddress = null,
) => {
    console.log('Setting up AaveV3 EOA permissions...');
    console.log(`  - Collateral token: ${collTokenAddr}`);
    console.log(`  - Debt token: ${debtTokenAddr}`);

    // Get user signer
    const userSigner = await hre.ethers.getSigner(userAddress);
    // Get market addresses provider and actual pool
    const marketAddr = marketAddress || addrs[network].AAVE_MARKET;

    try {
        // Approve collateral token for Smart Wallet
        console.log(`  - Approving collateral token ${collTokenAddr} for Smart Wallet`);
        await approve(collTokenAddr, smartWalletAddress, userSigner);

        // Get aToken address and approve it for Smart Wallet (needed for PullTokenAction in repay strategies)
        const poolAddressesProvider = await hre.ethers.getContractAt(
            'IPoolAddressesProvider',
            marketAddr,
        );
        const poolAddress = await poolAddressesProvider.getPool();
        const lendingPool = await hre.ethers.getContractAt('IPoolV3', poolAddress);
        const collReserveData = await lendingPool.getReserveData(collTokenAddr);
        const aTokenAddr = collReserveData.aTokenAddress;

        console.log(`  - Approving aToken ${aTokenAddr} for Smart Wallet`);
        await approve(aTokenAddr, smartWalletAddress, userSigner);

        // Verify aToken balance and approval
        const aTokenContract = await hre.ethers.getContractAt('IERC20', aTokenAddr);
        const aTokenBalance = await aTokenContract.balanceOf(userAddress);
        const aTokenAllowance = await aTokenContract.allowance(userAddress, smartWalletAddress);
        console.log(`  - aToken balance: ${hre.ethers.utils.formatEther(aTokenBalance)}`);
        console.log(`  - aToken allowance: ${hre.ethers.utils.formatEther(aTokenAllowance)}`);

        // Get debt token address and delegate
        console.log(`  - Setting up debt delegation for ${debtTokenAddr}`);
        const reserveData = await lendingPool.getReserveData(debtTokenAddr);
        const variableDebtTokenAddress = reserveData.variableDebtTokenAddress;

        // Delegate debt token to Smart Wallet
        const debtToken = await hre.ethers.getContractAt('IDebtToken', variableDebtTokenAddress);
        console.log(
            `  - Delegating variable debt token ${variableDebtTokenAddress} to Smart Wallet`,
        );
        console.log(`  - Debt token address: ${debtTokenAddr}`);
        console.log(`  - Variable debt token address: ${variableDebtTokenAddress}`);
        console.log(`  - User address: ${userAddress}`);
        console.log(`  - Smart Wallet address: ${smartWalletAddress}`);

        // Check current allowance
        const currentAllowance = await debtToken.borrowAllowance(userAddress, smartWalletAddress);
        console.log(
            `  - Current debt delegation allowance: ${hre.ethers.utils.formatEther(
                currentAllowance,
            )}`,
        );

        if (currentAllowance.lt(hre.ethers.constants.MaxUint256.div(2))) {
            const delegateTx = await debtToken
                .connect(userSigner)
                .approveDelegation(smartWalletAddress, hre.ethers.constants.MaxUint256);
            await delegateTx.wait();

            // Verify the delegation worked
            const newAllowance = await debtToken.borrowAllowance(userAddress, smartWalletAddress);
            console.log(
                `  - New debt delegation allowance: ${hre.ethers.utils.formatEther(newAllowance)}`,
            );

            // Double-check with a fresh contract instance
            const freshDebtToken = await hre.ethers.getContractAt(
                'IDebtToken',
                variableDebtTokenAddress,
            );
            const verifyAllowance = await freshDebtToken.borrowAllowance(
                userAddress,
                smartWalletAddress,
            );
            console.log(
                `  - Verified debt delegation allowance: ${hre.ethers.utils.formatEther(
                    verifyAllowance,
                )}`,
            );
        }

        // Revoke collateral token approval (only aToken approval needed)
        console.log(`  - Revoking collateral token ${collTokenAddr} approval`);
        const collTokenContract = await hre.ethers.getContractAt('IERC20', collTokenAddr);
        await collTokenContract.connect(userSigner).approve(smartWalletAddress, '0');

        console.log('AaveV3 EOA permissions setup completed successfully!');
    } catch (error) {
        console.log('Error setting up permissions:', error.message);
        throw error;
    }
};

const getAaveV3ReserveData = async (tokenAddress, market = null) => {
    const marketAddr = market || addrs[network].AAVE_MARKET;
    const aaveMarketContract = await hre.ethers.getContractAt('IPoolAddressesProvider', marketAddr);
    const poolAddress = await aaveMarketContract.getPool();
    const poolContractName = network !== 'mainnet' ? 'IL2PoolV3' : 'IPoolV3';
    const poolContract = await hre.ethers.getContractAt(poolContractName, poolAddress);
    const reserveData = await poolContract.getReserveData(tokenAddress);
    return reserveData;
};

const deployAaveV3FLCollateralSwitchStrategy = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);
    const flCollateralSwitchStrategy = isL2
        ? createAaveV3FLCollateralSwitchL2Strategy()
        : createAaveV3FLCollateralSwitchStrategy();
    const continuous = false;
    const flCollateralSwitchStrategyId = await createStrategy(
        ...flCollateralSwitchStrategy,
        continuous,
    );
    return flCollateralSwitchStrategyId;
};

const deployAaveV3GenericFLCollateralSwitchStrategy = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);
    const flCollateralSwitchStrategy = isL2
        ? createAaveV3GenericFLCollateralSwitchL2Strategy()
        : createAaveV3GenericFLCollateralSwitchStrategy();
    const continuous = false;
    const flCollateralSwitchStrategyId = await createStrategy(
        ...flCollateralSwitchStrategy,
        continuous,
    );
    return flCollateralSwitchStrategyId;
};

const deployAaveV3GenericFLDebtSwitchStrategy = async () => {
    const isL2 = network !== 'mainnet';
    const isFork = isNetworkFork();
    await openStrategyAndBundleStorage(isFork);
    const flDebtSwitchStrategy = isL2
        ? createAaveV3GenericFLDebtSwitchL2Strategy()
        : createAaveV3GenericFLDebtSwitchStrategy();
    const continuous = false;
    const flDebtSwitchStrategyId = await createStrategy(...flDebtSwitchStrategy, continuous);
    return flDebtSwitchStrategyId;
};

const signATokenPermit = async (owner, token, spender, amount) => {
    const nonce = await token.nonces(owner.address);
    const deadline = (await hre.ethers.provider.getBlock('latest')).timestamp + 3600;
    const domain = {
        name: await token.name(),
        version: '1',
        chainId: (await hre.ethers.provider.getNetwork()).chainId,
        verifyingContract: token.address,
    };
    const signature = await owner._signTypedData(
        domain,
        {
            Permit: [
                { name: 'owner', type: 'address' },
                { name: 'spender', type: 'address' },
                { name: 'value', type: 'uint256' },
                { name: 'nonce', type: 'uint256' },
                { name: 'deadline', type: 'uint256' },
            ],
        },
        { owner: owner.address, spender, value: amount, nonce, deadline },
    );
    return { ...hre.ethers.utils.splitSignature(signature), deadline };
};

module.exports = {
    getAaveDataProvider,
    getAaveLendingPoolV2,
    getAaveTokenInfo,
    getAaveReserveInfo,
    getAaveReserveData,
    isAssetBorrowableV3,
    getEstimatedTotalLiquidityForToken,
    getPriceOracle,
    getAaveV3PositionInfo,
    expectTwoAaveV3PositionsToBeEqual,
    openAaveV3ProxyPosition,
    openAaveV3EOAPosition,
    getAaveV3PositionRatio,
    deployAaveV3BoostGenericBundle,
    deployAaveV3RepayGenericBundle,
    deployAaveV3BoostOnPriceGenericBundle,
    deployAaveV3RepayOnPriceGenericBundle,
    deployAaveV3CloseGenericBundle,
    deployAaveV3TsiOptimizedBoostOnPriceGenericBundle,
    deployAaveV3TsiOptimizedRepayOnPriceGenericBundle,
    setupAaveV3EOAPermissions,
    getAaveV3ReserveData,
    deployAaveV3FLCollateralSwitchStrategy,
    deployAaveV3GenericFLCollateralSwitchStrategy,
    deployAaveV3GenericFLDebtSwitchStrategy,
    AAVE_V3_AUTOMATION_TEST_PAIRS_BOOST,
    AAVE_V3_AUTOMATION_TEST_PAIRS_REPAY,
    aaveV2assetsDefaultMarket,
    signATokenPermit,
    AAVE_NO_DEBT_MODE,
    STABLE_RATE,
    VARIABLE_RATE,
    WETH_ASSET_ID_IN_AAVE_V3_MARKET,
    LUSD_ASSET_ID_IN_AAVE_V3_MARKET,
    WSETH_ASSET_ID_IN_AAVE_V3_MARKET,
    A_WETH_ADDRESS_V3,
    AAVE_V3_COLL_SWITCH_TEST_PAIRS,
    AAVE_V3_GENERIC_COLL_SWITCH_TEST_PAIRS,
    AAVE_V3_DEBT_SWITCH_TEST_PAIRS,
};
