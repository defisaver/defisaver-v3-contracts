// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { IAaveV3Oracle } from "../../interfaces/protocols/aaveV3/IAaveV3Oracle.sol";
import {
    IPoolAddressesProvider
} from "../../interfaces/protocols/aaveV3/IPoolAddressesProvider.sol";
import { ActionBase } from "../ActionBase.sol";

/// @title Action to check that the current Aave V3 oracle price is inside the allowed range.
/// @notice The price of the base token in the quote token is calculated from the prices in the Aave oracle of the market.
/// @notice Reverts with PriceOutOfRange if the price is below the min price or above the max price, both bounds are inclusive.
/// @dev Returns the current price, scaled by 1e18.
contract AaveV3PriceRangeCheck is ActionBase {
    error PriceOutOfRange(uint256 currPrice, uint256 minPrice, uint256 maxPrice);

    /// @dev Expected subbed price scale.
    uint256 public constant PRICE_SCALE = 1e18;

    /// @param baseToken Token which is quoted.
    /// @param quoteToken Token in which the price is expressed.
    /// @param minPrice Min allowed price of base token in quote token, scaled by 1e18.
    /// @param maxPrice Max allowed price of base token in quote token, scaled by 1e18.
    /// @param market Address of the PoolAddressesProvider of the market whose oracle is used.
    struct Params {
        address baseToken;
        address quoteToken;
        uint256 minPrice;
        uint256 maxPrice;
        address market;
    }

    /// @inheritdoc ActionBase
    function executeAction(
        bytes memory _callData,
        bytes32[] memory _subData,
        uint8[] memory _paramMapping,
        bytes32[] memory _returnValues
    ) public payable virtual override returns (bytes32) {
        Params memory inputData = parseInputs(_callData);

        address baseToken =
            _parseParamAddr(inputData.baseToken, _paramMapping[0], _subData, _returnValues);
        address quoteToken =
            _parseParamAddr(inputData.quoteToken, _paramMapping[1], _subData, _returnValues);
        uint256 minPrice =
            _parseParamUint(inputData.minPrice, _paramMapping[2], _subData, _returnValues);
        uint256 maxPrice =
            _parseParamUint(inputData.maxPrice, _paramMapping[3], _subData, _returnValues);
        address market =
            _parseParamAddr(inputData.market, _paramMapping[4], _subData, _returnValues);

        uint256 currPrice = _getPrice(market, baseToken, quoteToken);

        if (currPrice < minPrice || currPrice > maxPrice) {
            revert PriceOutOfRange(currPrice, minPrice, maxPrice);
        }

        emit ActionEvent("AaveV3PriceRangeCheck", abi.encode(currPrice));
        return bytes32(currPrice);
    }

    /// @inheritdoc ActionBase
    // solhint-disable-next-line no-empty-blocks
    function executeActionDirect(bytes memory _callData) public payable override { }

    /// @inheritdoc ActionBase
    function actionType() public pure virtual override returns (uint8) {
        return uint8(ActionType.CHECK_ACTION);
    }

    function parseInputs(bytes memory _callData) public pure returns (Params memory inputData) {
        inputData = abi.decode(_callData, (Params));
    }

    /// @dev Calculated from the oracle prices of both tokens, rounded down.
    /// @param _market Address of the PoolAddressesProvider of the market whose oracle is used.
    /// @param _baseToken Token which is quoted.
    /// @param _quoteToken Token in which the price is expressed.
    /// @return Current price of the base token in quote token, scaled by 1e18.
    function _getPrice(address _market, address _baseToken, address _quoteToken)
        internal
        view
        returns (uint256)
    {
        address[] memory tokens = new address[](2);
        tokens[0] = _baseToken;
        tokens[1] = _quoteToken;
        address oracle = IPoolAddressesProvider(_market).getPriceOracle();
        uint256[] memory prices = IAaveV3Oracle(oracle).getAssetsPrices(tokens);

        return prices[0] * PRICE_SCALE / prices[1];
    }
}
