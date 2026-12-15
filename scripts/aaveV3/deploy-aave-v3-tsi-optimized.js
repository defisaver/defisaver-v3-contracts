/**
 * Deploys the TSI optimized Aave V3 boost / repay strategies on a Tenderly vnet.
 *
 * 1. Funds the sender, the registry owner and the bots.
 * 2. Deploys StrategyExecutionAmountStorage, then (re)deploys UpdateSub / ToggleSub (they now call it) and the new actions.
 * 3. Creates the 4 generic strategies as one-time (non continuous) strategies, partial execution needs that.
 * 4. Creates the bundles: boost and repay for smart wallets, and the same two for EOAs.
 *    SW and EOA use the same strategies, so each pair of bundles holds the same strategy ids.
 * 5. Adds the bots to BotAuth.
 *
 * Usage (FORK_ID in .env, new vnet: `node cmd/tenderly-cli.js createFork -n <network>`):
 *   npx hardhat run scripts/aaveV3/deploy-aave-v3-tsi-optimized.js --network fork
 */
const hre = require('hardhat');
const { topUp } = require('../utils/fork');
const {
    getOwnerAddr,
    redeploy,
    openStrategyAndBundleStorage,
    isNetworkFork,
    network,
} = require('../../test/utils/utils');
const {
    addBotCaller,
    createStrategy,
    createBundle,
} = require('../../test/strategies/utils/utils-strategies');
const {
    createAaveV3GenericTsiOptimizedBoostOnPriceStrategy,
    createAaveV3GenericFLTsiOptimizedBoostOnPriceStrategy,
    createAaveV3GenericTsiOptimizedRepayOnPriceStrategy,
    createAaveV3GenericFLTsiOptimizedRepayOnPriceStrategy,
} = require('../../strategies-spec/mainnet');
const {
    createAaveV3GenericTsiOptimizedBoostOnPriceL2Strategy,
    createAaveV3GenericFLTsiOptimizedBoostOnPriceL2Strategy,
    createAaveV3GenericTsiOptimizedRepayOnPriceL2Strategy,
    createAaveV3GenericFLTsiOptimizedRepayOnPriceL2Strategy,
} = require('../../strategies-spec/l2');

// same bots as in test/strategies/aaveV3/deploy-open-order.js
const MAINNET_BOTS = [
    '0x61fe1bdcd91E8612a916f86bA50a3EDF3E5654c4',
    '0xC561281982c3042376eB8242d6A78Ab18062674F',
    '0x660B3515F493200C47Ef3DF195abEAfc57Bd6496',
    '0xF14e7451A6836725481d8E9042C22117b2039539',
    '0xB1E5d1260A63163cdCC114cceD9bC0659de96EB8',
    '0x36229a6999EEEb5217482299A6f6eeC76641757B',
];
const L2_BOTS = [
    '0x61fe1bdcd91E8612a916f86bA50a3EDF3E5654c4',
    '0xC561281982c3042376eB8242d6A78Ab18062674F',
];

// StrategyExecutionAmountStorage has to be registered before UpdateSub / ToggleSub are used
const CONTRACTS_TO_DEPLOY = [
    'StrategyExecutionAmountStorage',
    'UpdateSub',
    'ToggleSub',
    'AaveV3StoreRatio',
    'StrategyExecutionAmountCheck',
    'AaveV3PriceRangeCheck',
    'AaveV3TsiOptimizedRatioCheck',
];

async function main() {
    if (!isNetworkFork()) {
        throw new Error('Run this only on a Tenderly vnet: use --network fork');
    }

    const isMainnet = network === 'mainnet';
    const bots = isMainnet ? MAINNET_BOTS : L2_BOTS;
    const strategies = isMainnet
        ? [
              createAaveV3GenericTsiOptimizedBoostOnPriceStrategy(),
              createAaveV3GenericFLTsiOptimizedBoostOnPriceStrategy(),
              createAaveV3GenericTsiOptimizedRepayOnPriceStrategy(),
              createAaveV3GenericFLTsiOptimizedRepayOnPriceStrategy(),
          ]
        : [
              createAaveV3GenericTsiOptimizedBoostOnPriceL2Strategy(),
              createAaveV3GenericFLTsiOptimizedBoostOnPriceL2Strategy(),
              createAaveV3GenericTsiOptimizedRepayOnPriceL2Strategy(),
              createAaveV3GenericFLTsiOptimizedRepayOnPriceL2Strategy(),
          ];

    // 1. fund accounts
    const senderAcc = (await hre.ethers.getSigners())[0];
    await topUp(senderAcc.address, network);
    await topUp(getOwnerAddr(), network);
    for (const bot of bots) await topUp(bot, network);

    // 2. contracts
    for (const name of CONTRACTS_TO_DEPLOY) {
        const contract = await redeploy(name, true);
        console.log(`${name}: ${contract.address}`);
    }

    // 3. strategies, must be one-time (continuous = false) to allow partial execution
    await openStrategyAndBundleStorage(true);
    const strategyIds = [];
    for (const strategy of strategies) {
        strategyIds.push(await createStrategy(...strategy, false));
    }
    const [boostId, flBoostId, repayId, flRepayId] = strategyIds;

    // 4. bundles, order: SW boost, SW repay, EOA boost, EOA repay
    const bundleIds = {};
    for (const walletType of ['SW', 'EOA']) {
        bundleIds[`${walletType} boost`] = await createBundle([boostId, flBoostId]);
        bundleIds[`${walletType} repay`] = await createBundle([repayId, flRepayId]);
    }

    // 5. bots
    for (const bot of bots) await addBotCaller(bot, true);

    console.log('Strategy IDs:', { boostId, flBoostId, repayId, flRepayId });
    console.log('Bundle IDs:', bundleIds);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
