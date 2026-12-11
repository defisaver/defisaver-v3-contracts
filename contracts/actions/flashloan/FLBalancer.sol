// SPDX-License-Identifier: MIT
pragma solidity =0.8.24;

import { IFlashLoanRecipient } from "../../interfaces/protocols/balancer/IFlashLoanRecipient.sol";
import { IFlashLoans } from "../../interfaces/protocols/balancer/IFlashLoans.sol";
import { IFlashLoanBase } from "../../interfaces/flashloan/IFlashLoanBase.sol";
import { IFLParamGetter } from "../../interfaces/flashloan/IFLParamGetter.sol";

import { ActionBase } from "../ActionBase.sol";
import { ReentrancyGuard } from "../../_vendor/openzeppelin/ReentrancyGuard.sol";
import { TokenUtils } from "../../utils/token/TokenUtils.sol";
import { FLHelper } from "./helpers/FLHelper.sol";

/// @title FLBalancer
/// @notice Borrows tokens from the Balancer V2 vault, resumes the recipe, and repays the vault.
/// @dev RecipeExecutor calls this action directly. The vault callback resumes execution in the
/// wallet and supplies the first token's principal plus fee as the recipe's first return value.
/// Mainnet Liquity V1 close strategies use this action. Use FLAction for new strategies.
contract FLBalancer is ActionBase, ReentrancyGuard, IFlashLoanRecipient, IFlashLoanBase, FLHelper {
    using TokenUtils for address;

    /// @dev Only the configured Balancer vault may call receiveFlashLoan.
    error UntrustedLender();
    /// @dev The repayment must preserve this contract's balance before recipe execution.
    error WrongPaybackAmountError();

    /// @inheritdoc ActionBase
    function actionType() public pure override returns (uint8) {
        return uint8(ActionType.FL_ACTION);
    }

    /// @notice Intentionally performs no action; flash loans must execute as part of a recipe.
    /// @param _callData Unused.
    // solhint-disable-next-line no-empty-blocks
    function executeActionDirect(bytes memory _callData) public payable override { }

    /// @inheritdoc ActionBase
    /// @notice Initiates a Balancer V2 flash loan, optionally using a parameter getter.
    /// @dev A nonzero flParamGetterAddr replaces both tokens and amounts. The vault requires token
    /// addresses in strictly ascending order. This action ignores action parameter mappings.
    /// @param _callData ABI-encoded FlashLoanParams with recipeData encoding (Recipe, wallet).
    /// @return The first requested principal amount. RecipeExecutor ignores this return value.
    function executeAction(
        bytes memory _callData,
        bytes32[] memory,
        uint8[] memory,
        bytes32[] memory
    ) public payable override returns (bytes32) {
        FlashLoanParams memory params = parseInputs(_callData);

        if (params.flParamGetterAddr != address(0)) {
            (params.tokens, params.amounts,) = IFLParamGetter(params.flParamGetterAddr)
                .getFlashLoanParams(params.flParamGetterData);
        }

        _flBalancer(params);

        return bytes32(params.amounts[0]);
    }

    /*//////////////////////////////////////////////////////////////
                         FLASHLOAN INITIATION
    //////////////////////////////////////////////////////////////*/
    /// @notice Requests a flash loan from the vault with receiveFlashLoan as the callback.
    /// @param _flParams Resolved tokens, matching principal amounts, and encoded recipe data.
    function _flBalancer(FlashLoanParams memory _flParams) internal {
        IFlashLoans(VAULT_ADDR)
            .flashLoan(address(this), _flParams.tokens, _flParams.amounts, _flParams.recipeData);

        emit ActionEvent("FLBalancer", abi.encode(_flParams));
    }

    /*//////////////////////////////////////////////////////////////
                              CALLBACKS
    //////////////////////////////////////////////////////////////*/
    /// @notice Forwards the borrowed tokens to the wallet, runs the recipe, and repays the vault.
    /// @dev After forwarding each principal, records this contract's remaining token balance.
    /// The recipe must return exactly the principal plus fee for each token on top of that balance.
    /// @param _tokens Token addresses supplied by the vault in loan order.
    /// @param _amounts Principal borrowed for each token in _tokens.
    /// @param _feeAmounts Fee owed to the vault for each token in _tokens.
    /// @param _userData ABI-encoded (Recipe, wallet) supplied by RecipeExecutor.
    function receiveFlashLoan(
        address[] memory _tokens,
        uint256[] memory _amounts,
        uint256[] memory _feeAmounts,
        bytes memory _userData
    ) external override nonReentrant {
        if (msg.sender != VAULT_ADDR) revert UntrustedLender();

        (Recipe memory recipe, address wallet) = abi.decode(_userData, (Recipe, address));

        uint256[] memory balancesBeforeRecipe = new uint256[](_tokens.length);
        for (uint256 i = 0; i < _tokens.length; ++i) {
            _tokens[i].withdrawTokens(wallet, _amounts[i]);
            balancesBeforeRecipe[i] = _tokens[i].getBalance(address(this));
        }

        uint256 pipedRepaymentAmount = _amounts[0] + _feeAmounts[0];
        _executeRecipe(wallet, _getWalletType(wallet), recipe, pipedRepaymentAmount);

        for (uint256 i = 0; i < _tokens.length; ++i) {
            uint256 repaymentAmount = _amounts[i] + _feeAmounts[i];

            if (_tokens[i].getBalance(address(this)) != balancesBeforeRecipe[i] + repaymentAmount) {
                revert WrongPaybackAmountError();
            }

            _tokens[i].withdrawTokens(VAULT_ADDR, repaymentAmount);
        }
    }

    /*//////////////////////////////////////////////////////////////
                                HELPERS
    //////////////////////////////////////////////////////////////*/
    /// @notice Decodes the standalone flash loan parameters.
    /// @param _callData ABI-encoded FlashLoanParams.
    /// @return params Decoded token and amount arrays, getter configuration, and recipe data.
    function parseInputs(bytes memory _callData)
        public
        pure
        returns (FlashLoanParams memory params)
    {
        params = abi.decode(_callData, (FlashLoanParams));
    }
}
