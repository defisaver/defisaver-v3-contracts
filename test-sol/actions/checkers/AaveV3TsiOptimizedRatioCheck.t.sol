// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    AaveV3TsiOptimizedRatioCheck
} from "../../../contracts/actions/checkers/AaveV3TsiOptimizedRatioCheck.sol";
import { AaveV3StoreRatio } from "../../../contracts/actions/aaveV3/AaveV3StoreRatio.sol";
import { AaveV3Borrow } from "../../../contracts/actions/aaveV3/AaveV3Borrow.sol";
import { AaveV3Payback } from "../../../contracts/actions/aaveV3/AaveV3Payback.sol";
import { AaveV3RatioHelper } from "../../../contracts/actions/aaveV3/helpers/AaveV3RatioHelper.sol";
import { DataTypes } from "../../../contracts/interfaces/protocols/aaveV3/DataTypes.sol";

import { SmartWallet } from "../../utils/SmartWallet.sol";
import { AaveV3PositionCreator } from "../../utils/positions/AaveV3PositionCreator.sol";
import { AaveV3Encode } from "../../utils/encode/AaveV3Encode.sol";

/// @notice Position is opened at START_RATIO and the start ratio is stored.
///         Then it's moved to a different ratio with real borrow / payback and checked.
contract TestAaveV3TsiOptimizedRatioCheck is AaveV3RatioHelper, AaveV3PositionCreator {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    AaveV3TsiOptimizedRatioCheck cut;

    /*//////////////////////////////////////////////////////////////////////////
                                    VARIABLES
    //////////////////////////////////////////////////////////////////////////*/
    AaveV3StoreRatio storeRatioAction;
    SmartWallet wallet;
    address walletAddr;

    uint256 internal constant START_RATIO = 130e16;
    uint256 internal constant MIN_RATIO = 111e16;
    /// @dev 0.1% - position is moved to the target ratio with integer rounding.
    uint256 internal constant RATIO_TOLERANCE = 1e15;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");
        initTestPairs("AaveV3");

        wallet = new SmartWallet(bob);
        walletAddr = wallet.walletAddr();

        AaveV3PositionCreator.setUp();
        cut = new AaveV3TsiOptimizedRatioCheck();
        storeRatioAction = new AaveV3StoreRatio();
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     TESTS
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_pass_repay_when_ratio_increases() public {
        _test_pass(AaveV3TsiOptimizedRatioCheck.RatioState.IN_REPAY, START_RATIO, 150e16);
    }

    /// @dev MIN_RATIO is only enforced for boost, repay can end below it.
    function test_should_pass_repay_when_ratio_increases_but_stays_below_min_ratio() public {
        _test_pass(AaveV3TsiOptimizedRatioCheck.RatioState.IN_REPAY, 105e16, 108e16);
    }

    function test_should_revert_repay_when_ratio_decreases() public {
        _test_revert(AaveV3TsiOptimizedRatioCheck.RatioState.IN_REPAY, START_RATIO, 120e16, false);
    }

    function test_should_pass_boost_when_ratio_decreases_above_min_ratio() public {
        _test_pass(AaveV3TsiOptimizedRatioCheck.RatioState.IN_BOOST, START_RATIO, 120e16);
    }

    function test_should_revert_boost_when_ratio_increases() public {
        _test_revert(AaveV3TsiOptimizedRatioCheck.RatioState.IN_BOOST, START_RATIO, 150e16, false);
    }

    function test_should_revert_boost_when_ratio_decreases_below_min_ratio() public {
        _test_revert(AaveV3TsiOptimizedRatioCheck.RatioState.IN_BOOST, START_RATIO, 105e16, true);
    }

    function _test_pass(
        AaveV3TsiOptimizedRatioCheck.RatioState _state,
        uint256 _startRatio,
        uint256 _endRatio
    ) internal {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_openAtRatio(i, _startRatio) && _changeRatio(i, _endRatio)) {
                wallet.execute(address(cut), executeActionCalldata(_checkParams(_state), false), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @param _belowMinRatio True if revert is expected because of MIN_RATIO and not ratio direction.
    function _test_revert(
        AaveV3TsiOptimizedRatioCheck.RatioState _state,
        uint256 _startRatio,
        uint256 _endRatio,
        bool _belowMinRatio
    ) internal {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_openAtRatio(i, _startRatio) && _changeRatio(i, _endRatio)) {
                uint256 startRatio = uint256(cut.tempStorage().getBytes32(AAVE_V3_RATIO_KEY));
                uint256 currentRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_AAVE_MARKET, walletAddr);
                bytes memory paramsCalldata = _checkParams(_state);

                vm.expectRevert(
                    abi.encodeWithSelector(
                        AaveV3TsiOptimizedRatioCheck.BadAfterRatio.selector,
                        _belowMinRatio ? MIN_RATIO : startRatio,
                        currentRatio
                    )
                );
                cut.executeAction(paramsCalldata, subData, paramMapping, returnValues);
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @dev Opens the position, moves it to `_startRatio` and stores it, like strategy does before execution.
    function _openAtRatio(uint256 _pairIdx, uint256 _startRatio) internal returns (bool) {
        if (!createAaveV3PositionOrSkip(_pairIdx, wallet) || !_changeRatio(_pairIdx, _startRatio)) {
            return false;
        }

        wallet.execute(
            address(storeRatioAction),
            executeActionCalldata(AaveV3Encode.storeRatio(DEFAULT_AAVE_MARKET, walletAddr), false),
            0
        );
        return true;
    }

    /// @dev Moves the position to `_targetRatio` by borrowing more or paying back part of the debt.
    ///      Ratio is inversely proportional to the debt, so debt has to be scaled by `ratio / target`.
    ///      Returns false when the borrow is not possible on the selected network.
    function _changeRatio(uint256 _pairIdx, uint256 _targetRatio) internal returns (bool) {
        address debtAsset = testPairs[_pairIdx].borrowAsset;
        DataTypes.ReserveData memory reserve = pool.getReserveData(debtAsset);

        uint256 currentRatio =
            cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_AAVE_MARKET, walletAddr);
        uint256 debt = balanceOf(reserve.variableDebtTokenAddress, walletAddr);

        if (_targetRatio < currentRatio) {
            uint256 borrowAmount = debt * (currentRatio - _targetRatio) / _targetRatio;
            if (!isValidBorrow(DEFAULT_AAVE_MARKET, debtAsset, borrowAmount)) return false;

            executeAaveV3Borrow(
                AaveV3Borrow.Params({
                    amount: borrowAmount,
                    to: wallet.owner(),
                    rateMode: uint8(DataTypes.InterestRateMode.VARIABLE),
                    assetId: reserve.id,
                    useDefaultMarket: true,
                    useOnBehalf: false,
                    market: address(0),
                    onBehalf: address(0)
                }),
                wallet,
                false,
                address(new AaveV3Borrow())
            );
        } else {
            uint256 paybackAmount = debt * (_targetRatio - currentRatio) / _targetRatio;

            executeAaveV3Payback(
                AaveV3Payback.Params({
                    amount: paybackAmount,
                    from: wallet.owner(),
                    rateMode: uint8(DataTypes.InterestRateMode.VARIABLE),
                    assetId: reserve.id,
                    useDefaultMarket: true,
                    useOnBehalf: false,
                    market: address(0),
                    onBehalf: address(0)
                }),
                debtAsset,
                wallet,
                false,
                address(new AaveV3Payback())
            );
        }

        assertApproxEqRel(
            cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_AAVE_MARKET, walletAddr),
            _targetRatio,
            RATIO_TOLERANCE,
            "Ratio not moved to target"
        );
        return true;
    }

    function _checkParams(AaveV3TsiOptimizedRatioCheck.RatioState _state)
        internal
        view
        returns (bytes memory)
    {
        return AaveV3Encode.tsiOptimizedRatioCheck(
            uint8(_state), MIN_RATIO, DEFAULT_AAVE_MARKET, walletAddr
        );
    }
}
