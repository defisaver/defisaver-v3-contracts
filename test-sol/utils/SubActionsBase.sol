// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { CreateSub } from "../../contracts/actions/utils/CreateSub.sol";
import { SubStorage } from "../../contracts/core/strategy/SubStorage.sol";
import {
    StrategyExecutionAmountStorage
} from "../../contracts/core/strategy/StrategyExecutionAmountStorage.sol";
import {
    StrategyPartialExecutionStorage
} from "../../contracts/core/strategy/StrategyPartialExecutionStorage.sol";
import { StrategyModel } from "../../contracts/core/strategy/StrategyModel.sol";
import { IDFSRegistry } from "../../contracts/interfaces/core/IDFSRegistry.sol";
import { DFSIds } from "../../contracts/utils/DFSIds.sol";

import { ActionsUtils } from "./ActionsUtils.sol";
import { RegistryUtils } from "./RegistryUtils.sol";
import { BaseTest } from "./BaseTest.sol";
import { SmartWallet } from "./SmartWallet.sol";

/// @notice Base for the subscription action suites (ToggleSub, UpdateSub).
contract SubActionsBase is ActionsUtils, RegistryUtils, BaseTest {
    /// @dev Existing mainnet bundle every sub in these suites points at.
    uint64 internal constant BUNDLE_ID = 10;

    /// @dev Seed of the sub created by _subscribe.
    uint256 internal constant INITIAL_SEED = 1;

    /// @dev Strategy ID recorded by _startExecution, the suites never read it back.
    uint256 internal constant STRATEGY_ID = 1;

    /// @dev Amount state recorded by _startExecutionWithAmount. The chunk is below the target, so the state is kept.
    address internal constant AMOUNT_TOKEN = address(0x1001);
    uint256 internal constant AMOUNT_CHUNK = 30e18;
    uint256 internal constant AMOUNT_TARGET = 100e18;

    SubStorage internal subStorage;
    CreateSub internal createSub;
    StrategyPartialExecutionStorage internal partialExecutionStorage;
    StrategyExecutionAmountStorage internal amountStorage;
    address internal strategyExecutor;

    /// @dev Deploys the sub plumbing and registers the partial execution and amount storages, which both actions
    ///      read from the registry. Call from the suite's setUp after forking.
    function _setUpSubActions() internal {
        subStorage = SubStorage(SUB_STORAGE_ADDR);
        createSub = new CreateSub();

        partialExecutionStorage = new StrategyPartialExecutionStorage();
        redeploy("StrategyPartialExecutionStorage", address(partialExecutionStorage));
        amountStorage = new StrategyExecutionAmountStorage();
        redeploy("StrategyExecutionAmountStorage", address(amountStorage));

        strategyExecutor = IDFSRegistry(REGISTRY_ADDR).getAddr(DFSIds.STRATEGY_EXECUTOR);
        assertTrue(strategyExecutor != address(0));
    }

    /// @dev Subscribes the wallet to an existing mainnet bundle through the CreateSub action.
    function _subscribe(SmartWallet _wallet) internal returns (uint256 newSubId) {
        newSubId = subStorage.getSubsCount();

        _wallet.execute(
            address(createSub),
            executeActionCalldata(createSubEncode(_bundleSub(INITIAL_SEED)), false),
            0
        );
    }

    /// @dev Sub struct pointing at BUNDLE_ID. The trigger/sub payloads are never evaluated here,
    ///      the seed only makes distinct subs distinguishable by their stored hash.
    function _bundleSub(uint256 _seed)
        internal
        pure
        returns (StrategyModel.StrategySub memory newSub)
    {
        bytes[] memory triggerData = new bytes[](1);
        triggerData[0] = abi.encode(_seed);

        bytes32[] memory subDataEncoded = new bytes32[](1);
        subDataEncoded[0] = bytes32(_seed);

        newSub = StrategyModel.StrategySub({
            strategyOrBundleId: BUNDLE_ID,
            isBundle: true,
            triggerData: triggerData,
            subData: subDataEncoded
        });
    }

    /// @dev Puts a sub into partial execution the way production does: the registered
    ///      StrategyExecutor approves the start, then the owner wallet starts it.
    function _startExecution(uint256 _subId) internal {
        prank(strategyExecutor);
        partialExecutionStorage.approveStartOfExecution(_subId);

        prank(address(subStorage.getSub(_subId).walletAddr));
        partialExecutionStorage.startExecution(_subId, STRATEGY_ID);
    }

    /// @dev Same as _startExecution, for flows which also track the executed amount.
    function _startExecutionWithAmount(uint256 _subId) internal {
        _startExecution(_subId);

        prank(address(subStorage.getSub(_subId).walletAddr));
        amountStorage.setAmountState(_subId, AMOUNT_TOKEN, AMOUNT_CHUNK, AMOUNT_TARGET);

        _assertAmountStored(_subId);
    }

    function _assertAmountStored(uint256 _subId) internal view {
        assertEq(
            amountStorage.getAmountState(_subId).executedAmount,
            AMOUNT_CHUNK,
            "amount state must be kept"
        );
    }

    function _assertAmountCleared(uint256 _subId) internal view {
        assertEq(
            amountStorage.getAmountState(_subId).targetAmount, 0, "target amount must be cleared"
        );
        assertEq(
            amountStorage.getAmountState(_subId).executedAmount,
            0,
            "executed amount must be cleared"
        );
        assertEq(amountStorage.getAmountState(_subId).token, address(0), "token must be cleared");
    }
}
