// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    MorphoBlueSupplyCollateral
} from "../../../contracts/actions/morpho-blue/MorphoBlueSupplyCollateral.sol";
import { MorphoBlueBorrow } from "../../../contracts/actions/morpho-blue/MorphoBlueBorrow.sol";
import { MorphoBluePayback } from "../../../contracts/actions/morpho-blue/MorphoBluePayback.sol";
import { MarketParams } from "../../../contracts/interfaces/protocols/morpho-blue/IMorphoBlue.sol";
import {
    ErrorsLib,
    MarketParamsLib,
    MorphoLib,
    SharesMathLib
} from "../../../contracts/actions/morpho-blue/helpers/MorphoBlueLib.sol";

import { BaseTest } from "../../utils/BaseTest.sol";
import { ActionsUtils } from "../../utils/ActionsUtils.sol";
import { SmartWallet } from "../../utils/SmartWallet.sol";
import { MorphoBlueTestHelper } from "../../utils/morphoBlue/MorphoBlueTestHelper.sol";

contract TestMorphoBluePayback is BaseTest, ActionsUtils, MorphoBlueTestHelper {
    using MarketParamsLib for MarketParams;

    event ActionEvent(string indexed logName, bytes data);

    /*//////////////////////////////////////////////////////////////////////////
                                CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    MorphoBluePayback cut;

    /*//////////////////////////////////////////////////////////////////////////
                                    VARIABLES
    //////////////////////////////////////////////////////////////////////////*/
    MorphoBlueSupplyCollateral supplyAction;
    MorphoBlueBorrow borrowAction;
    SmartWallet wallet;
    address walletAddr;
    address sender;

    uint256 internal constant COLL_USD = 100_000;
    uint256 internal constant DEBT_USD = 40_000;

    MarketParams market;

    /*//////////////////////////////////////////////////////////////////////////
                                   SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("MorphoBluePayback");

        wallet = new SmartWallet(bob);
        sender = wallet.owner();
        walletAddr = wallet.walletAddr();

        cut = new MorphoBluePayback();
        supplyAction = new MorphoBlueSupplyCollateral();
        borrowAction = new MorphoBlueBorrow();

        market = getMarketForChain();
    }

    /*//////////////////////////////////////////////////////////////////////////
                                      TESTS
    //////////////////////////////////////////////////////////////////////////*/

    /// @notice Passing exact `currentDebt` must route through share-based full repayment rather
    ///         than asset-based repayment (which underflows `borrowShares` when `toAssetsUp`
    ///         rounding causes `toSharesDown(currentDebt) > borrowShares`).
    function test_should_payback_exact_current_debt_direct() public {
        _createPosition();
        vm.warp(block.timestamp + 1 days);

        (uint256 currentDebt, uint256 borrowSharesBefore) = getCurrentDebt(market, walletAddr);
        _assertExactDebtWouldUnderflowAssetRepay(currentDebt, borrowSharesBefore);

        giveTokenAndApproveAsSender(sender, market.loanToken, walletAddr, currentDebt);
        uint256 senderBalanceBefore = balanceOf(market.loanToken, sender);

        wallet.execute(address(cut), _paybackCalldata(currentDebt, sender, address(0), true), 0);

        assertEq(MorphoLib.borrowShares(morphoBlue, market.id(), walletAddr), 0);
        assertEq(balanceOf(market.loanToken, sender), senderBalanceBefore - currentDebt);
        assertEq(balanceOf(market.loanToken, walletAddr), 0);
    }

    function test_should_payback_exact_current_debt_via_executeAction() public {
        _createPosition();
        vm.warp(block.timestamp + 1 days);

        (uint256 currentDebt, uint256 borrowSharesBefore) = getCurrentDebt(market, walletAddr);
        _assertExactDebtWouldUnderflowAssetRepay(currentDebt, borrowSharesBefore);

        give(market.loanToken, walletAddr, currentDebt);

        vm.expectEmit(true, false, false, true, walletAddr);
        emit ActionEvent(
            "MorphoBluePayback",
            abi.encode(
                MorphoBluePayback.Params({
                    marketParams: market,
                    paybackAmount: currentDebt,
                    from: walletAddr,
                    onBehalf: walletAddr
                })
            )
        );
        wallet.execute(
            address(cut), _paybackCalldata(currentDebt, walletAddr, walletAddr, false), 0
        );

        assertEq(MorphoLib.borrowShares(morphoBlue, market.id(), walletAddr), 0);
        assertEq(balanceOf(market.loanToken, walletAddr), 0);
    }

    function test_should_payback_exact_current_debt_on_behalf_of_other_borrower() public {
        _createPosition();
        vm.warp(block.timestamp + 1 days);

        (uint256 currentDebt, uint256 borrowSharesBefore) = getCurrentDebt(market, walletAddr);
        _assertExactDebtWouldUnderflowAssetRepay(currentDebt, borrowSharesBefore);

        SmartWallet repayerWallet = new SmartWallet(alice);
        address repayerWalletAddr = repayerWallet.walletAddr();
        give(market.loanToken, repayerWalletAddr, currentDebt);

        repayerWallet.execute(
            address(cut), _paybackCalldata(currentDebt, repayerWalletAddr, walletAddr, false), 0
        );

        assertEq(MorphoLib.borrowShares(morphoBlue, market.id(), walletAddr), 0);
        assertEq(balanceOf(market.loanToken, repayerWalletAddr), 0);
    }

    function test_should_payback_more_than_current_debt() public {
        _createPosition();
        vm.warp(block.timestamp + 1 days);

        (uint256 currentDebt,) = getCurrentDebt(market, walletAddr);
        uint256 excessAmount = currentDebt + 1;

        giveTokenAndApproveAsSender(sender, market.loanToken, walletAddr, excessAmount);
        uint256 senderBalanceBefore = balanceOf(market.loanToken, sender);

        wallet.execute(address(cut), _paybackCalldata(excessAmount, sender, address(0), true), 0);

        assertEq(MorphoLib.borrowShares(morphoBlue, market.id(), walletAddr), 0);
        assertEq(balanceOf(market.loanToken, sender), senderBalanceBefore - currentDebt);
        assertEq(balanceOf(market.loanToken, walletAddr), 0);
    }

    function test_should_payback_max_uint256() public {
        _createPosition();
        vm.warp(block.timestamp + 1 days);

        (uint256 currentDebt,) = getCurrentDebt(market, walletAddr);

        giveTokenAndApproveAsSender(sender, market.loanToken, walletAddr, currentDebt);
        uint256 senderBalanceBefore = balanceOf(market.loanToken, sender);

        wallet.execute(
            address(cut), _paybackCalldata(type(uint256).max, sender, address(0), false), 0
        );

        assertEq(MorphoLib.borrowShares(morphoBlue, market.id(), walletAddr), 0);
        assertEq(balanceOf(market.loanToken, sender), senderBalanceBefore - currentDebt);
        assertEq(balanceOf(market.loanToken, walletAddr), 0);
    }

    function test_should_payback_partial_debt() public {
        _createPosition();
        vm.warp(block.timestamp + 1 days);

        (uint256 currentDebt, uint256 borrowSharesBefore) = getCurrentDebt(market, walletAddr);
        uint256 partialAmount = currentDebt / 2;

        giveTokenAndApproveAsSender(sender, market.loanToken, walletAddr, partialAmount);
        uint256 senderBalanceBefore = balanceOf(market.loanToken, sender);

        wallet.execute(address(cut), _paybackCalldata(partialAmount, sender, address(0), true), 0);

        uint256 borrowSharesAfter = MorphoLib.borrowShares(morphoBlue, market.id(), walletAddr);
        assertGt(borrowSharesAfter, 0);
        assertLt(borrowSharesAfter, borrowSharesBefore);
        assertEq(balanceOf(market.loanToken, sender), senderBalanceBefore - partialAmount);
        assertEq(balanceOf(market.loanToken, walletAddr), 0);
    }

    function test_should_revert_when_zero_debt_and_zero_payback_amount() public {
        (uint256 currentDebt, uint256 borrowShares) = getCurrentDebt(market, walletAddr);
        assertEq(currentDebt, 0);
        assertEq(borrowShares, 0);

        bytes memory paramsCalldata = _encodePayback(0, sender, walletAddr);

        vm.expectRevert(bytes(ErrorsLib.INCONSISTENT_INPUT));
        cut.executeActionDirect(paramsCalldata);
    }

    function test_should_revert_when_zero_debt_and_nonzero_payback_amount() public {
        (uint256 currentDebt, uint256 borrowShares) = getCurrentDebt(market, walletAddr);
        assertEq(currentDebt, 0);
        assertEq(borrowShares, 0);

        bytes memory paramsCalldata = _encodePayback(1, sender, walletAddr);

        vm.expectRevert(bytes(ErrorsLib.INCONSISTENT_INPUT));
        cut.executeActionDirect(paramsCalldata);
    }

    function test_should_revert_when_nonzero_debt_and_zero_payback_amount() public {
        _createPosition();

        bytes memory paramsCalldata = _encodePayback(0, sender, walletAddr);

        vm.expectRevert(bytes(ErrorsLib.INCONSISTENT_INPUT));
        cut.executeActionDirect(paramsCalldata);
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     HELPERS
    //////////////////////////////////////////////////////////////////////////*/

    function _createPosition() internal {
        supplyMarketLiquidity(market, DEBT_USD * 2);

        uint256 collAmount = amountInUSDPrice(market.collateralToken, COLL_USD);
        give(market.collateralToken, walletAddr, collAmount);
        wallet.execute(
            address(supplyAction),
            executeActionCalldata(
                abi.encode(
                    MorphoBlueSupplyCollateral.Params({
                        marketParams: market,
                        supplyAmount: collAmount,
                        from: walletAddr,
                        onBehalf: address(0)
                    })
                ),
                true
            ),
            0
        );

        uint256 borrowAmount = amountInUSDPrice(market.loanToken, DEBT_USD);
        wallet.execute(
            address(borrowAction),
            executeActionCalldata(
                abi.encode(
                    MorphoBlueBorrow.Params({
                        marketParams: market,
                        borrowAmount: borrowAmount,
                        onBehalf: address(0),
                        to: address(0xBEEF)
                    })
                ),
                true
            ),
            0
        );
    }

    function _assertExactDebtWouldUnderflowAssetRepay(uint256 _currentDebt, uint256 _borrowShares)
        internal
        view
    {
        uint256 totalBorrowAssets = MorphoLib.totalBorrowAssets(morphoBlue, market.id());
        uint256 totalBorrowShares = MorphoLib.totalBorrowShares(morphoBlue, market.id());
        uint256 sharesFromAssets =
            SharesMathLib.toSharesDown(_currentDebt, totalBorrowAssets, totalBorrowShares);

        assertGt(
            sharesFromAssets, _borrowShares, "Expected toSharesDown(currentDebt) > borrowShares"
        );
    }

    function _encodePayback(uint256 _paybackAmount, address _from, address _onBehalf)
        internal
        view
        returns (bytes memory)
    {
        return abi.encode(
            MorphoBluePayback.Params({
                marketParams: market,
                paybackAmount: _paybackAmount,
                from: _from,
                onBehalf: _onBehalf
            })
        );
    }

    function _paybackCalldata(
        uint256 _paybackAmount,
        address _from,
        address _onBehalf,
        bool _isDirect
    ) internal view returns (bytes memory) {
        return executeActionCalldata(_encodePayback(_paybackAmount, _from, _onBehalf), _isDirect);
    }
}
