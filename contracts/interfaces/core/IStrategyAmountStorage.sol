// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

interface IStrategyAmountStorage {
    struct AmountState {
        address wallet;
        address token;
        uint256 executedAmount;
        // TODO -> dont wanna read from subStorage, as different strategies might have it on different place
        // TODO -> also, handling case where user updates outside of the UI
        uint256 targetAmount;
    }

    /// @notice only sub owner can start execution
    error NotSubOwner(uint256 subId, address caller);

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

    function setAmountState(
        uint256 _subId,
        address _token,
        uint256 _currentAmount,
        uint256 _targetAmount
    ) external returns (uint256);
    function clearAmountState(uint256 subId) external;
    function getAmountState(uint256 subId) external view returns (AmountState memory);
}
