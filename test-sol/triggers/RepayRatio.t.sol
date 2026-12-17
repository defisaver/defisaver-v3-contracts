// SPDX-License-Identifier: MIT
pragma solidity =0.8.24;

import { Test } from "forge-std/Test.sol";
import { TransientStorage } from "../../contracts/utils/transient/TransientStorage.sol";
import { AaveV3RatioTrigger } from "../../contracts/triggers/AaveV3RatioTrigger.sol";
import { SparkRatioTrigger } from "../../contracts/triggers/SparkRatioTrigger.sol";
import { AaveV3RatioCheck } from "../../contracts/actions/checkers/AaveV3RatioCheck.sol";
import { SparkRatioCheck } from "../../contracts/actions/checkers/SparkRatioCheck.sol";

// Supply account totals at the same boundary for both protocols. The trigger,
// temporary storage, protocol rounding and action checks run as in the recipe.
contract RatioAccount {
    uint256 public collateral;
    uint256 public debt;
    uint256 public weightedLtvSum;

    function set(uint256 _collateral, uint256 _debt) external {
        collateral = _collateral;
        debt = _debt;
        weightedLtvSum = _collateral * 7500;
    }

    function setWeighted(uint256 _collateral, uint256 _debt, uint256 _weightedLtvSum) external {
        // Keep fractional base currency amounts in the legacy calculation.
        collateral = _collateral * 1e8;
        debt = _debt * 1e8;
        weightedLtvSum = _weightedLtvSum * 1e8;
    }

    function totals() external view returns (uint256, uint256, uint256) {
        return (collateral, debt, weightedLtvSum);
    }
}

contract AaveV3RatioTriggerHarness is AaveV3RatioTrigger {
    function _getUserAccountDataWithLtvZeroFallback(address market, address)
        internal
        view
        override
        returns (uint256, uint256, uint256)
    {
        return RatioAccount(market).totals();
    }
}

contract SparkRatioTriggerHarness is SparkRatioTrigger {
    function _getUserAccountDataWithLtvZeroFallback(address market, address)
        internal
        view
        override
        returns (uint256, uint256, uint256)
    {
        return RatioAccount(market).totals();
    }
}

contract AaveV3RatioCheckHarness is AaveV3RatioCheck {
    function _getUserAccountDataWithLtvZeroFallback(address market, address)
        internal
        view
        override
        returns (uint256, uint256, uint256)
    {
        return RatioAccount(market).totals();
    }
}

contract SparkRatioCheckHarness is SparkRatioCheck {
    function _getUserAccountDataWithLtvZeroFallback(address market, address)
        internal
        view
        override
        returns (uint256, uint256, uint256)
    {
        return RatioAccount(market).totals();
    }
}

abstract contract RepayRatioTest is Test {
    RatioAccount internal account;
    AaveV3RatioTrigger internal trigger;
    AaveV3RatioCheck internal checker;

    function _init(address _trigger, address _checker) internal {
        // The two protocols have the same trigger and checker ABI.
        trigger = AaveV3RatioTrigger(_trigger);
        checker = AaveV3RatioCheck(_checker);
        account = new RatioAccount();
        vm.etch(address(trigger.tempStorage()), address(new TransientStorage()).code);
    }

    function _triggered(uint256 threshold, uint8 state) internal returns (bool) {
        return
            trigger.isTriggered("", abi.encode(address(this), address(account), threshold, state));
    }

    function _check(uint8 state, uint256 target) internal returns (uint256) {
        return uint256(
            checker.executeAction(
                abi.encode(state, target, address(account), address(this)),
                new bytes32[](0),
                new uint8[](4),
                new bytes32[](0)
            )
        );
    }

    function test_improvementBelowFloor() public {
        account.set(13_200, 10_000);
        assertEq(trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this)), 1e18);
        assertFalse(_triggered(1e18, 1));
        assertTrue(_triggered(1.1e18, 1));
        account.set(13_100, 9900);
        assertEq(_check(1, 1.2e18), (uint256(9825e18) + 4950) / 9900);
    }

    function test_rejectEqualAndWorseBelowFloor() public {
        account.set(13_200, 10_000);
        assertTrue(_triggered(1.1e18, 1));
        vm.expectRevert(
            abi.encodeWithSelector(AaveV3RatioCheck.BadAfterRatio.selector, 0.99e18, 0.99e18)
        );
        _check(1, 1.2e18);
        account.set(13_000, 10_000);
        vm.expectRevert(
            abi.encodeWithSelector(AaveV3RatioCheck.BadAfterRatio.selector, 0.99e18, 0.975e18)
        );
        _check(1, 1.2e18);
    }

    function test_crossFloorAndEnforceTarget() public {
        account.set(13_200, 10_000);
        assertTrue(_triggered(1.1e18, 1));
        account.set(13_200, 9000);
        assertEq(_check(1, 1.2e18), 1.1e18);
        account.set(13_200, 7500);
        vm.expectRevert(
            abi.encodeWithSelector(AaveV3RatioCheck.BadAfterRatio.selector, 0.99e18, 1.32e18)
        );
        _check(1, 1.2e18);
    }

    function test_reachExactlyOneHundredPercent() public {
        account.set(13_200, 10_000);
        assertTrue(_triggered(1.1e18, 1));
        account.set(12_800, 9600);
        assertEq(_check(1, 1.2e18), 1e18);
    }

    function test_improvementAboveFloor() public {
        account.set(14_400, 10_000);
        assertTrue(_triggered(1.1e18, 1));
        account.set(13_200, 9000);
        assertEq(_check(1, 1.2e18), 1.1e18);
    }

    function test_cleanupImprovesDespiteUnchangedRoundedLtv() public {
        // Both averages truncate to 8200 bps. Removing 20 at 75% costs 15
        // in weighted collateral, but the rounded calculation would charge 16.4.
        uint256 remaining = 498_750 * 8000 + 501_250 * 8400;
        account.setWeighted(1_000_020, 812_000, remaining + 20 * 7500);
        uint256 beforeRatio =
            trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this));
        assertTrue(_triggered(1.1e18, 1));
        account.setWeighted(1_000_000, 811_984, remaining);
        assertLt(
            trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this)), beforeRatio
        );
        assertEq(_check(1, 1.1e18), (uint256(820_050e18) + 405_992) / 811_984);
    }

    function test_rejectLossDespiteRoundedLtvJump() public {
        // The average crosses from 8199 to 8200 bps. The apparent gain
        // from that jump must not hide a loss of 15 for only 14 repaid.
        uint256 remaining = 500_000 * 8000 + 500_000 * 8400;
        account.setWeighted(1_000_020, 812_000, remaining + 20 * 7500);
        uint256 beforeRatio =
            trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this));
        assertTrue(_triggered(1.1e18, 1));
        account.setWeighted(1_000_000, 811_986, remaining);
        assertGt(
            trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this)), beforeRatio
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                AaveV3RatioCheck.BadAfterRatio.selector,
                (uint256(820_015e18) + 406_000) / 812_000,
                (uint256(820_000e18) + 405_993) / 811_986
            )
        );
        _check(1, 1.1e18);
    }

    function test_fractionalLtvKeepsLegacyThresholdAndBoost() public {
        account.setWeighted(10_000, 6250, 8000 * 10_000 + 5000);
        assertEq(
            trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this)), 1.28e18
        );
        assertFalse(_triggered(1.28e18, 0));
        assertTrue(_triggered(1.28001e18, 1));
        assertTrue(_triggered(1.2e18, 0));
        account.setWeighted(10_000, 8000, 8000 * 10_000 + 5000);
        assertEq(_check(0, 1.05e18), 1e18);
    }

    function test_preciseTargetBoundary() public {
        account.set(14_400, 10_000);
        assertTrue(_triggered(1.1e18, 1));
        account.setWeighted(15_625, 10_000, 125_000_000);
        assertEq(_check(1, 1.2e18), 1.25e18);
        account.setWeighted(15_625, 10_000, 125_005_000);
        vm.expectRevert(
            abi.encodeWithSelector(AaveV3RatioCheck.BadAfterRatio.selector, 1.08e18, 1.25005e18)
        );
        _check(1, 1.2e18);
    }

    function test_zeroCollateralWithDebt() public {
        account.set(0, 10_000);
        assertEq(trigger.getSafetyRatioWithLtvZeroFallback(address(account), address(this)), 1e18);
        assertTrue(_triggered(1.1e18, 1));
        vm.expectRevert(abi.encodeWithSelector(AaveV3RatioCheck.BadAfterRatio.selector, 0, 0));
        _check(1, 1.2e18);
    }

    function test_noDebtDoesNotTrigger() public {
        account.set(13_200, 0);
        assertFalse(_triggered(1.1e18, 1));
    }

    function test_boostKeepsFloor() public {
        account.set(16_000, 10_000);
        assertTrue(_triggered(1.1e18, 0));
        account.set(13_200, 10_000);
        assertEq(_check(0, 1.05e18), 1e18);
    }
}

contract AaveV3RepayRatioTest is RepayRatioTest {
    function setUp() public {
        _init(address(new AaveV3RatioTriggerHarness()), address(new AaveV3RatioCheckHarness()));
    }
}

contract SparkRepayRatioTest is RepayRatioTest {
    function setUp() public {
        _init(address(new SparkRatioTriggerHarness()), address(new SparkRatioCheckHarness()));
    }
}
