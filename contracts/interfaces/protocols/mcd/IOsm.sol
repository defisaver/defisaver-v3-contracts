// SPDX-License-Identifier: MIT

pragma solidity =0.8.24;

interface IOsm {
    function bud(address) external view returns (uint256);
    function peep() external view returns (bytes32, bool);
}

interface IOsmMom {
    function osms(bytes32) external view returns (address);
}
