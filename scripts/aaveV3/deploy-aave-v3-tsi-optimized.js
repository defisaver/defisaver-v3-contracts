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
 * FORK_ID is the whole vnet RPC URL or only the part after the domain.
 */
const hre = require('hardhat');
const { topUp } = require('../utils/fork');
const { getOwnerAddr, redeploy, isNetworkFork, network } = require('../../test/utils/utils');
const { addBotCaller } = require('../../test/strategies/utils/utils-strategies');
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

// the storages are not in the registry, so their addresses are set here
const STORAGES = {
    mainnet: {
        strategy: '0xF52551F95ec4A2B4299DcC42fbbc576718Dbf933',
        bundle: '0x223c6aDE533851Df03219f6E3D8B763Bd47f84cf',
    },
    arbitrum: {
        strategy: '0x6aeA695fcd0655650323e9dc5f80Ac0b15A91Da2',
        bundle: '0x8332F2a50A9a6C85a476e1ea33031681291cB694',
    },
    base: {
        strategy: '0x3Ca96CebC7779Ee86685c67c999d0f03158Ee9cA',
        bundle: '0x6AB90ff536f0E2a880DbCdef1bB665C2acC0eDdC',
    },
    optimism: {
        strategy: '0xDdDE69c3Fd246D9D62f9712c814b333728f113A4',
        bundle: '0xc98C5312829006b2D4bBd47162d49B1aa6C275Ab',
    },
};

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
    const strategyStorage = await hre.ethers.getContractAt(
        'StrategyStorage',
        STORAGES[network].strategy,
    );
    const bundleStorage = await hre.ethers.getContractAt('BundleStorage', STORAGES[network].bundle);
    const owner = hre.ethers.provider.getSigner(getOwnerAddr());
    await (await strategyStorage.connect(owner).changeEditPermission(true)).wait();
    await (await bundleStorage.connect(owner).changeEditPermission(true)).wait();

    const strategyIds = [];
    for (const strategy of strategies) {
        const tx = await strategyStorage.createStrategy(...strategy, false, { gasLimit: 5000000 });
        await tx.wait();
        const strategyId = (await strategyStorage.getStrategyCount()).sub(1).toString();
        strategyIds.push(strategyId);

        const [name, triggerIds, actionIds, paramMapping] = strategy;
        console.log(
            JSON.stringify({ strategyId, name, triggerIds, actionIds, paramMapping }, null, 4),
        );
    }
    const [boostId, flBoostId, repayId, flRepayId] = strategyIds;

    // 4. bundles, order: SW boost, SW repay, EOA boost, EOA repay
    const createBundle = async (ids) => {
        await (await bundleStorage.createBundle(ids, { gasLimit: 5000000 })).wait();
        return (await bundleStorage.getBundleCount()).sub(1).toString();
    };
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
