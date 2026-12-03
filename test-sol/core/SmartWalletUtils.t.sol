// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { MockSmartWalletUtils } from "../../contracts/mocks/test/MockSmartWalletUtils.sol";
import { BaseTest } from "../utils/BaseTest.sol";
import { SmartWallet } from "../utils/SmartWallet.sol";
import { WalletType } from "../../contracts/utils/DFSTypes.sol";

contract TestCore_SmartWalletUtils is BaseTest {
    /*//////////////////////////////////////////////////////////////////////////
                               CONTRACT UNDER TEST
    //////////////////////////////////////////////////////////////////////////*/
    MockSmartWalletUtils cut;

    /*//////////////////////////////////////////////////////////////////////////
                                  SETUP FUNCTION
    //////////////////////////////////////////////////////////////////////////*/
    function setUp() public override {
        forkFromEnv("");
        cut = new MockSmartWalletUtils();
    }

    /*//////////////////////////////////////////////////////////////////////////
                                     TESTS
    //////////////////////////////////////////////////////////////////////////*/
    function test_should_create_DSProxy_wallet() public {
        skipIfAutomationNotSupportedOnSelectedNetwork();

        SmartWallet wallet = new SmartWallet(bob);
        address dsProxyAddress = wallet.createDSProxy();
        assertTrue(cut.isDSProxy(dsProxyAddress));
        assertFalse(cut.isDSAProxy(dsProxyAddress));
        assertFalse(cut.isSFProxy(dsProxyAddress));
    }

    function test_should_create_Safe_wallet() public {
        SmartWallet wallet = new SmartWallet(bob);
        address safeAddress = wallet.createSafe();
        assertFalse(cut.isDSProxy(safeAddress));
        assertFalse(cut.isDSAProxy(safeAddress));
        assertFalse(cut.isSFProxy(safeAddress));
    }

    function test_should_create_DSA_wallet() public {
        skipIfAutomationNotSupportedOnSelectedNetwork();

        SmartWallet wallet = new SmartWallet(bob);
        address dsaProxyWallet = wallet.createDSAProxy();
        assertFalse(cut.isDSProxy(dsaProxyWallet));
        assertTrue(cut.isDSAProxy(dsaProxyWallet));
        assertFalse(cut.isSFProxy(dsaProxyWallet));
    }

    function test_should_create_Summerfi_wallet() public {
        skipIfAutomationNotSupportedOnSelectedNetwork();

        SmartWallet wallet = new SmartWallet(bob);
        address sfProxyAddress = wallet.createSFProxy();
        assertFalse(cut.isDSProxy(sfProxyAddress));
        assertFalse(cut.isDSAProxy(sfProxyAddress));
        assertTrue(cut.isSFProxy(sfProxyAddress));
    }

    function test_should_return_false_for_zero_address() public view {
        assertFalse(cut.isDSProxy(address(0)));
        assertFalse(cut.isDSAProxy(address(0)));
        assertFalse(cut.isSFProxy(address(0)));
    }

    function test_should_return_false_for_eoa_address() public view {
        assertFalse(cut.isDSProxy(bob));
        assertFalse(cut.isDSAProxy(bob));
        assertFalse(cut.isSFProxy(bob));
    }

    function test_should_return_correct_wallet_type() public {
        skipIfAutomationNotSupportedOnSelectedNetwork();

        SmartWallet safeWallet = new SmartWallet(bob);
        address safeAddress = safeWallet.walletAddr();

        SmartWallet dsProxyWallet = new SmartWallet(alice);
        address dsProxyAddress = dsProxyWallet.createDSProxy();

        SmartWallet dsaProxyWallet = new SmartWallet(charlie);
        address dsaProxyAddress = dsaProxyWallet.createDSAProxy();

        SmartWallet sfProxyWallet = new SmartWallet(jane);
        address sfProxyAddress = sfProxyWallet.createSFProxy();

        assertTrue(cut.getWalletType(safeAddress) == WalletType.SAFE);
        assertTrue(cut.getWalletType(dsProxyAddress) == WalletType.DSPROXY);
        assertTrue(cut.getWalletType(dsaProxyAddress) == WalletType.DSAPROXY);
        assertTrue(cut.getWalletType(sfProxyAddress) == WalletType.SFPROXY);
    }

    function test_fetch_owner_or_wallet() public {
        SmartWallet safeWallet = new SmartWallet(bob);
        address safeAddress = safeWallet.walletAddr();

        SmartWallet dsProxyWallet = new SmartWallet(alice);
        assertTrue(cut.fetchOwnerOrWallet(safeAddress) == bob);

        if (isAutomationSupportedOnSelectedNetwork()) {
            address dsProxyAddress = dsProxyWallet.createDSProxy();
            assertTrue(cut.fetchOwnerOrWallet(dsProxyAddress) == alice);
        }
    }
}
