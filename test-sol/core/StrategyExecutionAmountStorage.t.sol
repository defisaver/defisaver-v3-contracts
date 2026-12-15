// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    StrategyExecutionAmountStorage
} from "../../contracts/core/strategy/StrategyExecutionAmountStorage.sol";
import {
    StrategyPartialExecutionStorage
} from "../../contracts/core/strategy/StrategyPartialExecutionStorage.sol";
import {
    IStrategyExecutionAmountStorage
} from "../../contracts/interfaces/core/IStrategyExecutionAmountStorage.sol";
import { ISubStorage } from "../../contracts/interfaces/core/ISubStorage.sol";
import { StrategyModel } from "../../contracts/core/strategy/StrategyModel.sol";

import { BaseTest } from "../utils/BaseTest.sol";
import { RegistryUtils } from "../utils/RegistryUtils.sol";

contract TestCore_StrategyExecutionAmountStorage is BaseTest, RegistryUtils {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    StrategyExecutionAmountStorage cut;

    /*//////////////////////////////////////////////////////////////////////////
                                    VARIABLES
    //////////////////////////////////////////////////////////////////////////*/
    uint256 internal constant SUB_ID = 3113;
    uint256 internal constant OTHER_SUB_ID = 3114;

    address internal constant TOKEN = address(0x1001);
    address internal constant OTHER_TOKEN = address(0x1002);

    uint256 internal constant TARGET = 100e18;
    uint256 internal constant CHUNK = 30e18;

    StrategyPartialExecutionStorage partialExecutionStorage;
    address subOwnerWallet;
    address strategyExecutor;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");

        cut = new StrategyExecutionAmountStorage();

        /// @dev The contract under test reads the last execution flag from the registered storage.
        partialExecutionStorage = new StrategyPartialExecutionStorage();
        redeploy("StrategyPartialExecutionStorage", address(partialExecutionStorage));

        subOwnerWallet = _getSubOwner(SUB_ID);
        strategyExecutor = getAddr("StrategyExecutorID");
        assertTrue(strategyExecutor != address(0));

        vm.label(subOwnerWallet, "SubOwnerWallet");
        vm.label(strategyExecutor, "StrategyExecutor");
    }

    /*//////////////////////////////////////////////////////////////////////////
                              TESTS - access control
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_revert_when_setting_amount_state_as_non_owner() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.NotSubOwner.selector, SUB_ID, bob
            )
        );
        prank(bob);
        cut.setAmountState(SUB_ID, TOKEN, CHUNK, TARGET);

        _assertStateEmpty(SUB_ID);
    }

    /// @dev Only the admin vault owner is privileged, the vault admin is not.
    function test_should_revert_when_clearing_amount_state_as_unauthorized_caller() public {
        address vaultAdmin = cut.adminVault().admin();

        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.NotAuthorized.selector, SUB_ID, bob
            )
        );
        prank(bob);
        cut.clearAmountState(SUB_ID);

        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.NotAuthorized.selector, SUB_ID, vaultAdmin
            )
        );
        prank(vaultAdmin);
        cut.clearAmountState(SUB_ID);

        _assertState(SUB_ID, CHUNK);
    }

    /*//////////////////////////////////////////////////////////////////////////
                              TESTS - zero values
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_revert_on_zero_values() public {
        _expectNonZeroValueRequired(SUB_ID, address(0), CHUNK, TARGET);
        prank(subOwnerWallet);
        cut.setAmountState(SUB_ID, address(0), CHUNK, TARGET);

        _expectNonZeroValueRequired(SUB_ID, TOKEN, 0, TARGET);
        prank(subOwnerWallet);
        cut.setAmountState(SUB_ID, TOKEN, 0, TARGET);

        _expectNonZeroValueRequired(SUB_ID, TOKEN, CHUNK, 0);
        prank(subOwnerWallet);
        cut.setAmountState(SUB_ID, TOKEN, CHUNK, 0);

        /// @dev Ownership is checked before the values, so sub 0 has to be called by its own owner.
        address subZeroOwner = _getSubOwner(0);

        _expectNonZeroValueRequired(0, TOKEN, CHUNK, TARGET);
        prank(subZeroOwner);
        cut.setAmountState(0, TOKEN, CHUNK, TARGET);
    }

    /*//////////////////////////////////////////////////////////////////////////
                                TESTS - one execution
    //////////////////////////////////////////////////////////////////////////*/
    /// @dev A sub that never entered partial execution is executed in one go, nothing is stored.
    function test_should_not_store_state_when_executed_in_one_go() public {
        vm.recordLogs();

        assertEq(_setAmountState(CHUNK), CHUNK);
        _assertStateEmpty(SUB_ID);

        assertEq(_setAmountState(TARGET), TARGET);
        _assertStateEmpty(SUB_ID);

        // Nothing is stored, so there is nothing to report.
        assertEq(vm.getRecordedLogs().length, 0);
    }

    function test_should_revert_when_one_go_amount_is_above_target() public {
        _expectAmountTooBig(0, TARGET + 1);
        _setAmountState(TARGET + 1);
    }

    /*//////////////////////////////////////////////////////////////////////////
                              TESTS - partial execution
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_store_state_on_first_partial_execution() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);

        _expectAmountStateSet(CHUNK);
        assertEq(_setAmountState(CHUNK), CHUNK);

        _assertState(SUB_ID, CHUNK);
    }

    function test_should_revert_when_first_partial_amount_is_above_target() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);

        _expectAmountTooBig(0, TARGET + 1);
        _setAmountState(TARGET + 1);

        _assertStateEmpty(SUB_ID);
    }

    function test_should_accumulate_executed_amount() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);

        for (uint256 i = 1; i <= 3; i++) {
            _expectAmountStateSet(i * CHUNK);
            assertEq(_setAmountState(CHUNK), i * CHUNK);
            _assertState(SUB_ID, i * CHUNK);
        }
    }

    /// @dev Reaching the target does not clear the state, only the last execution does.
    function test_should_keep_state_when_target_is_reached_but_execution_not_ended() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);

        _setAmountState(CHUNK);
        assertEq(_setAmountState(TARGET - CHUNK), TARGET);
        _assertState(SUB_ID, TARGET);

        _expectAmountTooBig(TARGET, 1);
        _setAmountState(1);
    }

    function test_should_revert_when_accumulated_amount_is_above_target() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);

        _setAmountState(CHUNK);
        _setAmountState(CHUNK);
        _setAmountState(CHUNK);

        _expectAmountTooBig(3 * CHUNK, CHUNK);
        _setAmountState(CHUNK);

        _assertState(SUB_ID, 3 * CHUNK);
    }

    function test_should_revert_on_token_mismatch() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.TokenMismatch.selector, SUB_ID, TOKEN, OTHER_TOKEN
            )
        );
        prank(subOwnerWallet);
        cut.setAmountState(SUB_ID, OTHER_TOKEN, CHUNK, TARGET);

        _assertState(SUB_ID, CHUNK);
    }

    /// @dev Happens if the sub is updated outside of the UI while in partial execution.
    function test_should_revert_on_target_amount_mismatch() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        _expectTargetAmountMismatch(TARGET + 1);
        prank(subOwnerWallet);
        cut.setAmountState(SUB_ID, TOKEN, CHUNK, TARGET + 1);

        _expectTargetAmountMismatch(TARGET - 1);
        prank(subOwnerWallet);
        cut.setAmountState(SUB_ID, TOKEN, CHUNK, TARGET - 1);

        _assertState(SUB_ID, CHUNK);
    }

    /*//////////////////////////////////////////////////////////////////////////
                              TESTS - last execution
    //////////////////////////////////////////////////////////////////////////*/
    /// @dev The total does not have to match the target, backend can not guarantee the exact amount.
    function test_should_clear_state_on_last_execution_below_target() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        _endPartialExecution(SUB_ID, subOwnerWallet);

        _expectAmountStateCleared(subOwnerWallet, subOwnerWallet);
        assertEq(_setAmountState(CHUNK), 2 * CHUNK);
        _assertStateEmpty(SUB_ID);
    }

    function test_should_clear_state_on_last_execution_that_reaches_target() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        _endPartialExecution(SUB_ID, subOwnerWallet);

        _expectAmountStateCleared(subOwnerWallet, subOwnerWallet);
        assertEq(_setAmountState(TARGET - CHUNK), TARGET);
        _assertStateEmpty(SUB_ID);
    }

    function test_should_revert_when_last_execution_is_above_target() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        _endPartialExecution(SUB_ID, subOwnerWallet);

        _expectAmountTooBig(CHUNK, TARGET - CHUNK + 1);
        _setAmountState(TARGET - CHUNK + 1);

        _assertState(SUB_ID, CHUNK);
    }

    /*//////////////////////////////////////////////////////////////////////////
                            TESTS - clearAmountState
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_clear_amount_state_and_start_from_zero_afterwards() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);
        _setAmountState(CHUNK);

        _expectAmountStateCleared(subOwnerWallet, subOwnerWallet);
        prank(subOwnerWallet);
        cut.clearAmountState(SUB_ID);
        _assertStateEmpty(SUB_ID);

        // New token and target are accepted, nothing is carried over.
        prank(subOwnerWallet);
        uint256 executed = cut.setAmountState(SUB_ID, OTHER_TOKEN, 1, 2);

        assertEq(executed, 1);
        IStrategyExecutionAmountStorage.AmountState memory state = cut.getAmountState(SUB_ID);
        assertEq(state.token, OTHER_TOKEN);
        assertEq(state.executedAmount, 1);
        assertEq(state.targetAmount, 2);
    }

    function test_should_clear_amount_state_as_admin_vault_owner() public {
        _startPartialExecution(SUB_ID, subOwnerWallet);
        _setAmountState(CHUNK);

        address adminOwner = cut.adminVault().owner();

        _expectAmountStateCleared(subOwnerWallet, adminOwner);
        prank(adminOwner);
        cut.clearAmountState(SUB_ID);

        _assertStateEmpty(SUB_ID);
    }

    function test_should_not_revert_when_clearing_empty_state() public {
        vm.recordLogs();

        prank(subOwnerWallet);
        cut.clearAmountState(SUB_ID);

        _assertStateEmpty(SUB_ID);
        assertEq(vm.getRecordedLogs().length, 0);
    }

    /*//////////////////////////////////////////////////////////////////////////
                              TESTS - separate subs
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_keep_state_separate_per_sub() public {
        address otherOwner = _getSubOwner(OTHER_SUB_ID);

        _startPartialExecution(SUB_ID, subOwnerWallet);
        _startPartialExecution(OTHER_SUB_ID, otherOwner);

        _setAmountState(CHUNK);

        prank(otherOwner);
        cut.setAmountState(OTHER_SUB_ID, OTHER_TOKEN, 1, 2);

        _assertState(SUB_ID, CHUNK);

        IStrategyExecutionAmountStorage.AmountState memory otherState =
            cut.getAmountState(OTHER_SUB_ID);
        assertEq(otherState.wallet, otherOwner);
        assertEq(otherState.token, OTHER_TOKEN);
        assertEq(otherState.executedAmount, 1);
        assertEq(otherState.targetAmount, 2);

        prank(otherOwner);
        cut.clearAmountState(OTHER_SUB_ID);

        _assertState(SUB_ID, CHUNK);
        _assertStateEmpty(OTHER_SUB_ID);
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     HELPERS
    //////////////////////////////////////////////////////////////////////////*/
    function _getSubOwner(uint256 _subId) internal view returns (address owner) {
        StrategyModel.StoredSubData memory subData = ISubStorage(SUB_STORAGE_ADDR).getSub(_subId);
        owner = address(subData.walletAddr);
        assertTrue(owner != address(0));
    }

    /// @dev Calls the contract under test as the sub owner, with TOKEN and TARGET.
    function _setAmountState(uint256 _currentAmount) internal returns (uint256) {
        prank(subOwnerWallet);
        return cut.setAmountState(SUB_ID, TOKEN, _currentAmount, TARGET);
    }

    /// @dev RecipeExecutor starts the partial execution before the actions of the first chunk run.
    function _startPartialExecution(uint256 _subId, address _owner) internal {
        prank(strategyExecutor);
        partialExecutionStorage.approveStartOfExecution(_subId);

        prank(_owner);
        partialExecutionStorage.startExecution(_subId, 0);
    }

    /// @dev RecipeExecutor ends the partial execution before the actions of the last chunk run.
    function _endPartialExecution(uint256 _subId, address _owner) internal {
        prank(_owner);
        partialExecutionStorage.endExecution(_subId);
    }

    /// @dev Expects the event for the sub owner, TOKEN and TARGET.
    function _expectAmountStateSet(uint256 _executedAmount) internal {
        vm.expectEmit(true, true, true, true, address(cut));
        emit IStrategyExecutionAmountStorage.AmountStateSet(
            SUB_ID, subOwnerWallet, _executedAmount, TARGET, TOKEN
        );
    }

    function _expectAmountStateCleared(address _wallet, address _caller) internal {
        vm.expectEmit(true, true, true, true, address(cut));
        emit IStrategyExecutionAmountStorage.AmountStateCleared(SUB_ID, _wallet, _caller);
    }

    function _expectNonZeroValueRequired(
        uint256 _subId,
        address _token,
        uint256 _currentAmount,
        uint256 _targetAmount
    ) internal {
        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.NonZeroValueRequired.selector,
                _subId,
                _token,
                _currentAmount,
                _targetAmount
            )
        );
    }

    function _expectAmountTooBig(uint256 _executedAmount, uint256 _currentAmount) internal {
        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.AmountTooBig.selector,
                TARGET,
                _executedAmount,
                _currentAmount
            )
        );
    }

    function _expectTargetAmountMismatch(uint256 _targetAmount) internal {
        vm.expectRevert(
            abi.encodeWithSelector(
                IStrategyExecutionAmountStorage.TargetAmountMismatch.selector,
                SUB_ID,
                TARGET,
                _targetAmount
            )
        );
    }

    function _assertState(uint256 _subId, uint256 _executedAmount) internal view {
        IStrategyExecutionAmountStorage.AmountState memory state = cut.getAmountState(_subId);
        assertEq(state.wallet, subOwnerWallet);
        assertEq(state.token, TOKEN);
        assertEq(state.executedAmount, _executedAmount);
        assertEq(state.targetAmount, TARGET);
    }

    function _assertStateEmpty(uint256 _subId) internal view {
        IStrategyExecutionAmountStorage.AmountState memory state = cut.getAmountState(_subId);
        assertEq(state.wallet, address(0));
        assertEq(state.token, address(0));
        assertEq(state.executedAmount, 0);
        assertEq(state.targetAmount, 0);
    }
}
