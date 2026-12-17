// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    SparkTargetRatioCheck
} from "../../../contracts/actions/checkers/SparkTargetRatioCheck.sol";
import { SparkPayback } from "../../../contracts/actions/spark/SparkPayback.sol";
import { SparkRatioHelper } from "../../../contracts/actions/spark/helpers/SparkRatioHelper.sol";
import { ActionBase } from "../../../contracts/actions/ActionBase.sol";
import { SparkDataTypes } from "../../../contracts/interfaces/protocols/spark/SparkDataTypes.sol";
import { IERC20 } from "../../../contracts/interfaces/token/IERC20.sol";

import { BaseTest } from "../../utils/BaseTest.sol";
import { SmartWallet } from "../../utils/SmartWallet.sol";
import { SparkPositionCreator } from "../../utils/positions/SparkPositionCreator.sol";
import { SparkEncode } from "../../utils/encode/SparkEncode.sol";
import { console2 } from "forge-std/console2.sol";

/// @title Unit tests for SparkTargetRatioCheck.
/// @notice Focused on the full repay support, where `targetRatio == 0` means the strategy
///         must leave the position with no debt (ratio == 0) and keep the extra collateral.
contract TestSparkTargetRatioCheck is SparkRatioHelper, SparkPositionCreator {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    SparkTargetRatioCheck cut;

    /*//////////////////////////////////////////////////////////////////////////
                                    VARIABLES
    //////////////////////////////////////////////////////////////////////////*/
    SparkPayback paybackAction;
    SmartWallet wallet;
    address walletAddr;
    address sender;

    /// @dev Mirrors SparkTargetRatioCheck.RATIO_OFFSET (5% acceptable offset).
    uint256 internal constant RATIO_OFFSET = 5e16;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");
        initTestPairs("Spark");

        wallet = new SmartWallet(bob);
        sender = wallet.owner();
        walletAddr = wallet.walletAddr();

        SparkPositionCreator.setUp();
        cut = new SparkTargetRatioCheck();
        paybackAction = new SparkPayback();
    }

    /*//////////////////////////////////////////////////////////////////////////
                       FULL REPAY TESTS (targetRatio == 0)
    //////////////////////////////////////////////////////////////////////////*/

    /// @notice Full repay leaves the position with no debt, so the safety ratio is 0.
    ///         With `targetRatio == 0` the check must pass.
    function test_should_pass_full_repay_when_no_debt_left() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createPositionOrSkip(i) && _fullPayback(testPairs[i].borrowAsset)) {
                uint256 currRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, walletAddr);
                assertEq(currRatio, 0, "Ratio should be 0 after full repay");

                wallet.execute(address(cut), _checkCalldata(0), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @notice With `targetRatio == 0` but debt still present, the check must revert,
    ///         since a full repay strategy is only allowed to finish with no debt.
    function test_should_revert_full_repay_when_debt_left() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createPositionOrSkip(i)) {
                uint256 currRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, walletAddr);
                assertGt(currRatio, 0, "Position should still have debt");

                vm.expectRevert();
                wallet.execute(address(cut), _checkCalldata(0), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /*//////////////////////////////////////////////////////////////////////////
                       NORMAL TARGET TESTS (regression)
    //////////////////////////////////////////////////////////////////////////*/

    /// @notice Non-zero target within the 5% offset still passes (the non full repay branch).
    function test_should_pass_normal_target_within_offset() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createPositionOrSkip(i)) {
                uint256 currRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, walletAddr);
                wallet.execute(address(cut), _checkCalldata(currRatio), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @notice Non-zero target below the 5% offset must revert (the non full repay branch).
    function test_should_revert_normal_target_below_offset() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createPositionOrSkip(i)) {
                uint256 currRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, walletAddr);
                uint256 targetRatio = currRatio - 2 * RATIO_OFFSET;

                vm.expectRevert();
                wallet.execute(address(cut), _checkCalldata(targetRatio), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @notice Non-zero target above the 5% offset must revert (the non full repay branch).
    function test_should_revert_normal_target_above_offset() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createPositionOrSkip(i)) {
                uint256 currRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, walletAddr);
                uint256 targetRatio = currRatio + 2 * RATIO_OFFSET;

                vm.expectRevert();
                wallet.execute(address(cut), _checkCalldata(targetRatio), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @notice Non-zero target on an EOA position passes when `user` is supplied via subData.
    function test_should_pass_normal_target_within_offset_for_eoa() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createEOAPositionOrSkip(i)) {
                uint256 currRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, sender);
                assertGt(currRatio, 0, "EOA position should have debt");

                wallet.execute(
                    address(cut), _checkCalldataWithUserFromSubData(currRatio, sender), 0
                );
            }

            vm.revertToState(snapshotId);
        }
    }

    /// @notice Debt on the EOA but checker `user` is the proxy must revert (wrong account).
    function test_should_revert_normal_target_when_user_is_not_position_owner() public {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            if (_createEOAPositionOrSkip(i)) {
                uint256 eoaRatio =
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, sender);
                assertGt(eoaRatio, 0, "EOA position should have debt");

                vm.expectRevert();
                wallet.execute(address(cut), _checkCalldataForUser(eoaRatio, walletAddr), 0);
            }

            vm.revertToState(snapshotId);
        }
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     HELPERS
    //////////////////////////////////////////////////////////////////////////*/

    function _createPositionOrSkip(uint256 _i) internal returns (bool) {
        PositionParams memory positionParams = PositionParams({
            collAddr: testPairs[_i].supplyAsset,
            collAmount: amountInUSDPrice(testPairs[_i].supplyAsset, 100_000),
            debtAddr: testPairs[_i].borrowAsset,
            debtAmount: amountInUSDPrice(testPairs[_i].borrowAsset, 40_000)
        });

        if (!isValidSupply(
                DEFAULT_SPARK_MARKET, positionParams.collAddr, positionParams.collAmount
            )) {
            console2.log("[SparkTargetRatioCheck] Can't supply asset. Skipping pair...");
            return false;
        }
        if (!isValidBorrow(
                DEFAULT_SPARK_MARKET, positionParams.debtAddr, positionParams.debtAmount
            )) {
            console2.log("[SparkTargetRatioCheck] Can't borrow asset. Skipping pair...");
            return false;
        }

        createSparkPosition(positionParams, wallet);
        return true;
    }

    function _createEOAPositionOrSkip(uint256 _i) internal returns (bool) {
        PositionParams memory positionParams = PositionParams({
            collAddr: testPairs[_i].supplyAsset,
            collAmount: amountInUSDPrice(testPairs[_i].supplyAsset, 100_000),
            debtAddr: testPairs[_i].borrowAsset,
            debtAmount: amountInUSDPrice(testPairs[_i].borrowAsset, 40_000)
        });

        if (!isValidSupply(
                DEFAULT_SPARK_MARKET, positionParams.collAddr, positionParams.collAmount
            )) {
            console2.log("[SparkTargetRatioCheck] Can't supply asset. Skipping EOA pair...");
            return false;
        }
        if (!isValidBorrow(
                DEFAULT_SPARK_MARKET, positionParams.debtAddr, positionParams.debtAmount
            )) {
            console2.log("[SparkTargetRatioCheck] Can't borrow asset. Skipping EOA pair...");
            return false;
        }

        _createSparkEOAPosition(positionParams);
        return true;
    }

    function _createSparkEOAPosition(PositionParams memory _params) internal {
        give(_params.collAddr, sender, _params.collAmount);

        vm.startPrank(sender);
        IERC20(_params.collAddr).approve(address(pool), _params.collAmount);
        pool.supply(_params.collAddr, _params.collAmount, sender, 0);
        pool.borrow(_params.debtAddr, _params.debtAmount, 2, 0, sender);
        vm.stopPrank();
    }

    function _fullPayback(address _debtAddr) internal returns (bool) {
        if (!isValidRepay(DEFAULT_SPARK_MARKET, _debtAddr)) {
            console2.log("[SparkTargetRatioCheck] Can't repay asset. Skipping pair...");
            return false;
        }

        SparkDataTypes.ReserveData memory reserveData = pool.getReserveData(_debtAddr);
        uint16 debtAssetId = reserveData.id;
        address debtVariableTokenAddr = reserveData.variableDebtTokenAddress;

        uint256 walletVariableDebt = balanceOf(debtVariableTokenAddr, walletAddr);

        give(_debtAddr, sender, walletVariableDebt * 2);
        approveAsSender(sender, _debtAddr, walletAddr, walletVariableDebt * 2);

        bytes memory paramsCalldata = SparkEncode.payback(
            type(uint256).max, sender, 2, debtAssetId, true, false, address(0), address(0)
        );
        bytes memory _calldata = abi.encodeWithSelector(
            SparkPayback.executeAction.selector, paramsCalldata, subData, paramMapping, returnValues
        );
        wallet.execute(address(paybackAction), _calldata, 0);

        (uint256 totalCollateralBase, uint256 totalDebtBase,,,,) =
            pool.getUserAccountData(walletAddr);
        assertEq(totalDebtBase, 0, "Debt not fully repaid");
        assertGt(totalCollateralBase, 0, "Collateral should remain after full repay");
        return true;
    }

    function _checkCalldata(uint256 _targetRatio) internal view returns (bytes memory) {
        return _checkCalldataForUser(_targetRatio, walletAddr);
    }

    function _checkCalldataForUser(uint256 _targetRatio, address _user)
        internal
        view
        returns (bytes memory)
    {
        bytes memory paramsCalldata = abi.encode(
            SparkTargetRatioCheck.Params({
                targetRatio: _targetRatio, market: DEFAULT_SPARK_MARKET, user: _user
            })
        );
        return abi.encodeWithSelector(
            ActionBase.executeAction.selector, paramsCalldata, subData, paramMapping, returnValues
        );
    }

    /// @dev Generic strategies supply `user` via subData (paramMapping length 3, index 128).
    function _checkCalldataWithUserFromSubData(uint256 _targetRatio, address _user)
        internal
        pure
        returns (bytes memory)
    {
        bytes memory paramsCalldata = abi.encode(
            SparkTargetRatioCheck.Params({
                targetRatio: _targetRatio, market: DEFAULT_SPARK_MARKET, user: address(0)
            })
        );
        uint8[] memory map = new uint8[](3);
        map[2] = 128;
        bytes32[] memory sd = new bytes32[](1);
        sd[0] = bytes32(uint256(uint160(_user)));
        bytes32[] memory emptyReturns = new bytes32[](0);
        return abi.encodeWithSelector(
            ActionBase.executeAction.selector, paramsCalldata, sd, map, emptyReturns
        );
    }
}

/// @title Read-only checks for SparkTargetRatioCheck against real LTV-zero and standard positions.
/// @notice Pinned to mainnet block 25_374_135 (see "SparkRatioHelper" in test-sol/config/config.json).
///         Verifies that SparkTargetRatioCheck uses getSafetyRatioWithLtvZeroFallback consistently
///         with SparkRatioTrigger and SparkRatioCheck.
contract TestSparkTargetRatioCheckLtvZero is BaseTest, SparkRatioHelper {
    SparkTargetRatioCheck cut;

    uint256 internal constant RATIO_OFFSET = 5e16;
    uint256 internal constant RATIO_LIMIT = 999e16;
    uint256 internal constant RATIO_ROUNDING_TOLERANCE = 1e4;

    function setUp() public override {
        forkFromEnv("SparkRatioHelper");

        if (!isMainnetSelected()) {
            vm.skip(true, "Test only supported on Mainnet");
        }

        cut = new SparkTargetRatioCheck();
    }

    /// @dev Real Spark positions with LTV-zero collateral present at block 25_374_135
    ///      (same fixtures as TestSparkRatioHelper).
    function _ltvZeroPositions() internal pure returns (address[2] memory) {
        return
            [0x563E033A5D48ece6177E1c85A133157C28714826, 0x7a8825a71D9B734407A74a9e7873F03B9560E44d];
    }

    /// @dev Real Spark positions without LTV-zero collateral present at block 25_374_135.
    function _nonLtvZeroPositions() internal pure returns (address[6] memory) {
        return [
            0xFcf7A0Bc9309447b55f734Be6C86866279cc467A,
            0x5DE580bC902397BEbF51E55786F248E4EFC561c7,
            0x6325CBDa7D8768D77d9Cc875780935cc0aBdD0b3,
            0xe84bDDAc8a45b61A67b64b1BF8cA7aA65c8455Af,
            0x462a336dCac6eaF544106266914caa5a18b831d0,
            0x7eF216afdF22D1B336169a0C4bB7b5a531d1E528
        ];
    }

    /// @notice Partial target ratio matching the LTV-zero fallback ratio must pass (previously
    ///         reverted with BadAfterRatio because raw getRatio diverged by more than 5%).
    function test_partial_target_within_offset_passes_for_ltv_zero_positions() public {
        address[2] memory positions = _ltvZeroPositions();
        for (uint256 i = 0; i < positions.length; ++i) {
            uint256 rawRatio = cut.getRatio(DEFAULT_SPARK_MARKET, positions[i]);
            uint256 fallbackRatio =
                cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, positions[i]);
            assertGt(
                fallbackRatio,
                rawRatio + RATIO_OFFSET,
                "Expected fallback ratio to exceed raw ratio by more than RATIO_OFFSET"
            );

            bytes memory paramsCalldata = abi.encode(
                SparkTargetRatioCheck.Params({
                    targetRatio: fallbackRatio, market: DEFAULT_SPARK_MARKET, user: positions[i]
                })
            );
            uint8[] memory pm = new uint8[](3);

            vm.expectEmit(true, true, true, true, address(cut));
            emit ActionBase.ActionEvent("SparkTargetRatioCheck", abi.encode(fallbackRatio));
            bytes32 ret = cut.executeAction(paramsCalldata, new bytes32[](0), pm, new bytes32[](0));
            assertEq(uint256(ret), fallbackRatio, "Returned ratio should match fallback ratio");
        }
    }

    /// @notice Partial target ratios outside the 5% offset around the fallback ratio must revert.
    function test_partial_target_outside_offset_reverts_for_ltv_zero_positions() public {
        address[2] memory positions = _ltvZeroPositions();
        for (uint256 i = 0; i < positions.length; ++i) {
            uint256 fallbackRatio =
                cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, positions[i]);
            uint8[] memory pm = new uint8[](3);

            uint256 targetAbove = fallbackRatio + 2 * RATIO_OFFSET;
            bytes memory paramsAbove = abi.encode(
                SparkTargetRatioCheck.Params({
                    targetRatio: targetAbove, market: DEFAULT_SPARK_MARKET, user: positions[i]
                })
            );
            vm.expectRevert(
                abi.encodeWithSelector(
                    SparkTargetRatioCheck.BadAfterRatio.selector, fallbackRatio, targetAbove
                )
            );
            cut.executeAction(paramsAbove, new bytes32[](0), pm, new bytes32[](0));

            uint256 targetBelow = fallbackRatio - 2 * RATIO_OFFSET;
            bytes memory paramsBelow = abi.encode(
                SparkTargetRatioCheck.Params({
                    targetRatio: targetBelow, market: DEFAULT_SPARK_MARKET, user: positions[i]
                })
            );
            vm.expectRevert(
                abi.encodeWithSelector(
                    SparkTargetRatioCheck.BadAfterRatio.selector, fallbackRatio, targetBelow
                )
            );
            cut.executeAction(paramsBelow, new bytes32[](0), pm, new bytes32[](0));
        }
    }

    /// @notice With targetRatio == 0 the check must still revert for indebted LTV-zero positions.
    function test_full_repay_check_reverts_for_ltv_zero_positions() public {
        address[2] memory positions = _ltvZeroPositions();
        for (uint256 i = 0; i < positions.length; ++i) {
            uint256 fallbackRatio =
                cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, positions[i]);
            bytes memory paramsCalldata = abi.encode(
                SparkTargetRatioCheck.Params({
                    targetRatio: 0, market: DEFAULT_SPARK_MARKET, user: positions[i]
                })
            );
            uint8[] memory pm = new uint8[](3);

            vm.expectRevert(
                abi.encodeWithSelector(
                    SparkTargetRatioCheck.BadAfterRatio.selector, fallbackRatio, uint256(0)
                )
            );
            cut.executeAction(paramsCalldata, new bytes32[](0), pm, new bytes32[](0));
        }
    }

    /// @notice With targetRatio == 0 and no debt, getSafetyRatioWithLtvZeroFallback returns 0 and the check passes.
    ///         Also verifies legacy 2-element paramMapping and user == address(0) default to address(this).
    function test_full_repay_check_passes_when_no_debt() public {
        address noDebtUser = makeAddr("noDebtUser");
        bytes memory paramsCalldata = abi.encode(
            SparkTargetRatioCheck.Params({
                targetRatio: 0, market: DEFAULT_SPARK_MARKET, user: noDebtUser
            })
        );
        uint8[] memory pm = new uint8[](3);

        vm.expectEmit(true, true, true, true, address(cut));
        emit ActionBase.ActionEvent("SparkTargetRatioCheck", abi.encode(uint256(0)));
        bytes32 ret = cut.executeAction(paramsCalldata, new bytes32[](0), pm, new bytes32[](0));
        assertEq(uint256(ret), 0, "Returned ratio should be 0 when user has no debt");

        // Legacy 2-element paramMapping ignores inputData.user and defaults to address(this) (no debt).
        uint8[] memory legacyPm = new uint8[](2);
        bytes memory legacyParams = abi.encode(
            SparkTargetRatioCheck.Params({
                targetRatio: 0, market: DEFAULT_SPARK_MARKET, user: _ltvZeroPositions()[0]
            })
        );
        bytes32 legacyRet =
            cut.executeAction(legacyParams, new bytes32[](0), legacyPm, new bytes32[](0));
        assertEq(uint256(legacyRet), 0, "Legacy 2-element mapping should default to address(this)");

        // 3-element paramMapping with user == address(0) also defaults to address(this).
        bytes memory zeroUserParams = abi.encode(
            SparkTargetRatioCheck.Params({
                targetRatio: 0, market: DEFAULT_SPARK_MARKET, user: address(0)
            })
        );
        bytes32 zeroUserRet =
            cut.executeAction(zeroUserParams, new bytes32[](0), pm, new bytes32[](0));
        assertEq(uint256(zeroUserRet), 0, "Zero user should default to address(this)");
    }

    /// @notice Targets at or above RATIO_LIMIT (999%) continue to skip the 5% offset check.
    function test_target_at_ratio_limit_skips_offset_check_for_ltv_zero_positions() public {
        address[2] memory positions = _ltvZeroPositions();
        for (uint256 i = 0; i < positions.length; ++i) {
            uint256 fallbackRatio =
                cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, positions[i]);
            bytes memory paramsCalldata = abi.encode(
                SparkTargetRatioCheck.Params({
                    targetRatio: RATIO_LIMIT, market: DEFAULT_SPARK_MARKET, user: positions[i]
                })
            );
            uint8[] memory pm = new uint8[](3);

            bytes32 ret = cut.executeAction(paramsCalldata, new bytes32[](0), pm, new bytes32[](0));
            assertEq(uint256(ret), fallbackRatio, "Returned ratio should match fallback ratio");
        }
    }

    /// @notice Standard non-LTV-zero positions preserve existing ratio behavior within rounding tolerance.
    function test_non_ltv_zero_positions_preserve_ratio_check() public {
        address[6] memory positions = _nonLtvZeroPositions();
        for (uint256 i = 0; i < positions.length; ++i) {
            uint256 rawRatio = cut.getRatio(DEFAULT_SPARK_MARKET, positions[i]);
            uint256 fallbackRatio =
                cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_SPARK_MARKET, positions[i]);
            assertApproxEqAbs(fallbackRatio, rawRatio, RATIO_ROUNDING_TOLERANCE);

            bytes memory paramsCalldata = abi.encode(
                SparkTargetRatioCheck.Params({
                    targetRatio: rawRatio, market: DEFAULT_SPARK_MARKET, user: positions[i]
                })
            );
            uint8[] memory pm = new uint8[](3);

            bytes32 ret = cut.executeAction(paramsCalldata, new bytes32[](0), pm, new bytes32[](0));
            assertEq(uint256(ret), fallbackRatio, "Returned ratio should match fallback ratio");
        }
    }
}
