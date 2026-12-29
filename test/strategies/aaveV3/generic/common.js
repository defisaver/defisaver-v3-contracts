// Shared helpers for the AaveV3 generic strategy tests in this folder
const hre = require('hardhat');
const { getAssetInfo } = require('@defisaver/tokens');
const automationSdk = require('@defisaver/automation-sdk');

const {
    getProxy,
    network,
    addrs,
    chainIds,
    takeSnapshot,
    revertToSnapshot,
    getContractFromRegistry,
    getStrategyExecutorContract,
    getAndSetMockExchangeWrapper,
    isNetworkFork,
    redeploy,
    sendEther,
} = require('../../../utils/utils');

const { addBotCaller } = require('../../utils/utils-strategies');
const {
    openAaveV3ProxyPosition,
    openAaveV3EOAPosition,
    setupAaveV3EOAPermissions,
} = require('../../../utils/aave');

// Recipe actions shared by every generic strategy bundle
const COMMON_REDEPLOYS = [
    'AaveV3Borrow',
    'AaveV3Payback',
    'AaveV3Supply',
    'AaveV3Withdraw',
    'AaveV3RatioCheck',
    'AaveV3OpenRatioCheck',
    'AaveV3View',
    'SubProxy',
];

// Both wallet types every strategy is tested with
const WALLET_TYPES = [
    { isEOA: false, label: 'SW' },
    { isEOA: true, label: 'EOA' },
];

// Price trigger configs that are always met, one per RatioState, so on-price
// strategies can execute right after subscribing
const PASSING_PRICE_TRIGGERS = [
    { state: 'UNDER', triggerPrice: 999_999, priceState: automationSdk.enums.RatioState.UNDER },
    { state: 'OVER', triggerPrice: 0, priceState: automationSdk.enums.RatioState.OVER },
];

// Sets up accounts, bot caller, mock exchange and FL address, redeploys the suite-specific
// contracts (triggers etc.) followed by the common recipe actions, then deploys the
// suite's bundle. Returns everything the tests need, incl. the redeployed contract
// instances keyed by name
const setupGenericTestEnv = async ({ extraRedeploys = [], deployBundleFn }) => {
    const isFork = isNetworkFork();
    await hre.network.provider.send('hardhat_setNextBlockBaseFeePerGas', ['0x0']);

    const senderAcc = (await hre.ethers.getSigners())[0];
    const botAcc = (await hre.ethers.getSigners())[1];
    await sendEther(senderAcc, addrs[network].OWNER_ACC, '10');
    const proxy = await getProxy(senderAcc.address);
    await addBotCaller(botAcc.address, isFork);
    const strategyExecutor = (await getStrategyExecutorContract()).connect(botAcc);
    const mockWrapper = await getAndSetMockExchangeWrapper(senderAcc);
    const flAddr = (await getContractFromRegistry('FLAction', isFork)).address;

    const contracts = {};
    for (const name of [...extraRedeploys, ...COMMON_REDEPLOYS]) {
        contracts[name] = await redeploy(name, isFork);
    }

    const bundleId = await deployBundleFn();

    return {
        isFork,
        senderAcc,
        botAcc,
        proxy,
        strategyExecutor,
        mockWrapper,
        flAddr,
        bundleId,
        contracts,
    };
};

// Registers the snapshot-per-test hooks (call inside a describe block)
const useSnapshots = () => {
    let snapshotId;
    beforeEach(async () => {
        snapshotId = await takeSnapshot();
    });
    afterEach(async () => {
        await revertToSnapshot(snapshotId);
    });
};

// Opens an AaveV3 position for either wallet type. EOA positions also delegate
// permissions to the Smart Wallet address that executes the strategy
const openAaveV3TestPosition = async ({
    isEOA,
    senderAcc,
    proxy,
    collAsset,
    debtAsset,
    collAmountInUSD,
    debtAmountInUSD,
    marketAddress,
}) => {
    const openPosition = isEOA ? openAaveV3EOAPosition : openAaveV3ProxyPosition;
    await openPosition(
        senderAcc.address,
        proxy,
        collAsset.symbol,
        debtAsset.symbol,
        collAmountInUSD,
        debtAmountInUSD,
        marketAddress,
    );
    if (isEOA) {
        await setupAaveV3EOAPermissions(
            senderAcc.address,
            proxy.address,
            collAsset.address,
            debtAsset.address,
            marketAddress,
        );
    }
};

// Resolves a test pair into asset infos + a market name for test descriptions
const getTestPairInfo = (pair) => ({
    collAsset: getAssetInfo(
        pair.collSymbol === 'ETH' ? 'WETH' : pair.collSymbol,
        chainIds[network],
    ),
    debtAsset: getAssetInfo(
        pair.debtSymbol === 'ETH' ? 'WETH' : pair.debtSymbol,
        chainIds[network],
    ),
    marketName: pair.marketAddr === addrs[network].AAVE_MARKET ? 'Core Market' : 'Prime Market',
});

// Price of src token in dest token from the market oracle, scaled by 1e18, same as in AaveV3PriceRangeCheck
const getPairPrice = async (marketAddr, srcToken, destToken) => {
    const addressesProvider = await hre.ethers.getContractAt('IPoolAddressesProvider', marketAddr);
    const oracle = await hre.ethers.getContractAt(
        'IAaveV3Oracle',
        await addressesProvider.getPriceOracle(),
    );
    const [srcPrice, destPrice] = await oracle.getAssetsPrices([srcToken, destToken]);
    return srcPrice.mul(hre.ethers.utils.parseUnits('1', 18)).div(destPrice);
};

// Collaterals with LTV 0 on the Core Market. Nothing can be borrowed against them, so the test
// position can't be opened. Hardcoded because tests have to be filtered out before they are defined
const LTV_ZERO_COLLATERALS = { 1: ['USDT'] };

const withoutLtvZeroPairs = (pairs) =>
    pairs.filter((pair) => {
        const isLtvZero =
            pair.marketAddr === addrs[network].AAVE_MARKET &&
            (LTV_ZERO_COLLATERALS[chainIds[network]] || []).includes(pair.collSymbol);

        if (isLtvZero) {
            console.log(
                `SKIPPED: ${pair.collSymbol} / ${pair.debtSymbol} pair, ${pair.collSymbol} has LTV 0 on Aave V3 Core Market so ${pair.debtSymbol} can't be borrowed against it`,
            );
        }
        return !isLtvZero;
    });

module.exports = {
    WALLET_TYPES,
    PASSING_PRICE_TRIGGERS,
    setupGenericTestEnv,
    useSnapshots,
    openAaveV3TestPosition,
    getTestPairInfo,
    getPairPrice,
    withoutLtvZeroPairs,
};
