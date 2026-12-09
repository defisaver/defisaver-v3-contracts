// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

import { ActionBase } from "../ActionBase.sol";
import { DFSIds } from "../../utils/DFSIds.sol";
import { IStrategyAmountStorage } from "../../interfaces/core/IStrategyAmountStorage.sol";

contract AaveV3AmountBasedCheck is ActionBase {
    struct Params {
        address token;
        uint256 currentAmount;
        uint256 targetAmount;
        uint256 subId;
        bool isLastExecution;
    }

    /// @inheritdoc ActionBase
    function executeAction(
        bytes memory _callData,
        bytes32[] memory _subData,
        uint8[] memory _paramMapping,
        bytes32[] memory _returnValues
    ) public payable virtual override returns (bytes32) {
        Params memory inputData = parseInputs(_callData);

        address token = _parseParamAddr(inputData.token, _paramMapping[0], _subData, _returnValues);
        uint256 currentAmount =
            _parseParamUint(inputData.currentAmount, _paramMapping[1], _subData, _returnValues);
        uint256 targetAmount =
            _parseParamUint(inputData.targetAmount, _paramMapping[2], _subData, _returnValues);
        uint256 subId = _parseParamUint(inputData.subId, _paramMapping[3], _subData, _returnValues);
        bool isLastExecution = _parseParamUint(
            inputData.isLastExecution ? 1 : 0, _paramMapping[4], _subData, _returnValues
        ) == 1;

        IStrategyAmountStorage amountStorage =
            IStrategyAmountStorage(registry.getAddr(DFSIds.STRATEGY_AMOUNT_STORAGE));

        // TODO -> might add more checks here
        uint256 totalExecutedAmount = amountStorage.setAmountState(
            subId, token, currentAmount, targetAmount, isLastExecution
        );

        emit ActionEvent("AaveV3AmountBasedCheck", abi.encode(totalExecutedAmount));
        return bytes32(totalExecutedAmount);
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
}
