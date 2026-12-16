// AaveV3 TsiOptimized Boost On Price strategies
const hre = require('hardhat');
const { expect } = require('chai');
const automationSdk = require('@defisaver/automation-sdk');

const {
    network,
    chainIds,
    formatMockExchangeObjUsdFeed,
    fetchAmountInUSDPrice,
    addBalancerFlLiquidity,
    getAddrFromRegistry,
    balanceOf,
    nullAddress,
} = require('../../../utils/utils');

const { subAaveV3TsiOptimizedOnPriceGeneric } = require('../../utils/strategy-subs');
const {
    callAaveV3TsiOptimizedBoostOnPriceStrategy,
    callAaveV3TsiOptimizedFLBoostOnPriceStrategy,
} = require('../../utils/strategy-calls');
const {
    AAVE_V3_AUTOMATION_TEST_PAIRS_BOOST,
    getAaveV3PositionRatio,
    deployAaveV3TsiOptimizedBoostOnPriceGenericBundle,
    getAaveV3ReserveData,
} = require('../../../utils/aave');
const {
    WALLET_TYPES,
    setupGenericTestEnv,
    useSnapshots,
    openAaveV3TestPosition,
    getTestPairInfo,
    getPairPrice,
    withoutLtvZeroPairs,
} = require('./common');

// TsiOptimized boost borrows a fixed total amount of the debt asset and supplies it as collateral,
// either in one tx or in multiple partial executions. The sub stays active (and the price trigger
// is skipped) until an execution is sent without the partial execution flag.
const RATIO_STATE_IN_BOOST = 0;
const MINIMUM_RATIO = hre.ethers.utils.parseUnits('1.1', 18);
// only used by backend
const TSI = '50000000000000000'; // 0.05 in 1e18
const SLIPPAGE = '20000000000000000'; // 0.02 in 1e18
// price trigger which is always met
const TRIGGER_PRICE = 999_999;

const runTsiOptimizedBoostTests = () => {
    describe('AaveV3 TsiOptimized Boost On Price Strategies', () => {
        const strategyExecutorName =
            network === 'mainnet' ? 'StrategyExecutor' : 'StrategyExecutorL2';

        let env;
        let strategyExecutor;
        let partialExecutionStorage;
        let amountStorage;
        let subStorage;

        before(async () => {
            env = await setupGenericTestEnv({
                extraRedeploys: [
                    // StrategyExecutor approves the start of partial execution, RecipeExecutor requires it
                    strategyExecutorName,
                    'RecipeExecutor',
                    'StrategyPartialExecutionStorage',
                    'StrategyExecutionAmountStorage',
                    'AaveV3StoreRatio',
                    'StrategyExecutionAmountCheck',
                    'AaveV3PriceRangeCheck',
                    'AaveV3TsiOptimizedRatioCheck',
                    'AaveV3QuotePriceTrigger',
                ],
                deployBundleFn: deployAaveV3TsiOptimizedBoostOnPriceGenericBundle,
            });

            strategyExecutor = env.contracts[strategyExecutorName].connect(env.botAcc);
            partialExecutionStorage = env.contracts.StrategyPartialExecutionStorage;
            amountStorage = env.contracts.StrategyExecutionAmountStorage;
            subStorage = await hre.ethers.getContractAt(
                'SubStorage',
                await getAddrFromRegistry('SubStorage'),
            );
        });

        useSnapshots();

        // Opens a position and subscribes. Returns the sub data and a function which executes it
        const setupSub = async ({ pair, isEOA, isFLStrategy, subOverrides = {} }) => {
            const { senderAcc, proxy, mockWrapper, flAddr, bundleId } = env;
            const { collAsset, debtAsset } = getTestPairInfo(pair);
            const { collAmountInUSD, debtAmountInUSD, boostAmountInUSD, marketAddr } = pair;
            const positionOwner = isEOA ? senderAcc.address : proxy.address;

            await openAaveV3TestPosition({
                isEOA,
                senderAcc,
                proxy,
                collAsset,
                debtAsset,
                collAmountInUSD,
                debtAmountInUSD,
                marketAddress: marketAddr,
            });

            const collReserveData = await getAaveV3ReserveData(collAsset.address, marketAddr);
            const debtReserveData = await getAaveV3ReserveData(debtAsset.address, marketAddr);

            // boost sells debt asset for collateral
            const targetAmount = await fetchAmountInUSDPrice(debtAsset.symbol, boostAmountInUSD);
            const price = await getPairPrice(marketAddr, debtAsset.address, collAsset.address);

            const { subId, strategySub } = await subAaveV3TsiOptimizedOnPriceGeneric(proxy, {
                bundleId,
                triggerPrice: TRIGGER_PRICE,
                priceState: automationSdk.enums.RatioState.UNDER,
                collAsset: collAsset.address,
                collAssetId: collReserveData.id,
                debtAsset: debtAsset.address,
                debtAssetId: debtReserveData.id,
                marketAddr,
                user: positionOwner,
                ratioState: RATIO_STATE_IN_BOOST,
                minimumRatio: MINIMUM_RATIO,
                targetAmount,
                minPrice: price.mul(95).div(100),
                maxPrice: price.mul(105).div(100),
                tsi: TSI,
                slippage: SLIPPAGE,
                ...subOverrides,
            });

            await addBalancerFlLiquidity(debtAsset.address);
            await addBalancerFlLiquidity(collAsset.address);

            const execute = async (amount, { isPartial = false, reportedAmount } = {}) => {
                const exchangeObject = await formatMockExchangeObjUsdFeed(
                    debtAsset,
                    collAsset,
                    amount,
                    mockWrapper,
                );
                const call = isFLStrategy
                    ? callAaveV3TsiOptimizedFLBoostOnPriceStrategy
                    : callAaveV3TsiOptimizedBoostOnPriceStrategy;

                await call({
                    strategyExecutor,
                    strategyIndex: isFLStrategy ? 1 : 0,
                    subId,
                    strategySub,
                    exchangeObject,
                    amount,
                    // amount the bot claims to execute
                    currentAmount: reportedAmount || amount,
                    isPartial,
                    flAddr,
                });
            };

            const getPositionState = async (label) => {
                const coll = await balanceOf(collReserveData.aTokenAddress, positionOwner);
                const debt = await balanceOf(
                    debtReserveData.variableDebtTokenAddress,
                    positionOwner,
                );
                const ratio = await getAaveV3PositionRatio(positionOwner, null, marketAddr);
                console.log(
                    `${label}: coll ${hre.ethers.utils.formatUnits(coll, collAsset.decimals)} ${
                        collAsset.symbol
                    }, debt ${hre.ethers.utils.formatUnits(debt, debtAsset.decimals)} ${
                        debtAsset.symbol
                    }, ratio ${ratio}`,
                );
                return { coll, debt, ratio };
            };

            return { subId, debtAsset, targetAmount, execute, getPositionState };
        };

        const baseTest = async ({ pair, isEOA, isFLStrategy, withPartialExecutions }) => {
            const { proxy } = env;
            const { subId, debtAsset, targetAmount, execute, getPositionState } = await setupSub({
                pair,
                isEOA,
                isFLStrategy,
            });

            // 50% + 25% + the rest (25%), or everything at once
            const half = targetAmount.div(2);
            const quarter = targetAmount.div(4);
            const amounts = withPartialExecutions
                ? [half, quarter, targetAmount.sub(half).sub(quarter)]
                : [targetAmount];

            let state = await getPositionState('BEFORE');
            let executedAmount = hre.ethers.constants.Zero;

            for (let i = 0; i < amounts.length; i++) {
                const amount = amounts[i];
                const isPartial = i < amounts.length - 1;

                await execute(amount, { isPartial });
                executedAmount = executedAmount.add(amount);

                const newState = await getPositionState(`AFTER EXECUTION ${i + 1}`);
                expect(newState.ratio).to.be.lt(state.ratio);
                expect(newState.debt.sub(state.debt)).to.be.closeTo(amount, amount.div(1000));
                expect(newState.coll).to.be.gt(state.coll);
                state = newState;

                // sub stays active until the final execution, which clears both storages
                const storedSub = await subStorage.getSub(subId);
                const partialExecutionWallet =
                    await partialExecutionStorage.getSubPartialExecutionWallet(subId);
                const amountState = await amountStorage.getAmountState(subId);

                expect(storedSub.isEnabled).to.be.eq(isPartial);
                expect(partialExecutionWallet).to.be.eq(isPartial ? proxy.address : nullAddress);
                expect(amountState.wallet).to.be.eq(isPartial ? proxy.address : nullAddress);
                expect(amountState.executedAmount).to.be.eq(isPartial ? executedAmount : 0);
                expect(amountState.targetAmount).to.be.eq(isPartial ? targetAmount : 0);
                expect(amountState.token.toLowerCase()).to.be.eq(
                    isPartial ? debtAsset.address.toLowerCase() : nullAddress,
                );
            }
        };

        const testPairs = withoutLtvZeroPairs(
            AAVE_V3_AUTOMATION_TEST_PAIRS_BOOST[chainIds[network]] || [],
        );

        testPairs.forEach((pair) => {
            const { marketName } = getTestPairInfo(pair);
            const pairName = `${pair.collSymbol} / ${pair.debtSymbol} pair on Aave V3 ${marketName}`;

            WALLET_TYPES.forEach(({ isEOA, label }) => {
                [false, true].forEach((isFLStrategy) => {
                    const strategyName = `${label}${isFLStrategy ? ' FL' : ''} TsiOptimized Boost`;

                    [false, true].forEach((withPartialExecutions) => {
                        const txs = withPartialExecutions ? 'in 3 txs' : 'in 1 tx';

                        it(`... should execute aaveV3 ${strategyName} on price ${txs} for ${pairName}`, async () => {
                            await baseTest({
                                pair,
                                isEOA,
                                isFLStrategy,
                                withPartialExecutions,
                            });
                        });
                    });
                });
            });
        });

        // Checks which protect the user, tested on the first pair only
        const pair = testPairs[0];
        if (!pair) return;

        [false, true].forEach((isFLStrategy) => {
            const strategyName = `${isFLStrategy ? 'FL ' : ''}TsiOptimized Boost`;
            const setup = (subOverrides) =>
                setupSub({ pair, isEOA: false, isFLStrategy, subOverrides });

            it(`... should not execute aaveV3 ${strategyName} above target amount across partial executions`, async () => {
                const { targetAmount, execute } = await setup();

                await execute(targetAmount.mul(3).div(4), { isPartial: true });

                await expect(execute(targetAmount.div(2), { isPartial: true })).to.be.reverted;
                await expect(execute(targetAmount.div(2))).to.be.reverted;
                await execute(targetAmount.div(4));
            });

            // Known and accepted risk: the amount check uses the amount reported by the bot, which
            // could differ from the amount that is actually executed
            it(`... should execute aaveV3 ${strategyName} above target amount when bot reports a smaller amount`, async () => {
                const { subId, targetAmount, execute, getPositionState } = await setup();
                const amount = targetAmount.mul(3).div(2);
                const stateBefore = await getPositionState('BEFORE');

                await execute(amount, { isPartial: true, reportedAmount: 1 });

                const stateAfter = await getPositionState('AFTER');
                expect(stateAfter.debt.sub(stateBefore.debt)).to.be.closeTo(
                    amount,
                    amount.div(1000),
                );
                const { executedAmount } = await amountStorage.getAmountState(subId);
                expect(executedAmount).to.be.eq(1);
            });

            it(`... should not execute aaveV3 ${strategyName} outside of the price range`, async () => {
                const { targetAmount, execute } = await setup({ minPrice: 0, maxPrice: 1 });

                await expect(execute(targetAmount)).to.be.reverted;
            });
        });

        it('... should not execute aaveV3 TsiOptimized Boost below minimum ratio', async () => {
            const { targetAmount, execute } = await setupSub({
                pair,
                isEOA: false,
                isFLStrategy: false,
                subOverrides: { minimumRatio: hre.ethers.utils.parseUnits('10', 18) },
            });

            await expect(execute(targetAmount)).to.be.reverted;
        });
    });
};

module.exports = {
    runTsiOptimizedBoostTests,
};
