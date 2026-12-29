// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    IStrategyExecutionAmountStorage
} from "../../interfaces/core/IStrategyExecutionAmountStorage.sol";
import { ActionBase } from "../ActionBase.sol";
import { DFSIds } from "../../utils/DFSIds.sol";

/// @title StrategyExecutionAmountCheck
/// @notice Tracks the total amount executed by a strategy across its partial executions and checks it against the target amount.
/// @notice Reverts if the executed amount would exceed the target amount, or if the token or target amount changed between executions.
/// @notice The state is kept in StrategyExecutionAmountStorage and is cleared on the last execution.
/// @dev Returns the total executed amount, including the current execution.
/// @dev The current amount and sub ID are sent by the backend and are not verified against what the recipe executes.
/// @dev Not expected to work with continuous strategies.
contract StrategyExecutionAmountCheck is ActionBase {
    /// @notice total executed amount can not be higher than target amount
    error AmountTooBig(uint256 totalAmountExecuted, uint256 targetAmount);

    /// @param token Token whose executed amount is tracked. Always the source token of the sub.
    /// @param currentAmount Amount executed in the current execution.
    /// @param targetAmount Total amount the sub should execute across all executions.
    /// @param subId ID of the subscription.
    struct Params {
        address token;
        uint256 currentAmount;
        uint256 targetAmount;
        uint256 subId;
    }

    /// @inheritdoc ActionBase
    function executeAction(
        bytes memory _callData,
        bytes32[] memory _subData,
        uint8[] memory _paramMapping,
        bytes32[] memory _returnValues
    ) public payable virtual override returns (bytes32) {
        Params memory inputData = parseInputs(_callData);

        address token = _parseParamAddr(inputData.token, _paramMapping[0], _subData, _returnValues);
        uint256 currentAmount =
            _parseParamUint(inputData.currentAmount, _paramMapping[1], _subData, _returnValues);
        uint256 targetAmount =
            _parseParamUint(inputData.targetAmount, _paramMapping[2], _subData, _returnValues);
        uint256 subId = _parseParamUint(inputData.subId, _paramMapping[3], _subData, _returnValues);

        IStrategyExecutionAmountStorage amountStorage = IStrategyExecutionAmountStorage(
            registry.getAddr(DFSIds.STRATEGY_EXECUTION_AMOUNT_STORAGE)
        );

        uint256 totalExecutedAmount =
            amountStorage.setAmountState(subId, token, currentAmount, targetAmount);

        if (totalExecutedAmount > targetAmount) {
            revert AmountTooBig(totalExecutedAmount, targetAmount);
        }

        emit ActionEvent("StrategyExecutionAmountCheck", abi.encode(totalExecutedAmount));
        return bytes32(totalExecutedAmount);
    }

    /// @inheritdoc ActionBase
    // solhint-disable-next-line no-empty-blocks
    function executeActionDirect(bytes memory _callData) public payable override { }

    /// @inheritdoc ActionBase
    function actionType() public pure virtual override returns (uint8) {
        return uint8(ActionType.CHECK_ACTION);
    }

    function parseInputs(bytes memory _callData) public pure returns (Params memory inputData) {
        inputData = abi.decode(_callData, (Params));
    }
}
