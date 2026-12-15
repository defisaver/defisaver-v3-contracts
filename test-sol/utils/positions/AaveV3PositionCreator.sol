// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { CommonPositionCreator } from "./CommonPositionCreator.sol";

import { AaveV3ExecuteActions } from "../../utils/executeActions/AaveV3ExecuteActions.sol";
import { AaveV3Supply } from "../../../contracts/actions/aaveV3/AaveV3Supply.sol";
import { AaveV3Borrow } from "../../../contracts/actions/aaveV3/AaveV3Borrow.sol";
import { AaveV3TestHelper } from "../aaveV3/AaveV3TestHelper.sol";

import { IL2PoolV3 } from "../../../contracts/interfaces/protocols/aaveV3/IL2PoolV3.sol";
import {
    IAaveProtocolDataProvider
} from "../../../contracts/interfaces/protocols/aaveV3/IAaveProtocolDataProvider.sol";
import { DataTypes } from "../../../contracts/interfaces/protocols/aaveV3/DataTypes.sol";

import { SmartWallet } from "../SmartWallet.sol";
import { console2 } from "forge-std/console2.sol";

/// @notice Contract for creating position on AaveV3 with default values for some common parameters
/// @dev If more complex setup is needed, use AaveV3ExecuteActions directly
contract AaveV3PositionCreator is AaveV3ExecuteActions, AaveV3TestHelper, CommonPositionCreator {
    IL2PoolV3 pool;
    IAaveProtocolDataProvider dataProvider;

    function setUp() public virtual override {
        pool = getLendingPool(DEFAULT_AAVE_MARKET);
        dataProvider = getDataProvider(DEFAULT_AAVE_MARKET);
    }

    /// @dev 100k coll / 40k debt position for the given test pair.
    function defaultAaveV3PositionParams(uint256 _pairIdx)
        internal
        returns (PositionParams memory)
    {
        return PositionParams({
            collAddr: testPairs[_pairIdx].supplyAsset,
            collAmount: amountInUSDPrice(testPairs[_pairIdx].supplyAsset, 100_000),
            debtAddr: testPairs[_pairIdx].borrowAsset,
            debtAmount: amountInUSDPrice(testPairs[_pairIdx].borrowAsset, 40_000)
        });
    }

    /// @dev Opens the default position for the given test pair.
    ///      Returns false (and logs) when the pair can't be used on the selected network.
    function createAaveV3PositionOrSkip(uint256 _pairIdx, SmartWallet _wallet)
        internal
        returns (bool)
    {
        PositionParams memory params = defaultAaveV3PositionParams(_pairIdx);

        if (!isValidSupply(DEFAULT_AAVE_MARKET, params.collAddr, params.collAmount)) {
            console2.log("[AaveV3PositionCreator] Can't supply asset. Skipping pair...");
            return false;
        }
        if (!isValidBorrow(DEFAULT_AAVE_MARKET, params.debtAddr, params.debtAmount)) {
            console2.log("[AaveV3PositionCreator] Can't borrow asset. Skipping pair...");
            return false;
        }

        createAaveV3Position(params, _wallet);
        return true;
    }

    function createAaveV3Position(PositionParams memory _params, SmartWallet _wallet) public {
        DataTypes.ReserveData memory supplyData = pool.getReserveData(_params.collAddr);
        DataTypes.ReserveData memory borrowData = pool.getReserveData(_params.debtAddr);

        AaveV3Supply.Params memory supplyParams = AaveV3Supply.Params({
            amount: _params.collAmount,
            from: _wallet.owner(),
            assetId: supplyData.id,
            enableAsColl: true,
            useDefaultMarket: true,
            useOnBehalf: false,
            market: address(0),
            onBehalf: address(0)
        });
        AaveV3Borrow.Params memory borrowParams = AaveV3Borrow.Params({
            amount: _params.debtAmount,
            to: _wallet.owner(),
            rateMode: uint8(DataTypes.InterestRateMode.VARIABLE),
            assetId: borrowData.id,
            useDefaultMarket: true,
            useOnBehalf: false,
            market: address(0),
            onBehalf: address(0)
        });

        executeAaveV3Supply(
            supplyParams, _params.collAddr, _wallet, false, address(new AaveV3Supply())
        );
        executeAaveV3Borrow(borrowParams, _wallet, false, address(new AaveV3Borrow()));
    }
}
