const hre = require('hardhat');
const { expect } = require('chai');

const { ilks, getAssetInfo } = require('@defisaver/tokens');
const automationSdk = require('@defisaver/automation-sdk');

const {
    getProxy,
    redeploy,
    fetchAmountinUSDPrice,
    openStrategyAndBundleStorage,
    redeployCore,
    balanceOf,
    getAddrFromRegistry,
    setBalance,
    approve,
    depositToWeth,
    getChainLinkPrice,
    setMockPrice,
    mockChainlinkPriceFeed,
    DAI_ADDR,
    WETH_ADDRESS,
    UNISWAP_WRAPPER,
    YEARN_REGISTRY_ADDRESS,
    ETH_ADDR,
    takeSnapshot,
    revertToSnapshot,
    setNewExchangeWrapper,
} = require('../../utils/utils');

const {
    createBundle,
    createStrategy,
    addBotCaller,
    setMCDPriceVerifier,
    subToStrategy,
} = require('../utils/utils-strategies');

const { getRatio, withMcdDebtHeadroom, formatMcdCompositeExchange } = require('../../utils/mcd');

const {
    createYearnRepayStrategy,
    createYearnRepayStrategyWithExchange,
} = require('../../../strategies-spec/mainnet');

const {
    callMcdRepayFromYearnStrategy,
    callMcdRepayFromYearnWithExchangeStrategy,
    callMcdCloseToCollStrategy,
    callMcdBoostCompositeStrategy,
    callMcdFLBoostCompositeStrategy,
    callMcdFLRepayCompositeStrategy,
    callMcdRepayCompositeStrategy,
    callMcdCloseToDaiStrategy,
} = require('../utils/strategy-calls');

const {
    subRepayFromSavingsStrategy,
    subMcdCloseToDaiStrategy,
    subMcdCloseToCollStrategy,
    subMcdTrailingCloseToCollStrategy,
    subMcdTrailingCloseToDaiStrategy,
} = require('../utils/strategy-subs');

const { openVault, yearnSupply } = require('../../utils/actions');

const { RATIO_STATE_OVER, RATIO_STATE_UNDER } = require('../utils/triggers');

const mcdCompositeStrategyTest = (boost, numTests) => {
    const actionName = boost ? 'McdBoostComposite' : 'McdRepayComposite';
    const { parseUnits, formatUnits } = hre.ethers.utils;
    const executeStrategy = boost
        ? [callMcdBoostCompositeStrategy, callMcdFLBoostCompositeStrategy]
        : [callMcdRepayCompositeStrategy, callMcdFLRepayCompositeStrategy];

    describe(`${actionName} strategies`, function () {
        this.timeout(320000);

        let suiteSnapshot;
        let snapshot;
        let proxy;
        let bot;
        let strategyExecutor;
        let composite;
        let flActionAddr;

        before(async () => {
            suiteSnapshot = await takeSnapshot();
            const [sender, botSigner] = await hre.ethers.getSigners();
            bot = botSigner;

            composite = await redeploy(actionName);
            strategyExecutor = await hre.ethers.getContractAt(
                'StrategyExecutor',
                await getAddrFromRegistry('StrategyExecutorID'),
            );
            flActionAddr = await getAddrFromRegistry('FLAction');
            await addBotCaller(bot.address);
            proxy = await getProxy(sender.address, hre.config.isWalletSafe);
        });

        after(async () => {
            if (suiteSnapshot) await revertToSnapshot(suiteSnapshot);
        });

        beforeEach(async () => {
            snapshot = await takeSnapshot();
        });

        afterEach(async () => {
            await revertToSnapshot(snapshot);
        });

        const collateralIlks = ilks.filter(({ asset }) => asset === 'ETH').slice(0, numTests);
        collateralIlks.forEach((ilk) => {
            executeStrategy.forEach((execute, strategyIndex) => {
                const flashLoan = strategyIndex === 1;
                it(`should ${boost ? 'boost' : 'repay'} ${ilk.ilkLabel} with ${flashLoan ? 'a' : 'no'} flash loan`, async () => {
                    const token = getAssetInfo('WETH');
                    const price = await composite.getPrice(ilk.ilkBytes);
                    const collateral = parseUnits('150000', 45).div(price);
                    const amount = parseUnits(boost ? '10000' : '1');
                    const vaultId = await withMcdDebtHeadroom(ilk.ilkBytes, () =>
                        openVault(proxy, ilk.ilkLabel, formatUnits(collateral), '50000'),
                    );
                    expect(vaultId).to.not.eq(-1);
                    const ratioBefore = await composite.getRatio(vaultId, 0);
                    const strategySub =
                        automationSdk.strategySubService.makerEncode.leverageManagement(
                            vaultId,
                            boost ? 280 : 320,
                            0,
                            boost ? RATIO_STATE_OVER : RATIO_STATE_UNDER,
                            boost,
                            DAI_ADDR,
                        );
                    const subId = await subToStrategy(proxy, strategySub);
                    const order = formatMcdCompositeExchange(token, amount, boost);
                    const run = () =>
                        execute(
                            bot,
                            strategyExecutor,
                            strategyIndex,
                            subId,
                            strategySub,
                            ilk.join,
                            order,
                            flActionAddr,
                        );

                    if (boost) await withMcdDebtHeadroom(ilk.ilkBytes, run);
                    else await run();

                    const ratioAfter = await composite.getRatio(vaultId, 0);
                    if (boost) expect(ratioAfter).to.lt(ratioBefore);
                    else expect(ratioAfter).to.gt(ratioBefore);
                });
            });
        });
    });
};

const mcdBoostStrategyTest = (numTests) => mcdCompositeStrategyTest(true, numTests);
const mcdRepayStrategyTest = (numTests) => mcdCompositeStrategyTest(false, numTests);

const mcdRepayFromYearnStrategyTest = async () => {
    describe('Mcd-Repay-Yearn-Strategy', function () {
        this.timeout(1200000);

        let senderAcc;
        let proxy;
        let botAcc;
        let strategyExecutor;
        let subId;
        let vaultId;
        let mcdView;
        let mcdRatioTriggerAddr;
        let yearnRegistry;
        let strategySub;

        before(async () => {
            senderAcc = (await hre.ethers.getSigners())[0];
            botAcc = (await hre.ethers.getSigners())[1];
            strategyExecutor = await redeployCore();

            mcdRatioTriggerAddr = getAddrFromRegistry('McdRatioTrigger');
            mcdView = await redeploy('McdView');
            await redeploy('DFSSell');

            await setNewExchangeWrapper(senderAcc, UNISWAP_WRAPPER);

            await addBotCaller(botAcc.address);

            await setMCDPriceVerifier(mcdRatioTriggerAddr);
            yearnRegistry = await hre.ethers.getContractAt(
                'IYearnRegistry',
                YEARN_REGISTRY_ADDRESS,
            );

            proxy = await getProxy(senderAcc.address, hre.config.isWalletSafe);
        });

        it('... should sub the user to a repay bundle ', async () => {
            const repayStrategyEncoded = createYearnRepayStrategy();
            const flRepayStrategyEncoded = createYearnRepayStrategyWithExchange();

            await openStrategyAndBundleStorage();

            const strategyId1 = await createStrategy(...repayStrategyEncoded, true);
            const strategyId2 = await createStrategy(...flRepayStrategyEncoded, true);

            const bundleId = await createBundle([strategyId1, strategyId2]);

            // create vault
            vaultId = await openVault(
                proxy,
                'ETH-A',
                fetchAmountinUSDPrice('WETH', '60000'),
                fetchAmountinUSDPrice('DAI', '30000'),
            );

            console.log('Vault id: ', vaultId);

            // Deposit money to yearn
            const daiAmount = hre.ethers.utils.parseUnits('100000', 18);

            await setBalance(DAI_ADDR, senderAcc.address, daiAmount);
            await approve(DAI_ADDR, proxy.address);

            await yearnSupply(DAI_ADDR, daiAmount, senderAcc.address, proxy.address, proxy);

            // Deposit some weth in yearn
            const wethAmount = hre.ethers.utils.parseUnits('10', 18);

            await depositToWeth(wethAmount);
            await approve(WETH_ADDRESS, proxy.address);

            await yearnSupply(WETH_ADDRESS, wethAmount, senderAcc.address, proxy.address, proxy);

            const ratioUnder = 300;
            const targetRatio = 320;

            ({ subId, strategySub } = await subRepayFromSavingsStrategy(
                proxy,
                bundleId,
                vaultId,
                ratioUnder,
                targetRatio,
            ));
        });

        it('... should trigger a maker repay strategy from yearn', async () => {
            const yToken = await yearnRegistry.latestVault(DAI_ADDR);

            console.log(yToken);
            const yTokenBalanceBefore = await balanceOf(yToken, senderAcc.address);
            console.log(yTokenBalanceBefore.toString());

            await approve(yToken, proxy.address);

            const ratioBefore = await getRatio(mcdView, vaultId);
            const repayAmount = hre.ethers.utils.parseUnits('5000', 18);

            await callMcdRepayFromYearnStrategy(
                botAcc,
                strategyExecutor,
                0,
                subId,
                strategySub,
                yToken,
                repayAmount,
            );

            const ratioAfter = await getRatio(mcdView, vaultId);

            console.log(
                `Ratio before ${ratioBefore.toString()} -> Ratio after: ${ratioAfter.toString()}`,
            );

            expect(ratioAfter).to.be.gt(ratioBefore);
        });

        it('... should trigger a maker repay strategy from yearn with exchange', async () => {
            const yToken = await yearnRegistry.latestVault(WETH_ADDRESS);
            const yTokenBalanceBefore = await balanceOf(yToken, senderAcc.address);
            console.log(yTokenBalanceBefore.toString());

            await approve(yToken, proxy.address);

            const ratioBefore = await getRatio(mcdView, vaultId);
            const repayAmount = hre.ethers.utils.parseUnits('1', 18);

            await callMcdRepayFromYearnWithExchangeStrategy(
                botAcc,
                strategyExecutor,
                1,
                subId,
                strategySub,
                yToken,
                repayAmount,
            );

            const ratioAfter = await getRatio(mcdView, vaultId);

            console.log(
                `Ratio before ${ratioBefore.toString()} -> Ratio after: ${ratioAfter.toString()}`,
            );

            expect(ratioAfter).to.be.gt(ratioBefore);
        });
    });
};

const mcdCloseToDaiStrategyTest = async () => {
    describe('Mcd-Close-to-dai Strategy', function () {
        this.timeout(120000);
        const ethJoin = ilks[0].join;
        let senderAcc;
        let proxy;
        let botAcc;
        let strategyExecutor;
        let vaultId;
        let flAddr;
        let subStorage;
        let subId;
        let strategySub;
        let flAmount;
        let mockedPriceFeed;

        before(async () => {
            senderAcc = (await hre.ethers.getSigners())[0];
            botAcc = (await hre.ethers.getSigners())[1];

            strategyExecutor = await redeployCore();

            mockedPriceFeed = mockChainlinkPriceFeed();

            await redeploy('SendToken');
            await redeploy('McdRatioTrigger');
            await redeploy('DFSSell');
            await redeploy('McdView');
            await redeploy('GasFeeTaker');
            await redeploy('McdRatioCheck');
            await redeploy('TrailingStopTrigger');
            await redeploy('SubProxy');

            const subStorageAddr = getAddrFromRegistry('SubStorage');
            subStorage = await hre.ethers.getContractAt('SubStorage', subStorageAddr);

            await setNewExchangeWrapper(senderAcc, UNISWAP_WRAPPER);

            await redeploy('McdSupply');
            await redeploy('McdWithdraw');
            await redeploy('McdGenerate');
            await redeploy('McdPayback');
            await redeploy('McdOpen');
            await redeploy('ChainLinkPriceTrigger');
            await addBotCaller(botAcc.address);
            flAddr = (await redeploy('FLAction')).address;
            proxy = await getProxy(senderAcc.address, hre.config.isWalletSafe);
        });

        it('... should make a new trailing stop that closes CDP to Dai', async () => {
            const vaultColl = fetchAmountinUSDPrice('WETH', '40000');
            const amountDai = fetchAmountinUSDPrice('DAI', '18000');
            vaultId = await openVault(proxy, 'ETH-A', vaultColl, amountDai);
            console.log(`VaultId: ${vaultId}`);
            console.log(`Vault collateral${vaultColl}`);
            console.log(`Vault debt${amountDai}`);
            flAmount = (parseFloat(amountDai) + 1).toString();
            flAmount = hre.ethers.utils.parseUnits(flAmount, 18);

            const percentage = 10;

            // mock chainlink price before sub
            const roundId = 1;
            const ethPrice = 1500;
            await setMockPrice(mockedPriceFeed, roundId, ETH_ADDR, ethPrice);

            ({ subId, strategySub } = await subMcdTrailingCloseToDaiStrategy(
                vaultId,
                proxy,
                WETH_ADDRESS,
                percentage,
                roundId,
            ));
            console.log(subId);
            console.log(await subStorage.getSub(subId));
        });

        // it('... should trigger a trailing mcd close strategy', async () => {
        //     const daiBalanceBefore = await balanceOf(DAI_ADDR, senderAcc.address);
        //     console.log(`Dai before closing : ${daiBalanceBefore.toString()}`);

        //     // mock chainlink price after sub
        //     let roundId = 2;
        //     let ethPrice = 1900;
        //     await setMockPrice(mockedPriceFeed, roundId, ETH_ADDR, ethPrice);

        //     await timeTravel(60 * 60 * 1);
        //     roundId = 3;
        //     ethPrice = 1700;
        //     await setMockPrice(mockedPriceFeed, roundId, ETH_ADDR, ethPrice);

        //     await callMcdCloseToDaiStrategy(
        //         proxy,
        //         botAcc,
        //         strategyExecutor,
        //         subId,
        //         strategySub,
        //         flAmount,
        //         ethJoin,
        //         flAddr,
        //         true,
        //         roundId - 1,
        //     );

        //     const daiBalanceAfter = await balanceOf(DAI_ADDR, senderAcc.address);
        //     console.log(`Dai after closing : ${daiBalanceAfter.toString()}`);
        //     expect(daiBalanceAfter).to.be.gt(daiBalanceBefore);
        // });

        it('... should make a new strategy that closes CDP when price hits a point, transfers ETH to DAI, repays debt, transfers all remaining DAI to user', async () => {
            const vaultColl = fetchAmountinUSDPrice('WETH', '40000');
            const amountDai = fetchAmountinUSDPrice('DAI', '18000');
            vaultId = await openVault(proxy, 'ETH-A', vaultColl, amountDai);
            console.log(`VaultId: ${vaultId}`);
            console.log(`Vault collateral${vaultColl}`);
            console.log(`Vault debt${amountDai}`);
            flAmount = (parseFloat(amountDai) + 1).toString();
            flAmount = hre.ethers.utils.parseUnits(flAmount, 18);

            const currPrice = await getChainLinkPrice(ETH_ADDR);

            const targetPrice = currPrice - 100; // Target is smaller so we can execute it
            ({ subId, strategySub } = await subMcdCloseToDaiStrategy(
                vaultId,
                proxy,
                targetPrice,
                WETH_ADDRESS,
                RATIO_STATE_OVER,
            ));
            console.log(subId);
            console.log(await subStorage.getSub(subId));
        });

        it('... should trigger a mcd close strategy', async () => {
            const daiBalanceBefore = await balanceOf(DAI_ADDR, senderAcc.address);
            console.log(`Dai before closing : ${daiBalanceBefore.toString()}`);
            await callMcdCloseToDaiStrategy(
                proxy,
                botAcc,
                strategyExecutor,
                subId,
                strategySub,
                flAmount,
                ethJoin,
                flAddr,
            );
            const daiBalanceAfter = await balanceOf(DAI_ADDR, senderAcc.address);
            console.log(`Dai after closing : ${daiBalanceAfter.toString()}`);
            expect(daiBalanceAfter).to.be.gt(daiBalanceBefore);
        });
        it('... should fail to trigger the same strategy again as its one time', async () => {
            try {
                await callMcdCloseToDaiStrategy(
                    proxy,
                    botAcc,
                    strategyExecutor,
                    subId,
                    strategySub,
                    flAmount,
                    ethJoin,
                    flAddr,
                );
            } catch (err) {
                expect(err.toString()).to.have.string('SubNotEnabled');
            }
        });
    });
};

const mcdCloseToCollStrategyTest = async () => {
    describe('Mcd-Close Strategy to collateral', function () {
        this.timeout(320000);
        const ethJoin = ilks[0].join;
        let senderAcc;
        let proxy;
        let botAcc;
        let strategyExecutor;
        let vaultId;
        let flAddr;
        let subStorage;
        let subId;
        let strategySub;
        let flAmount;
        let mockedPriceFeed;

        const daiDebt = '18000';
        const ethCollInDollars = '40000';

        before(async () => {
            senderAcc = (await hre.ethers.getSigners())[0];
            botAcc = (await hre.ethers.getSigners())[1];

            strategyExecutor = await redeployCore();

            mockedPriceFeed = mockChainlinkPriceFeed();

            await redeploy('SendToken');
            await redeploy('SendTokenAndUnwrap');
            await redeploy('DFSSell');
            await redeploy('McdView');
            await redeploy('GasFeeTaker');

            const subStorageAddr = getAddrFromRegistry('SubStorage');
            subStorage = await hre.ethers.getContractAt('SubStorage', subStorageAddr);

            await redeploy('McdSupply');
            await redeploy('McdWithdraw');
            await redeploy('McdGenerate');
            await redeploy('McdPayback');
            await redeploy('McdOpen');
            await redeploy('ChainLinkPriceTrigger');
            await redeploy('TrailingStopTrigger');

            await addBotCaller(botAcc.address);
            flAddr = (await redeploy('FLAction')).address;
            proxy = await getProxy(senderAcc.address, hre.config.isWalletSafe);
        });

        it('... should make a new strategy for trailing cdp close to coll', async () => {
            const vaultColl = fetchAmountinUSDPrice('WETH', ethCollInDollars);
            const amountDai = fetchAmountinUSDPrice('DAI', daiDebt);
            vaultId = await openVault(proxy, 'ETH-A', vaultColl, amountDai);
            console.log(`VaultId: ${vaultId}`);
            console.log(`Vault collateral${vaultColl}`);
            console.log(`Vault debt${amountDai}`);
            flAmount = (parseFloat(amountDai) + 1).toString();
            flAmount = hre.ethers.utils.parseUnits(flAmount, 18);

            const percentage = 10;

            // mock chainlink price before sub
            const roundId = 1;
            const ethPrice = 1500;
            await setMockPrice(mockedPriceFeed, roundId, ETH_ADDR, ethPrice);

            ({ subId, strategySub } = await subMcdTrailingCloseToCollStrategy(
                vaultId,
                proxy,
                WETH_ADDRESS,
                percentage,
                roundId,
            ));
            console.log(subId);
            console.log(await subStorage.getSub(subId));
        });

        // it('... should trigger a trialing mcd close strategy', async () => {
        //     const ethBalanceBefore = await balanceOf(ETH_ADDR, senderAcc.address);
        //     console.log(`Eth before closing : ${ethBalanceBefore.toString() / 1e18}`);

        //     const daiBalanceBefore = await balanceOf(DAI_ADDR, senderAcc.address);
        //     console.log(`Dai before closing : ${daiBalanceBefore.toString() / 1e18}`);

        //     // enough eth to payback whole dai debt + 5% because of slippage
        //     const debtEstimate = (parseInt(daiDebt, 10) * 1.05).toString();
        //     const sellAmount = hre.ethers.utils.parseUnits(fetchAmountinUSDPrice('WETH', debtEstimate), '18');

        //     // mock chainlink price after sub
        //     let roundId = 2;
        //     let ethPrice = 1900;
        //     await setMockPrice(mockedPriceFeed, roundId, ETH_ADDR, ethPrice);

        //     await timeTravel(60 * 60 * 1);
        //     roundId = 3;
        //     ethPrice = 1700;
        //     await setMockPrice(mockedPriceFeed, roundId, ETH_ADDR, ethPrice);

        //     await callMcdCloseToCollStrategy(
        //         proxy,
        //         botAcc,
        //         strategyExecutor,
        //         subId,
        //         strategySub,
        //         flAmount,
        //         sellAmount,
        //         ethJoin,
        //         flAddr,
        //         true,
        //         roundId - 1,
        //     );

        //     const ethBalanceAfter = await balanceOf(ETH_ADDR, senderAcc.address);
        //     console.log(`Eth after closing : ${ethBalanceAfter.toString() / 1e18}`);

        //     const daiBalanceAfter = await balanceOf(DAI_ADDR, senderAcc.address);
        //     console.log(`Dai after closing : ${daiBalanceAfter.toString() / 1e18}`);

        //     expect(ethBalanceAfter).to.be.gt(ethBalanceBefore);
        //     expect(daiBalanceAfter).to.be.gt(daiBalanceBefore);
        // });

        it('... should make a new strategy for cdp close to coll', async () => {
            const vaultColl = fetchAmountinUSDPrice('WETH', ethCollInDollars);
            const amountDai = fetchAmountinUSDPrice('DAI', daiDebt);
            vaultId = await openVault(proxy, 'ETH-A', vaultColl, amountDai);
            console.log(`VaultId: ${vaultId}`);
            console.log(`Vault collateral${vaultColl}`);
            console.log(`Vault debt${amountDai}`);
            flAmount = (parseFloat(amountDai) + 1).toString();
            flAmount = hre.ethers.utils.parseUnits(flAmount, 18);

            const currPrice = await getChainLinkPrice(ETH_ADDR);

            const targetPrice = currPrice - 100; // Target is smaller so we can execute it
            ({ subId, strategySub } = await subMcdCloseToCollStrategy(
                vaultId,
                proxy,
                targetPrice,
                WETH_ADDRESS,
                RATIO_STATE_OVER,
            ));

            console.log(subId);
            console.log(await subStorage.getSub(subId));
        });

        it('... should trigger a mcd close strategy', async () => {
            const ethBalanceBefore = await balanceOf(ETH_ADDR, senderAcc.address);
            console.log(`Eth before closing : ${ethBalanceBefore.toString() / 1e18}`);

            const daiBalanceBefore = await balanceOf(DAI_ADDR, senderAcc.address);
            console.log(`Dai before closing : ${daiBalanceBefore.toString() / 1e18}`);

            // enough eth to payback whole dai debt + 5% because of slippage
            const debtEstimate = (parseInt(daiDebt, 10) * 1.05).toString();
            const sellAmount = hre.ethers.utils.parseUnits(
                fetchAmountinUSDPrice('WETH', debtEstimate),
                '18',
            );

            console.log(sellAmount);

            await callMcdCloseToCollStrategy(
                proxy,
                botAcc,
                strategyExecutor,
                subId,
                strategySub,
                flAmount,
                sellAmount,
                ethJoin,
                flAddr,
            );

            const ethBalanceAfter = await balanceOf(ETH_ADDR, senderAcc.address);
            console.log(`Eth after closing : ${ethBalanceAfter.toString() / 1e18}`);

            const daiBalanceAfter = await balanceOf(DAI_ADDR, senderAcc.address);
            console.log(`Dai after closing : ${daiBalanceAfter.toString() / 1e18}`);

            expect(ethBalanceAfter).to.be.gt(ethBalanceBefore);
            expect(daiBalanceAfter).to.be.gt(daiBalanceBefore);
        });

        it('... should fail to trigger the same strategy again as its one time', async () => {
            try {
                // enough eth to payback whole dai debt + 5% because of slippage
                const debtEstimate = (parseInt(daiDebt, 10) * 1.05).toString();
                const sellAmount = hre.ethers.utils.parseUnits(
                    fetchAmountinUSDPrice('WETH', debtEstimate),
                    '18',
                );

                await callMcdCloseToCollStrategy(
                    proxy,
                    botAcc,
                    strategyExecutor,
                    subId,
                    strategySub,
                    flAmount,
                    sellAmount,
                    ethJoin,
                    flAddr,
                );
            } catch (err) {
                expect(err.toString()).to.have.string('SubNotEnabled');
            }
        });
    });
};

const mcdStrategiesTest = async () => {
    await mcdBoostStrategyTest();
    await mcdRepayStrategyTest();
    await mcdRepayFromYearnStrategyTest();
    await mcdCloseToDaiStrategyTest();
    await mcdCloseToCollStrategyTest();
};
module.exports = {
    mcdStrategiesTest,
    mcdBoostStrategyTest,
    mcdRepayStrategyTest,
    mcdRepayFromYearnStrategyTest,
    mcdCloseToDaiStrategyTest,
    mcdCloseToCollStrategyTest,
};
