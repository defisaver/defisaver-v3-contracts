// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { AaveV3StoreRatio } from "../../../contracts/actions/aaveV3/AaveV3StoreRatio.sol";
import { AaveV3RatioHelper } from "../../../contracts/actions/aaveV3/helpers/AaveV3RatioHelper.sol";

import { SmartWallet } from "../../utils/SmartWallet.sol";
import { AaveV3PositionCreator } from "../../utils/positions/AaveV3PositionCreator.sol";
import { AaveV3Encode } from "../../utils/encode/AaveV3Encode.sol";

contract TestAaveV3StoreRatio is AaveV3RatioHelper, AaveV3PositionCreator {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    AaveV3StoreRatio cut;

    /*//////////////////////////////////////////////////////////////////////////
                                    VARIABLES
    //////////////////////////////////////////////////////////////////////////*/
    SmartWallet wallet;
    address walletAddr;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");
        initTestPairs("AaveV3");

        wallet = new SmartWallet(bob);
        walletAddr = wallet.walletAddr();

        AaveV3PositionCreator.setUp();
        cut = new AaveV3StoreRatio();
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     TESTS
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_store_ratio() public {
        _test_storeRatio(walletAddr);
    }

    function test_should_store_ratio_for_wallet_when_user_is_zero_address() public {
        _test_storeRatio(address(0));
    }

    /// @dev Ratio is 0 for position without debt, and it must overwrite any previously stored value.
    function test_should_overwrite_stored_ratio_with_zero_when_no_debt() public {
        cut.tempStorage().setBytes32(AAVE_V3_RATIO_KEY, bytes32(uint256(1.5e18)));

        assertEq(_storeRatio(walletAddr), 0);
    }

    /// @dev Stored ratio must use the LTV-zero fallback, not the plain Aave safety ratio.
    ///      LTV-zero positions are pinned to the same fork block as TestAaveV3RatioHelper.
    function test_should_store_ltv_zero_fallback_ratio() public {
        if (!isMainnetSelected()) {
            vm.skip(true, "Test only supported on Mainnet");
        }
        forkFromEnv("AaveV3RatioHelper");
        cut = new AaveV3StoreRatio();

        address[2] memory users = [
            0x925713C121423e7BbF7045FF163BdBC0A298207a, // only LTV-zero collateral
            0xA223e4985BF908eD3f8caCFe964A3D7c8Fae4C3B // mixed collateral
        ];

        for (uint256 i = 0; i < users.length; ++i) {
            cut.executeAction(
                AaveV3Encode.storeRatio(DEFAULT_AAVE_MARKET, users[i]),
                new bytes32[](0),
                new uint8[](2),
                new bytes32[](0)
            );
            uint256 storedRatio = uint256(cut.tempStorage().getBytes32(AAVE_V3_RATIO_KEY));

            assertEq(
                storedRatio, cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_AAVE_MARKET, users[i])
            );
            assertGt(storedRatio, cut.getSafetyRatio(DEFAULT_AAVE_MARKET, users[i]));
        }
    }

    function _test_storeRatio(address _user) internal {
        for (uint256 i = 0; i < testPairs.length; ++i) {
            uint256 snapshotId = vm.snapshotState();

            // creates position for wallet, not for _user
            if (createAaveV3PositionOrSkip(i, wallet)) {
                uint256 storedRatio = _storeRatio(_user);

                assertEq(
                    storedRatio,
                    cut.getSafetyRatioWithLtvZeroFallback(DEFAULT_AAVE_MARKET, walletAddr)
                );
                assertGt(storedRatio, WAD);
            }

            vm.revertToState(snapshotId);
        }
    }

    function _storeRatio(address _user) internal returns (uint256) {
        wallet.execute(
            address(cut),
            executeActionCalldata(AaveV3Encode.storeRatio(DEFAULT_AAVE_MARKET, _user), false),
            0
        );

        return uint256(cut.tempStorage().getBytes32(AAVE_V3_RATIO_KEY));
    }
}
