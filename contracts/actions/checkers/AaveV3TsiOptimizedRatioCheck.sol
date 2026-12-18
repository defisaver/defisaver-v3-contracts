// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { ActionBase } from "../ActionBase.sol";
import { TransientStorageCancun } from "../../utils/transient/TransientStorageCancun.sol";
import { AaveV3RatioHelper } from "../aaveV3/helpers/AaveV3RatioHelper.sol";

/// @title AaveV3TsiOptimizedRatioCheck
/// @notice Checks that the ratio of the Aave V3 position moved in the right direction after strategy execution.
/// @notice On boost, also checks that the ratio is not below the minimum ratio to prevent sub being executed too close to liquidation.
/// @notice The start ratio has to be stored beforehand with the AaveV3StoreRatio action.
/// @dev Aave V3 returns ratio 0 for a debt free position, which is treated as the highest possible ratio when comparing.
/// @dev Reverts with BadAfterRatio(startRatio, currRatio) if the ratio moved in the wrong direction,
///      or with BadAfterRatio(minimumRatio, currRatio) if the minimum ratio is crossed on boost.
contract AaveV3TsiOptimizedRatioCheck is ActionBase, AaveV3RatioHelper {
    TransientStorageCancun public constant tempStorage =
        TransientStorageCancun(TRANSIENT_STORAGE_CANCUN);

    error BadAfterRatio(uint256 startRatio, uint256 currRatio);

    enum RatioState {
        IN_BOOST,
        IN_REPAY
    }

    /// @param ratioState State of the ratio (IN_BOOST or IN_REPAY)
    /// @param minimumRatio Minimum ratio that can not be crossed because it is too close to liquidation. Only checked on boost. The ratio is scaled by 1e18.
    /// @param market Address of the market.
    /// @param user Address of the user. Defaults to the user's wallet if not provided.
    struct Params {
        RatioState ratioState;
        uint256 minimumRatio;
        address market;
        address user;
    }

    /// @inheritdoc ActionBase
    function executeAction(
        bytes memory _callData,
        bytes32[] memory _subData,
        uint8[] memory _paramMapping,
        bytes32[] memory _returnValues
    ) public payable virtual override returns (bytes32) {
        Params memory params = parseInputs(_callData);

        params.ratioState = RatioState(
            _parseParamUint(uint8(params.ratioState), _paramMapping[0], _subData, _returnValues)
        );
        params.minimumRatio =
            _parseParamUint(params.minimumRatio, _paramMapping[1], _subData, _returnValues);
        params.market = _parseParamAddr(params.market, _paramMapping[2], _subData, _returnValues);
        params.user = _parseParamAddr(params.user, _paramMapping[3], _subData, _returnValues);
        params.user = params.user == address(0) ? address(this) : params.user;

        uint256 current = getSafetyRatioWithLtvZeroFallback(params.market, params.user);
        uint256 start = uint256(tempStorage.getBytes32(AAVE_V3_RATIO_KEY));

        bool isBadDirection = params.ratioState == RatioState.IN_REPAY
            ? _toComparableRatio(current) <= _toComparableRatio(start)
            : _toComparableRatio(current) >= _toComparableRatio(start);

        // Repay: current ratio must be higher. Boost: current ratio must be lower.
        if (isBadDirection) revert BadAfterRatio(start, current);

        // don't wanna throw user close to liquidation
        if (params.ratioState == RatioState.IN_BOOST && current < params.minimumRatio) {
            revert BadAfterRatio(params.minimumRatio, current);
        }

        emit ActionEvent("AaveV3TsiOptimizedRatioCheck", abi.encode(current));
        return bytes32(current);
    }

    /// @inheritdoc ActionBase
    // solhint-disable-next-line no-empty-blocks
    function executeActionDirect(bytes memory _callData) public payable override { }

    /// @inheritdoc ActionBase
    function actionType() public pure virtual override returns (uint8) {
        return uint8(ActionType.CHECK_ACTION);
    }

    function parseInputs(bytes memory _callData) public pure returns (Params memory params) {
        params = abi.decode(_callData, (Params));
    }

    /// @dev Aave V3 returns ratio 0 for a debt free position, so we need to convert it to max uint256 for comparison purposes.
    function _toComparableRatio(uint256 _ratio) internal pure returns (uint256) {
        return _ratio == 0 ? type(uint256).max : _ratio;
    }
}
