// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { IERC20 } from "../../interfaces/token/IERC20.sol";
import { SafeERC20 } from "../../_vendor/openzeppelin/SafeERC20.sol";

/// @title Helper contract where we can retrieve the 2 wei of token to cover the fees
/// @dev Legacy faucet retained for production Aave V2 withdrawals.
/// New integrations should use FeeFaucet.
contract FLFeeFaucet {
    using SafeERC20 for IERC20;

    /// @notice Sends 2 wei to msg.sender
    /// @dev Anyone can call this method but it's not economically feasible to drain
    /// @param _tokenAddr Address of the token we want 2 wei
    function my2Wei(address _tokenAddr) public {
        IERC20(_tokenAddr).safeTransfer(msg.sender, 2);
    }
}
