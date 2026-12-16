// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

interface IStrategyExecutionAmountStorage {
    /// @param wallet Sub owner wallet which created the state, zero if there is no state.
    /// @param token Token whose executed amount is tracked.
    /// @param executedAmount Amount executed so far.
    /// @param targetAmount Total amount to be executed across all executions.
    struct AmountState {
        address wallet;
        address token;
        uint256 executedAmount;
        uint256 targetAmount;
    }

    /// @notice only sub owner can set the amount state
    error NotSubOwner(uint256 subId, address caller);

    /// @notice only sub owner or admin vault owner can clear the amount state
    error NotAuthorized(uint256 subId, address caller);

    /// @notice tokens must match
    error TokenMismatch(uint256 subId, address currentStateToken, address token);

    /// @notice executed amount + current amount must be less than or equal to target amount
    error AmountTooBig(uint256 targetAmount, uint256 executedAmount, uint256 currentAmount);

    /// @notice target amount must match
    error TargetAmountMismatch(
        uint256 subId, uint256 currentStateTargetAmount, uint256 targetAmount
    );

    /// @notice value can not be zero
    error NonZeroValueRequired(
        uint256 subId, address token, uint256 currentAmount, uint256 targetAmount
    );

    /// @notice emitted when the amount state of a sub is created or updated
    event AmountStateSet(
        uint256 indexed subId,
        address indexed wallet,
        uint256 indexed executedAmount,
        uint256 targetAmount,
        address token
    );

    /// @notice emitted when the amount state of a sub is deleted
    /// @dev caller is the sub owner wallet, or the admin vault owner when cleared by admin
    event AmountStateCleared(uint256 indexed subId, address indexed wallet, address indexed caller);

    function setAmountState(
        uint256 _subId,
        address _token,
        uint256 _currentAmount,
        uint256 _targetAmount
    ) external returns (uint256);
    function clearAmountState(uint256 subId) external;
    function getAmountState(uint256 subId) external view returns (AmountState memory);
}
