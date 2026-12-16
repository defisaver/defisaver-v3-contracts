// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { IDFSRegistry } from "../../interfaces/core/IDFSRegistry.sol";
import { ISubStorage } from "../../interfaces/core/ISubStorage.sol";
import {
    IStrategyExecutionAmountStorage
} from "../../interfaces/core/IStrategyExecutionAmountStorage.sol";
import {
    IStrategyPartialExecutionStorage
} from "../../interfaces/core/IStrategyPartialExecutionStorage.sol";
import { DFSIds } from "../../utils/DFSIds.sol";
import { StrategyModel } from "../../core/strategy/StrategyModel.sol";
import { CoreHelper } from "../../core/helpers/CoreHelper.sol";
import { AdminAuth } from "../../auth/AdminAuth.sol";

/// @title StrategyExecutionAmountStorage
/// @notice This contract tracks the amount subscriptions have executed across their partial executions.
/// @dev Used together with StrategyPartialExecutionStorage, so the partial executions don't exceed the target amount.
/// @dev Security assumptions:
/// - Only the subscription owner can set the amount state.
/// - Only the subscription owner or admin vault owner can clear the amount state.
/// - The token and target amount must not change between partial executions of the same subscription.
/// - The subscription ID and current amount are provided by the backend. This contract only verifies the ownership of
///   the subscription, not that the ID is the one being executed or that the amount is the one the recipe actually moved.
/// - The state may become out of sync with SubStorage, e.g. if the user updates the subscription outside the UI.
///   Executions with a different token or target amount revert until the state is cleared.
/// - This contract is not expected to work with continuous strategies, as they never enter partial execution.
contract StrategyExecutionAmountStorage is IStrategyExecutionAmountStorage, CoreHelper, AdminAuth {
    /// @notice Mapping to track the amount state for each subscription ID.
    mapping(uint256 subId => AmountState amountState) private subAmountState;

    /// @notice Checks if the sender is the owner of the subscription
    modifier onlySubOwner(uint256 _subId) {
        StrategyModel.StoredSubData memory subData = ISubStorage(SUB_STORAGE_ADDR).getSub(_subId);
        if (address(subData.walletAddr) != msg.sender) {
            revert NotSubOwner(_subId, msg.sender);
        }

        _;
    }

    /// @notice Only the sub owner can set the amount state; adds the current execution to the executed amount.
    /// @dev The state is cleared on the last execution, and never stored if the first execution is also the last one.
    /// @dev The target amount doesn't have to be reached on the last execution, as backend can not guarantee exact amount in wei.
    /// @dev Reverts if the caller is not the sub owner, any of the parameters is zero, the token or target amount
    ///      differ from the stored ones, or the executed amount would exceed the target amount.
    /// @param _subId Subscription being executed.
    /// @param _token Token whose executed amount is tracked.
    /// @param _currentAmount Amount executed in the current execution.
    /// @param _targetAmount Total amount from the sub data to be executed across all executions.
    /// @return Total executed amount, including the current execution.
    function setAmountState(
        uint256 _subId,
        address _token,
        uint256 _currentAmount,
        uint256 _targetAmount
    ) external onlySubOwner(_subId) returns (uint256) {
        _requireNonZeroValues(_subId, _token, _currentAmount, _targetAmount);

        bool isLastExecution = _isLastExecution(_subId);
        AmountState memory currentState = subAmountState[_subId];
        bool isInitialized = currentState.wallet == msg.sender;

        if (!isInitialized) {
            if (_currentAmount > _targetAmount) {
                revert AmountTooBig(_targetAmount, 0, _currentAmount);
            }

            if (isLastExecution) return _currentAmount;

            subAmountState[_subId] = AmountState({
                wallet: msg.sender,
                token: _token,
                executedAmount: _currentAmount,
                targetAmount: _targetAmount
            });
            emit AmountStateSet(_subId, msg.sender, _currentAmount, _targetAmount, _token);

            return _currentAmount;
        }

        if (_token != currentState.token) {
            revert TokenMismatch(_subId, currentState.token, _token);
        }

        if (_targetAmount != currentState.targetAmount) {
            revert TargetAmountMismatch(_subId, currentState.targetAmount, _targetAmount);
        }

        uint256 amountWithCurrentExecution = currentState.executedAmount + _currentAmount;
        if (amountWithCurrentExecution > currentState.targetAmount) {
            revert AmountTooBig(
                currentState.targetAmount, currentState.executedAmount, _currentAmount
            );
        }

        if (isLastExecution) {
            delete subAmountState[_subId];
            emit AmountStateCleared(_subId, msg.sender, msg.sender);
            return amountWithCurrentExecution;
        }

        subAmountState[_subId].executedAmount = amountWithCurrentExecution;
        emit AmountStateSet(
            _subId, msg.sender, amountWithCurrentExecution, currentState.targetAmount, _token
        );
        return amountWithCurrentExecution;
    }

    /// @notice Only sub owner or admin vault owner can clear the amount state.
    /// @dev Reverts if the caller is not the sub owner or the admin vault owner.
    /// @dev If there is no amount state for the subscription, this function is a no-op.
    /// @param _subId Subscription to clear the amount state for.
    function clearAmountState(uint256 _subId) external {
        StrategyModel.StoredSubData memory subData = ISubStorage(SUB_STORAGE_ADDR).getSub(_subId);
        if (address(subData.walletAddr) != msg.sender && msg.sender != adminVault.owner()) {
            revert NotAuthorized(_subId, msg.sender);
        }

        address stateWallet = subAmountState[_subId].wallet;
        if (stateWallet == address(0)) return;

        delete subAmountState[_subId];
        emit AmountStateCleared(_subId, stateWallet, msg.sender);
    }

    /// @notice Returns the amount state of a subscription.
    /// @dev A zero wallet means there is no amount state for the subscription.
    /// @param _subId Subscription whose amount state is requested.
    /// @return AmountState of the subscription.
    function getAmountState(uint256 _subId) external view returns (AmountState memory) {
        return subAmountState[_subId];
    }

    /// @dev RecipeExecutor ends the partial execution (and deactivates the sub) before the actions run,
    ///      so a sub that is no longer in partial execution is on its last execution.
    ///      This is also true for a one-shot execution that never entered partial execution.
    /// @param _subId Subscription ID to check.
    /// @return True if this is the last execution of the subscription, false otherwise.
    function _isLastExecution(uint256 _subId) internal view returns (bool) {
        IStrategyPartialExecutionStorage partialExecutionStorage = IStrategyPartialExecutionStorage(
            IDFSRegistry(REGISTRY_ADDR).getAddr(DFSIds.STRATEGY_PARTIAL_EXECUTION_STORAGE)
        );

        return !partialExecutionStorage.isSubInPartialExecution(_subId);
    }

    /// @dev Reverts if any of the values is zero.
    function _requireNonZeroValues(
        uint256 _subId,
        address _token,
        uint256 _currentAmount,
        uint256 _targetAmount
    ) internal pure {
        if (_subId == 0 || _token == address(0) || _currentAmount == 0 || _targetAmount == 0) {
            revert NonZeroValueRequired(_subId, _token, _currentAmount, _targetAmount);
        }
    }
}
