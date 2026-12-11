const hre = require('hardhat');
const { expect } = require('chai');
const dfs = require('@defisaver/sdk');
const automationSdk = require('@defisaver/automation-sdk');
const mainnetDeployments = require('../../../addresses/mainnet.json');
const { ilks } = require('@defisaver/tokens');
const {
    addrs,
    getProxy,
    getAddrFromRegistry,
    getNameId,
    redeploy,
    resetForkToBlock,
    setNetwork,
    takeSnapshot,
    revertToSnapshot,
    setBalance,
    setNativeBalance,
    impersonateAccount,
    stopImpersonatingAccount,
    formatExchangeObj,
    WETH_ADDRESS,
    DAI_ADDR,
    ETH_ADDR,
    LUSD_ADDR,
    BALANCER_VAULT_ADDR,
} = require('../../utils/utils');
const { executeSafeTx } = require('../../utils/safe');
const { MCD_MANAGER_ADDR } = require('../../utils/mcd');
const { addBotCaller, getLatestSubId } = require('../utils/utils-strategies');

const { ethers } = hre;
const { parseUnits, defaultAbiCoder: abi, hexZeroPad } = ethers.utils;
const { AddressZero, MaxUint256 } = ethers.constants;
const MAKER_STRATEGY_ID = 7;
const LIQUITY_STRATEGY_ID = 14;
const MAKER_PAUSE_PROXY = '0xBE8E3e3618f7474F8cB1d074A26afFef007E98FB';
const MAKER_LENDER = '0x60744434d6339a6B27d73d9Eda62b6F66a0a04FA';
const tokenAt = (address) =>
    ethers.getContractAt('contracts/interfaces/token/IERC20.sol:IERC20', address);
const balanceOf = async (token, account) => (await tokenAt(token)).balanceOf(account);
const mainnetContract = (name) =>
    ethers.getContractAt(name, mainnetDeployments.find((entry) => entry.name === name).address);
const word = (value) => hexZeroPad(ethers.BigNumber.from(value).toHexString(), 32);

describe('Legacy mainnet flash loan strategies', function () {
    this.timeout(1_000_000);

    let sender;
    let executor;
    let storage;
    let bundles;
    let maker;
    let balancer;
    let wrapper;
    let strategyCount;
    let bundleCount;
    let registryBefore;
    let suiteSnapshot;
    let snapshot;

    before(async () => {
        expect(hre.network.name).to.equal('hardhat');
        setNetwork('mainnet');
        await resetForkToBlock();
        suiteSnapshot = await takeSnapshot();
        const signers = await ethers.getSigners();
        [sender] = signers;
        const bot = signers[1];
        storage = await ethers.getContractAt(
            'StrategyStorage',
            addrs.mainnet.STRATEGY_STORAGE_ADDR,
        );
        bundles = await ethers.getContractAt('BundleStorage', addrs.mainnet.BUNDLE_STORAGE_ADDR);
        strategyCount = await storage.getStrategyCount();
        bundleCount = await bundles.getBundleCount();

        const dependencies = new Set([
            'RecipeExecutor',
            'StrategyExecutorID',
            'SubStorage',
            'WrapperExchangeRegistry',
        ]);
        const registry = await ethers.getContractAt('DFSRegistry', addrs.mainnet.REGISTRY_ADDR);
        for (const [id, name, actionName] of [
            [MAKER_STRATEGY_ID, 'McdCloseToDaiStrategy2', 'FLMaker'],
            [LIQUITY_STRATEGY_ID, 'LiquityCloseToCollStrategy2', 'FLBalancer'],
        ]) {
            const strategy = await storage.getStrategy(id);
            expect(strategy.name).to.equal(name);
            expect(strategy.actionIds[0]).to.equal(getNameId(actionName));
            for (const dependency of [...strategy.actionIds.slice(1), ...strategy.triggerIds]) {
                dependencies.add(dependency);
            }
        }
        registryBefore = await Promise.all(
            [...dependencies].map(async (name) => {
                const id = name.startsWith('0x') ? name : getNameId(name);
                return [id, await registry.getAddr(id)];
            }),
        );
        executor = await ethers.getContractAt(
            'StrategyExecutor',
            await getAddrFromRegistry('StrategyExecutorID'),
            bot,
        );
        maker = await redeploy('FLMaker');
        balancer = await redeploy('FLBalancer');
        expect(await getAddrFromRegistry('FLMaker')).to.equal(maker.address);
        expect(await getAddrFromRegistry('FLBalancer')).to.equal(balancer.address);
        await addBotCaller(bot.address);
        wrapper = addrs.mainnet.UNISWAP_V3_WRAPPER;
        const wrapperRegistry = await ethers.getContractAt(
            'contracts/interfaces/exchange/IWrapperExchangeRegistry.sol:IWrapperExchangeRegistry',
            await getAddrFromRegistry('WrapperExchangeRegistry'),
        );
        expect(await wrapperRegistry.isWrapper(wrapper)).to.equal(true);
    });

    beforeEach(async () => {
        snapshot = await takeSnapshot();
    });
    afterEach(async () => {
        await revertToSnapshot(snapshot);
    });
    after(async () => {
        if (suiteSnapshot) await revertToSnapshot(suiteSnapshot);
    });

    const assertDeploymentUnchanged = async () => {
        expect(await storage.getStrategyCount()).to.equal(strategyCount);
        expect(await bundles.getBundleCount()).to.equal(bundleCount);
        const registry = await ethers.getContractAt('DFSRegistry', addrs.mainnet.REGISTRY_ADDR);
        for (const [id, address] of registryBefore) {
            expect(await registry.getAddr(id)).to.equal(address);
        }
    };

    const walletCall = async (proxy, target, data) => {
        const tx = proxy.functions.nonce
            ? await executeSafeTx(sender.address, proxy, target, data)
            : await proxy['execute(address,bytes)'](target, data, { gasLimit: 8_000_000 });
        await tx.wait();
    };

    const openPosition = async (proxy, ilk, vat) => {
        const collateral = parseUnits('30');
        await setBalance(WETH_ADDRESS, sender.address, collateral);
        await (await tokenAt(WETH_ADDRESS)).approve(proxy.address, collateral);
        const recipe = new dfs.Recipe('OpenLegacyFlashloanTestPosition', [
            new dfs.actions.maker.MakerOpenVaultAction(ilk.join, MCD_MANAGER_ADDR),
            new dfs.actions.maker.MakerSupplyAction(
                '$1',
                collateral.toString(),
                ilk.join,
                sender.address,
                MCD_MANAGER_ADDR,
            ),
            new dfs.actions.maker.MakerGenerateAction(
                '$1',
                parseUnits('12000').toString(),
                sender.address,
                MCD_MANAGER_ADDR,
            ),
        ]);

        // ETH-A is closed to new debt. Restore its live ceiling before exercising the close.
        const { line } = await vat.ilks(ilk.ilkBytes);
        const lineKey = ethers.utils.formatBytes32String('line');
        await setNativeBalance(MAKER_PAUSE_PROXY, parseUnits('1'));
        await impersonateAccount(MAKER_PAUSE_PROXY);
        try {
            const vatAdmin = await ethers.getContractAt(
                ['function file(bytes32,bytes32,uint256)'],
                vat.address,
                await ethers.getSigner(MAKER_PAUSE_PROXY),
            );
            await (await vatAdmin.file(ilk.ilkBytes, lineKey, MaxUint256)).wait();
            await walletCall(
                proxy,
                await getAddrFromRegistry('RecipeExecutor'),
                recipe.encodeForDsProxyCall()[1],
            );
            await (await vatAdmin.file(ilk.ilkBytes, lineKey, line)).wait();
        } finally {
            await stopImpersonatingAccount(MAKER_PAUSE_PROXY);
        }
    };

    const execute = async (proxy, sub, fl, tokens, amount, remainingActions) => {
        // StrategyStorage supplies the standalone action ID. Encode only its FlashLoanParams.
        const loanData = fl.interface.encodeFunctionResult('parseInputs', [
            {
                tokens,
                amounts: [amount],
                modes: [],
                onBehalfOf: AddressZero,
                flParamGetterAddr: AddressZero,
                flParamGetterData: '0x',
                recipeData: '0x',
            },
        ]);
        const subProxy = await ethers.getContractAt('SubProxy', addrs.mainnet.SubProxy);
        await walletCall(
            proxy,
            subProxy.address,
            subProxy.interface.encodeFunctionData('subscribeToStrategy', [sub]),
        );
        const subId = await getLatestSubId();
        const tx = await executor.executeStrategy(
            subId,
            0,
            ['0x'],
            [loanData, ...remainingActions.map((action) => action.encodeForRecipe()[0])],
            sub,
            { gasLimit: 8_000_000 },
        );
        const receipt = await tx.wait();
        const event = receipt.logs
            .filter((log) => log.address.toLowerCase() === fl.address.toLowerCase())
            .map((log) => fl.interface.parseLog(log))
            .find((log) => log.name === 'ActionEvent');
        expect(event, 'standalone flash loan ActionEvent').not.to.equal(undefined);
        expect(event.args[0].hash.slice(0, 10)).to.equal(
            (await storage.getStrategy(sub[0])).actionIds[0],
        );
        await assertDeploymentUnchanged();
    };

    for (const isSafe of [false, true]) {
        const walletName = isSafe ? 'Safe' : 'DSProxy';
        it(`${walletName}: FLMaker executes deployed Maker close-to-DAI`, async () => {
            const proxy = await getProxy(sender.address, isSafe);
            const ilk = ilks.find((entry) => entry.ilkLabel === 'ETH-A');
            const manager = await ethers.getContractAt('IManager', MCD_MANAGER_ADDR);
            const vat = await ethers.getContractAt(
                'contracts/interfaces/protocols/mcd/IVat.sol:IVat',
                await manager.vat(),
            );
            await openPosition(proxy, ilk, vat);
            const vaultId = await manager.callStatic.last(proxy.address);
            const urn = await manager.urns(vaultId);
            const before = await vat.urns(ilk.ilkBytes, urn);
            expect(before.art).to.be.gt(0);
            const sub = [
                MAKER_STRATEGY_ID,
                false,
                [abi.encode(['address', 'uint256', 'uint8'], [ETH_ADDR, parseUnits('1', 8), 0])],
                [word(vaultId), word(DAI_ADDR), word(MCD_MANAGER_ADDR)],
            ];
            const amount = parseUnits('12001');
            const dust = parseUnits('1');
            await setBalance(DAI_ADDR, maker.address, dust);
            const daiBefore = await balanceOf(DAI_ADDR, sender.address);
            const remainingActions = [
                new dfs.actions.maker.MakerPaybackAction(
                    '0',
                    MaxUint256,
                    proxy.address,
                    MCD_MANAGER_ADDR,
                ),
                new dfs.actions.maker.MakerWithdrawAction(
                    '0',
                    MaxUint256,
                    ilk.join,
                    proxy.address,
                    MCD_MANAGER_ADDR,
                ),
                new dfs.actions.basic.SellAction(
                    formatExchangeObj(WETH_ADDRESS, DAI_ADDR, MaxUint256, wrapper, 0, 3000),
                    proxy.address,
                    proxy.address,
                ),
                new dfs.actions.basic.GasFeeAction('1200000', DAI_ADDR, '0'),
                new dfs.actions.basic.SendTokenAction(DAI_ADDR, maker.address, '0'),
                new dfs.actions.basic.SendTokenAction(DAI_ADDR, sender.address, MaxUint256),
            ];
            await execute(proxy, sub, maker, [], amount, remainingActions);
            const after = await vat.urns(ilk.ilkBytes, urn);
            expect(after.ink).to.equal(0);
            expect(after.art).to.equal(0);
            expect(await balanceOf(DAI_ADDR, sender.address)).to.be.gt(daiBefore);
            expect(await balanceOf(DAI_ADDR, maker.address)).to.equal(dust);
            const dai = await tokenAt(DAI_ADDR);
            expect(await dai.allowance(maker.address, MAKER_LENDER)).to.equal(0);
        });
    }
    it('FLBalancer executes a new Liquity close-to-collateral subscription for strategy 14', async () => {
        const proxy = await getProxy(sender.address);
        const collateral = parseUnits('15');
        await setBalance(WETH_ADDRESS, proxy.address, collateral);
        const view = await mainnetContract('LiquityView');
        const borrow = parseUnits('2000');
        const { upperHint, lowerHint } = await view.getInsertPosition(collateral, borrow, 20, 42);
        const open = new dfs.actions.liquity.LiquityOpenAction(
            parseUnits('1'),
            collateral,
            borrow,
            proxy.address,
            sender.address,
            upperHint,
            lowerHint,
        );
        await walletCall(
            proxy,
            await getAddrFromRegistry('LiquityOpen'),
            open.encodeForDsProxyCall()[1],
        );
        const { troveStatus, debtAmount } = await view.getTroveInfo(proxy.address);
        expect(troveStatus).to.equal(1);

        const sub = automationSdk.strategySubService.liquityEncode.closeOnPrice(
            automationSdk.enums.RatioState.OVER,
            1,
            WETH_ADDRESS,
            WETH_ADDRESS,
            1,
        );
        expect(sub[0]).to.equal(LIQUITY_STRATEGY_ID);
        expect(sub[1]).to.equal(false);

        const uni = await mainnetContract('UniswapWrapperV3');
        const router = await ethers.getContractAt('IUniswapRouter', await uni.router());
        // Closing burns the 200 LUSD gas reserve. Quote the rest with room for the sell fee.
        const netDebt = debtAmount.sub(parseUnits('200'));
        const [amount] = await router.getAmountsIn(netDebt.mul(101).div(100), [
            WETH_ADDRESS,
            LUSD_ADDR,
        ]);
        const dust = parseUnits('0.01');
        await setBalance(WETH_ADDRESS, balancer.address, dust);
        const vaultBalance = await balanceOf(WETH_ADDRESS, BALANCER_VAULT_ADDR);
        const ethBefore = await ethers.provider.getBalance(sender.address);
        await execute(proxy, sub, balancer, [WETH_ADDRESS], amount, [
            new dfs.actions.basic.SellAction(
                formatExchangeObj(WETH_ADDRESS, LUSD_ADDR, amount, uni.address),
                proxy.address,
                proxy.address,
            ),
            new dfs.actions.liquity.LiquityCloseAction(proxy.address, proxy.address),
            new dfs.actions.basic.GasFeeAction('1500000', WETH_ADDRESS, '0'),
            new dfs.actions.basic.SendTokenAction(WETH_ADDRESS, balancer.address, '0'),
            new dfs.actions.basic.SendTokenAndUnwrapAction(
                WETH_ADDRESS,
                sender.address,
                MaxUint256,
            ),
            new dfs.actions.basic.SendTokenAction(LUSD_ADDR, sender.address, MaxUint256),
        ]);
        expect((await view.getTroveInfo(proxy.address)).troveStatus).to.equal(2);
        expect(await ethers.provider.getBalance(sender.address)).to.be.gt(ethBefore);
        expect(await balanceOf(WETH_ADDRESS, balancer.address)).to.equal(dust);
        expect(await balanceOf(WETH_ADDRESS, BALANCER_VAULT_ADDR)).to.be.gte(vaultBalance);
    });
});
