// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import {
    AaveV3PriceRangeCheck
} from "../../../contracts/actions/checkers/AaveV3PriceRangeCheck.sol";
import { IAaveV3Oracle } from "../../../contracts/interfaces/protocols/aaveV3/IAaveV3Oracle.sol";
import {
    IPoolAddressesProvider
} from "../../../contracts/interfaces/protocols/aaveV3/IPoolAddressesProvider.sol";

import { AaveV3TestHelper } from "../../utils/aaveV3/AaveV3TestHelper.sol";
import { ExecuteActionsBase } from "../../utils/executeActions/ExecuteActionsBase.sol";
import { AaveV3Encode } from "../../utils/encode/AaveV3Encode.sol";

contract TestAaveV3PriceRangeCheck is AaveV3TestHelper, ExecuteActionsBase {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    AaveV3PriceRangeCheck cut;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");
        initTestPairs("AaveV3");

        cut = new AaveV3PriceRangeCheck();
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     TESTS
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_pass_when_price_is_inside_range() public {
        // Price is 100%. Range [50, 200].
        _baseTest(50, 200, false);
    }

    function test_should_pass_when_price_is_equal_to_min_and_max() public {
        // Price is 100%. Range [100, 100].
        _baseTest(100, 100, false);
    }

    function test_should_revert_when_price_is_below_min() public {
        // Price is 100%. Range [110, 200].
        _baseTest(110, 200, true);
    }

    function test_should_revert_when_price_is_above_max() public {
        // Price is 100%. Range [50, 90].
        _baseTest(50, 90, true);
    }

    /// @param _minPricePct Min price as percentage of the current price.
    /// @param _maxPricePct Max price as percentage of the current price.
    function _baseTest(uint256 _minPricePct, uint256 _maxPricePct, bool _expectRevert) internal {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            address baseToken = testPairs[i].supplyAsset;
            address quoteToken = testPairs[i].borrowAsset;

            uint256 currentPrice = _getPrice(baseToken, quoteToken);
            uint256 minPrice = currentPrice * _minPricePct / 100;
            uint256 maxPrice = currentPrice * _maxPricePct / 100;

            bytes memory paramsCalldata = AaveV3Encode.priceRangeCheck(
                baseToken, quoteToken, minPrice, maxPrice, DEFAULT_AAVE_MARKET
            );

            if (_expectRevert) {
                vm.expectRevert(
                    abi.encodeWithSelector(
                        AaveV3PriceRangeCheck.PriceOutOfRange.selector,
                        currentPrice,
                        minPrice,
                        maxPrice
                    )
                );
                cut.executeAction(paramsCalldata, subData, paramMapping, returnValues);
            } else {
                bytes32 returnedPrice =
                    cut.executeAction(paramsCalldata, subData, paramMapping, returnValues);
                assertEq(uint256(returnedPrice), currentPrice);
            }
        }
    }

    /// @dev Price of the base token in the quote token, scaled by 1e18.
    function _getPrice(address _baseToken, address _quoteToken) internal view returns (uint256) {
        address[] memory tokens = new address[](2);
        tokens[0] = _baseToken;
        tokens[1] = _quoteToken;

        address oracle = IPoolAddressesProvider(DEFAULT_AAVE_MARKET).getPriceOracle();
        uint256[] memory prices = IAaveV3Oracle(oracle).getAssetsPrices(tokens);

        return prices[0] * 1e18 / prices[1];
    }
}
