// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    IStrategyPartialExecutionStorage
} from "../../interfaces/core/IStrategyPartialExecutionStorage.sol";
import {
    IStrategyExecutionAmountStorage
} from "../../interfaces/core/IStrategyExecutionAmountStorage.sol";
import { ActionBase } from "../ActionBase.sol";
import { SubStorage } from "../../core/strategy/SubStorage.sol";
import { Permission } from "../../auth/Permission.sol";
import { DFSIds } from "../../utils/DFSIds.sol";

/// @title ToggleSub - Sets the state of the sub to active or deactivated.
/// @notice User can only disable/enable his own subscriptions.
/// @dev Clears the partial execution storage and the amount storage for the subscription.
contract ToggleSub is ActionBase, Permission {
    /// @param subId ID of the subscription to toggle
    /// @param active Whether to activate or deactivate the subscription
    struct Params {
        uint256 subId;
        bool active;
    }

    /// @inheritdoc ActionBase
    function executeAction(
        bytes memory _callData,
        bytes32[] memory,
        uint8[] memory,
        bytes32[] memory
    ) public payable virtual override returns (bytes32) {
        Params memory inputData = parseInputs(_callData);

        updateSubData(inputData);

        return (bytes32(inputData.subId));
    }

    function executeActionDirect(bytes memory _callData) public payable override {
        Params memory inputData = parseInputs(_callData);

        updateSubData(inputData);
    }

    /// @inheritdoc ActionBase
    function actionType() public pure virtual override returns (uint8) {
        return uint8(ActionType.STANDARD_ACTION);
    }

    //////////////////////////// ACTION LOGIC ////////////////////////////

    function updateSubData(Params memory _inputData) internal {
        IStrategyPartialExecutionStorage partialExecutionStorage = IStrategyPartialExecutionStorage(
            registry.getAddr(DFSIds.STRATEGY_PARTIAL_EXECUTION_STORAGE)
        );
        partialExecutionStorage.endExecution(_inputData.subId);

        IStrategyExecutionAmountStorage amountStorage = IStrategyExecutionAmountStorage(
            registry.getAddr(DFSIds.STRATEGY_EXECUTION_AMOUNT_STORAGE)
        );
        amountStorage.clearAmountState(_inputData.subId);

        if (_inputData.active) {
            /// @notice This gives wallet permission to our auth contract to be able to execute the strategy.
            _givePermissionToAuthContract(_isDSProxy(address(this)));
            SubStorage(SUB_STORAGE_ADDR).activateSub(_inputData.subId);
        } else {
            SubStorage(SUB_STORAGE_ADDR).deactivateSub(_inputData.subId);
        }
    }

    function parseInputs(bytes memory _callData) public pure returns (Params memory params) {
        params = abi.decode(_callData, (Params));
    }
}
