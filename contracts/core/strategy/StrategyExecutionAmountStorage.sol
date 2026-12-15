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
contract StrategyExecutionAmountStorage is IStrategyExecutionAmountStorage, CoreHelper, AdminAuth {
    mapping(uint256 subId => AmountState amountState) private subAmountState;

    modifier onlySubOwner(uint256 _subId) {
        StrategyModel.StoredSubData memory subData = ISubStorage(SUB_STORAGE_ADDR).getSub(_subId);
        if (address(subData.walletAddr) != msg.sender) {
            revert NotSubOwner(_subId, msg.sender);
        }

        _;
    }

    // targetAmount will be sent from subData
    // token will be from subData, always src token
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

            // This means backend managed to execute the sub in one go, so we don't need to store the state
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

        // this means user updated storage or sub outside of the UI and changed the target amount
        if (_targetAmount != currentState.targetAmount) {
            revert TargetAmountMismatch(_subId, currentState.targetAmount, _targetAmount);
        }

        uint256 amountWithCurrentExecution = currentState.executedAmount + _currentAmount;
        if (amountWithCurrentExecution > currentState.targetAmount) {
            revert AmountTooBig(
                currentState.targetAmount, currentState.executedAmount, _currentAmount
            );
        }

        // we have reached the target and will disable sub, so we clear the state
        // we dont check if amountWithCurrentExecution == targetAmount because backend can not guarantee exact amount in wei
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

    function getAmountState(uint256 _subId) external view returns (AmountState memory) {
        return subAmountState[_subId];
    }

    /// @dev RecipeExecutor ends the partial execution (and deactivates the sub) before the actions run,
    ///      so a sub that is no longer in partial execution is on its last execution.
    ///      This is also true for a one-shot execution that never entered partial execution.
    function _isLastExecution(uint256 _subId) internal view returns (bool) {
        IStrategyPartialExecutionStorage partialExecutionStorage = IStrategyPartialExecutionStorage(
            IDFSRegistry(REGISTRY_ADDR).getAddr(DFSIds.STRATEGY_PARTIAL_EXECUTION_STORAGE)
        );

        return !partialExecutionStorage.isSubInPartialExecution(_subId);
    }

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
