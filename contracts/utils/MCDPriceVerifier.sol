// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { IManager } from "../interfaces/protocols/mcd/IManager.sol";
import { IOsm, IOsmMom } from "../interfaces/protocols/mcd/IOsm.sol";
import { IMCDPriceVerifier } from "../interfaces/utils/IMCDPriceVerifier.sol";
import { LegacyAdminAuth } from "../auth/LegacyAdminAuth.sol";

/// @notice Verifies the next collateral price for McdRatioTrigger.
contract MCDPriceVerifier is LegacyAdminAuth, IMCDPriceVerifier {
    IOsmMom public osmMom = IOsmMom(0x76416A4d5190d071bfed309861527431304aA14f);
    IManager public manager = IManager(0x5ef30b9986345249bc32d8928B7ee64DE9435E39);

    mapping(address => bool) public authorized;

    function verifyVaultNextPrice(uint256 _nextPrice, uint256 _cdpId)
        public
        view
        override
        returns (bool)
    {
        require(authorized[msg.sender]);

        bytes32 ilk = manager.ilks(_cdpId);

        return verifyNextPrice(_nextPrice, ilk);
    }

    function verifyNextPrice(uint256 _nextPrice, bytes32 _ilk) public view override returns (bool) {
        require(authorized[msg.sender]);

        address osmAddress = osmMom.osms(_ilk);

        uint256 whitelisted = IOsm(osmAddress).bud(address(this));
        // If contract doesn't have access return true
        if (whitelisted != 1) return true;

        (bytes32 price, bool has) = IOsm(osmAddress).peep();

        return has ? uint256(price) == _nextPrice : false;
    }

    function setAuthorized(address _address, bool _allowed) public override onlyOwner {
        authorized[_address] = _allowed;
    }
}
