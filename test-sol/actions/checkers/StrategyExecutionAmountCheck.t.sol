// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    StrategyExecutionAmountCheck
} from "../../../contracts/actions/checkers/StrategyExecutionAmountCheck.sol";
import { ActionBase } from "../../../contracts/actions/ActionBase.sol";

import { SubActionsBase } from "../../utils/SubActionsBase.sol";
import { SmartWallet } from "../../utils/SmartWallet.sol";

contract TestStrategyExecutionAmountCheck is SubActionsBase {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    StrategyExecutionAmountCheck cut;

    /*//////////////////////////////////////////////////////////////////////////
                                    VARIABLES
    //////////////////////////////////////////////////////////////////////////*/
    SmartWallet wallet;
    address walletAddr;

    uint256 subId;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");

        wallet = new SmartWallet(bob);
        walletAddr = wallet.walletAddr();

        cut = new StrategyExecutionAmountCheck();
        _setUpSubActions();

        subId = _subscribe(wallet);
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     TESTS
    //////////////////////////////////////////////////////////////////////////*/
    /// @dev Strategy can be executed in several chunks (partial execution) until the target amount is reached.
    ///      On every execution the action gets the amount of the current chunk and returns the total
    ///      executed so far. Amount state is cleared on the last execution.
    function test_should_accumulate_executed_amount_across_partial_executions() public {
        uint256 firstChunk = 30e18;
        uint256 secondChunk = 30e18;
        uint256 lastChunk = 40e18; // 30 + 30 + 40 = AMOUNT_TARGET (100)

        // 1st execution: sub is in partial execution, 30 of 100 executed.
        _startExecution(subId);
        _executeCheck(firstChunk, firstChunk);
        _assertExecutedAmount(firstChunk);

        // 2nd execution: 30 + 30 = 60 of 100 executed.
        _executeCheck(secondChunk, firstChunk + secondChunk);
        _assertExecutedAmount(firstChunk + secondChunk);

        // Last execution: partial execution is ended, 60 + 40 = 100 of 100 executed, state is cleared.
        prank(walletAddr);
        partialExecutionStorage.endExecution(subId);
        _executeCheck(lastChunk, AMOUNT_TARGET);
        _assertAmountCleared(subId);
    }

    function _assertExecutedAmount(uint256 _expectedAmount) internal view {
        assertEq(amountStorage.getAmountState(subId).executedAmount, _expectedAmount);
    }

    /// @dev Executes the action through the wallet for a chunk of `_chunkAmount`
    ///      and expects it to return `_expectedTotal` (total executed so far).
    function _executeCheck(uint256 _chunkAmount, uint256 _expectedTotal) internal {
        vm.expectEmit(true, false, false, true, walletAddr);
        emit ActionBase.ActionEvent("StrategyExecutionAmountCheck", abi.encode(_expectedTotal));

        wallet.execute(
            address(cut),
            executeActionCalldata(
                strategyExecutionAmountCheckEncode(
                    AMOUNT_TOKEN, _chunkAmount, AMOUNT_TARGET, subId
                ),
                false
            ),
            0
        );
    }
}
