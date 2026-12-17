// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "./DEX.sol";

/// @notice Adds user-specified output bounds and deadlines to the challenge DEX.
/// @dev Legacy entrypoints remain available for compatibility; the extended UI uses these guarded entrypoints.
contract ProtectedDEX is DEX {
    error DeadlineExpired(uint256 deadline, uint256 currentTimestamp);
    error InsufficientOutput(uint256 minimum, uint256 actual);
    error ZeroMinimumOutput();

    event ProtectedSwap(
        address indexed trader,
        bool ethToTokenDirection,
        uint256 inputAmount,
        uint256 outputAmount,
        uint256 minimumOutput,
        uint256 deadline
    );

    constructor(address tokenAddress) DEX(tokenAddress) {}

    modifier validOrder(uint256 minimumOutput, uint256 deadline) {
        if (block.timestamp > deadline) revert DeadlineExpired(deadline, block.timestamp);
        if (minimumOutput == 0) revert ZeroMinimumOutput();
        _;
    }

    function quoteEthToToken(uint256 ethInput) external view returns (uint256) {
        return price(ethInput, address(this).balance, token.balanceOf(address(this)));
    }

    function quoteTokenToEth(uint256 tokenInput) external view returns (uint256) {
        return price(tokenInput, token.balanceOf(address(this)), address(this).balance);
    }

    function ethToTokenProtected(
        uint256 minimumOutput,
        uint256 deadline
    ) external payable validOrder(minimumOutput, deadline) returns (uint256 output) {
        output = ethToToken();
        // A failed bound reverts the entire swap, including transfers and events.
        if (output < minimumOutput) revert InsufficientOutput(minimumOutput, output);
        emit ProtectedSwap(msg.sender, true, msg.value, output, minimumOutput, deadline);
    }

    function tokenToEthProtected(
        uint256 tokenInput,
        uint256 minimumOutput,
        uint256 deadline
    ) external validOrder(minimumOutput, deadline) returns (uint256 output) {
        output = tokenToEth(tokenInput);
        if (output < minimumOutput) revert InsufficientOutput(minimumOutput, output);
        emit ProtectedSwap(msg.sender, false, tokenInput, output, minimumOutput, deadline);
    }
}
