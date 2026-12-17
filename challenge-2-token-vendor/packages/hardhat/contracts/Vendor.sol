// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;
import "@openzeppelin/contracts/access/Ownable.sol";
import "./YourToken.sol";
contract Vendor is Ownable {
    error InvalidEthAmount();
    error InsufficientVendorTokenBalance(uint256 available, uint256 required);
    error InvalidTokenAmount();
    error InsufficientVendorEthBalance(uint256 available, uint256 required);
    error EthTransferFailed(address to, uint256 amount);
    YourToken public immutable yourToken;
    uint256 public constant tokensPerEth = 100;
    event BuyTokens(address indexed buyer, uint256 amountOfETH, uint256 amountOfTokens);
    event SellTokens(address indexed seller, uint256 amountOfTokens, uint256 amountOfETH);
    constructor(address tokenAddress) Ownable(msg.sender) { yourToken = YourToken(tokenAddress); }
    function buyTokens() external payable {
        if (msg.value == 0) revert InvalidEthAmount();
        uint256 amount = msg.value * tokensPerEth;
        uint256 available = yourToken.balanceOf(address(this));
        if (available < amount) revert InsufficientVendorTokenBalance(available, amount);
        require(yourToken.transfer(msg.sender, amount));
        emit BuyTokens(msg.sender, msg.value, amount);
    }
    function withdraw() public onlyOwner { _send(owner(), address(this).balance); }
    function sellTokens(uint256 amount) public {
        if (amount == 0) revert InvalidTokenAmount();
        uint256 ethAmount = amount / tokensPerEth;
        uint256 available = address(this).balance;
        if (available < ethAmount) revert InsufficientVendorEthBalance(available, ethAmount);
        require(yourToken.transferFrom(msg.sender, address(this), amount));
        _send(msg.sender, ethAmount);
        emit SellTokens(msg.sender, amount, ethAmount);
    }
    function _send(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert EthTransferFailed(to, amount);
    }
}
