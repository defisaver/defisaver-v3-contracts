// SPDX-License-Identifier: MIT
pragma solidity =0.8.24;

import { IFlashLoanBase } from "../../interfaces/flashloan/IFlashLoanBase.sol";
import { IERC3156FlashLender } from "../../interfaces/flashloan/IERC3156FlashLender.sol";
import { IERC3156FlashBorrower } from "../../interfaces/flashloan/IERC3156FlashBorrower.sol";
import { IFLParamGetter } from "../../interfaces/flashloan/IFLParamGetter.sol";

import { ActionBase } from "../ActionBase.sol";
import { ReentrancyGuard } from "../../_vendor/openzeppelin/ReentrancyGuard.sol";
import { TokenUtils } from "../../utils/token/TokenUtils.sol";
import { FLHelper } from "./helpers/FLHelper.sol";

/// @title FLMaker
/// @notice Borrows DAI from Maker, resumes the recipe, and approves lender repayment.
/// @dev RecipeExecutor calls this action directly. Maker calls onFlashLoan, which forwards the
/// borrowed DAI to the wallet and resumes the recipe with the DAI principal plus Maker's fee.
/// Mainnet Maker close strategies use this action. Use FLAction for new strategies.
contract FLMaker is ActionBase, ReentrancyGuard, IERC3156FlashBorrower, IFlashLoanBase, FLHelper {
    using TokenUtils for address;

    /// @dev The callback caller is not the configured lender.
    error UntrustedLender();
    /// @dev The callback initiator is not this contract.
    error UntrustedInitiator();
    /// @dev The repayment must preserve this contract's balance before recipe execution.
    error WrongPaybackAmountError();

    bytes32 public constant CALLBACK_SUCCESS = keccak256("ERC3156FlashBorrower.onFlashLoan");

    /// @inheritdoc ActionBase
    function actionType() public pure override returns (uint8) {
        return uint8(ActionType.FL_ACTION);
    }

    /// @notice Intentionally performs no action; flash loans must execute as part of a recipe.
    /// @param _callData Unused.
    // solhint-disable-next-line no-empty-blocks
    function executeActionDirect(bytes memory _callData) public payable override { }

    /// @inheritdoc ActionBase
    /// @notice Initiates a Maker DAI flash loan, optionally using a parameter getter.
    /// @dev Action parameter mappings are ignored. recipeData must encode (Recipe, wallet).
    /// Only amounts[0] is used; a nonzero flParamGetterAddr replaces it with the getter's first amount.
    /// The borrowed token is always DAI; tokens, modes, and onBehalfOf are unused.
    /// @param _callData ABI-encoded FlashLoanParams.
    /// @return The requested DAI principal; RecipeExecutor ignores this return value.
    function executeAction(
        bytes memory _callData,
        bytes32[] memory,
        uint8[] memory,
        bytes32[] memory
    ) public payable override returns (bytes32) {
        FlashLoanParams memory params = parseInputs(_callData);

        if (params.flParamGetterAddr != address(0)) {
            (, uint256[] memory amounts,) = IFLParamGetter(params.flParamGetterAddr)
                .getFlashLoanParams(params.flParamGetterData);

            params.amounts[0] = amounts[0];
        }

        _flMaker(params.amounts[0], params.recipeData);

        return bytes32(params.amounts[0]);
    }

    /*//////////////////////////////////////////////////////////////
                         FLASHLOAN INITIATION
    //////////////////////////////////////////////////////////////*/
    /// @notice Requests a DAI flash loan with onFlashLoan as the callback.
    /// @param _amount DAI principal amount.
    /// @param _recipeData ABI-encoded (Recipe, wallet).
    function _flMaker(uint256 _amount, bytes memory _recipeData) internal {
        IERC3156FlashLender(DSS_FLASH_ADDR)
            .flashLoan(IERC3156FlashBorrower(address(this)), DAI_ADDR, _amount, _recipeData);

        emit ActionEvent("FLMaker", abi.encode(_amount));
    }

    /*//////////////////////////////////////////////////////////////
                              CALLBACKS
    //////////////////////////////////////////////////////////////*/
    /// @notice Resumes the recipe through its wallet and approves Maker to collect repayment.
    /// @dev Requires the configured lender as caller and this contract as initiator. The principal
    /// plus fee is piped to subsequent actions; repayment must preserve the balance after forwarding.
    /// @param _initiator Address that requested the flash loan.
    /// @param _token Borrowed token address (DAI for Maker loans).
    /// @param _amount Principal amount.
    /// @param _fee Lender fee.
    /// @param _data ABI-encoded (Recipe, wallet).
    /// @return The ERC-3156 callback acknowledgement hash.
    function onFlashLoan(
        address _initiator,
        address _token,
        uint256 _amount,
        uint256 _fee,
        bytes calldata _data
    ) external override nonReentrant returns (bytes32) {
        if (msg.sender != DSS_FLASH_ADDR) revert UntrustedLender();
        if (_initiator != address(this)) revert UntrustedInitiator();

        (Recipe memory recipe, address wallet) = abi.decode(_data, (Recipe, address));
        _token.withdrawTokens(wallet, _amount);
        uint256 balanceBeforeRecipe = _token.getBalance(address(this));

        uint256 repaymentAmount = _amount + _fee;

        _executeRecipe(wallet, _getWalletType(wallet), recipe, repaymentAmount);

        if (_token.getBalance(address(this)) != repaymentAmount + balanceBeforeRecipe) {
            revert WrongPaybackAmountError();
        }

        _token.approveToken(DSS_FLASH_ADDR, repaymentAmount);
        return CALLBACK_SUCCESS;
    }

    /*//////////////////////////////////////////////////////////////
                                HELPERS
    //////////////////////////////////////////////////////////////*/
    /// @notice Decodes the standalone flashloan action parameters.
    /// @param _callData ABI-encoded FlashLoanParams.
    /// @return params Decoded parameters, including the optional getter and recipe data.
    function parseInputs(bytes memory _callData)
        public
        pure
        returns (FlashLoanParams memory params)
    {
        params = abi.decode(_callData, (FlashLoanParams));
    }
}
