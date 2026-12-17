// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
contract DEX {
    error DexAlreadyInitialized();
    error InvalidEthAmount();
    error InvalidTokenAmount();
    error InsufficientLiquidity();
    error TransferFailed();
    error ReentrantCall();
    IERC20 public immutable token;
    uint256 public totalLiquidity;
    mapping(address => uint256) public liquidity;
    bool private entered;
    event EthToTokenSwap(address swapper, uint256 tokenOutput, uint256 ethInput);
    event TokenToEthSwap(address swapper, uint256 tokensInput, uint256 ethOutput);
    event LiquidityProvided(address provider, uint256 liquidityMinted, uint256 ethInput, uint256 tokenInput);
    event LiquidityRemoved(address provider, uint256 liquidityAmount, uint256 tokenOutput, uint256 ethOutput);
    modifier nonReentrant() { if (entered) revert ReentrantCall(); entered = true; _; entered = false; }
    constructor(address tokenAddr) { token = IERC20(tokenAddr); }
    function init(uint256 tokens) public payable nonReentrant returns (uint256 initialLiquidity) {
        if (totalLiquidity != 0) revert DexAlreadyInitialized();
        if (msg.value == 0) revert InvalidEthAmount();
        if (tokens == 0) revert InvalidTokenAmount();
        initialLiquidity = msg.value;
        totalLiquidity = initialLiquidity;
        liquidity[msg.sender] = initialLiquidity;
        if (!token.transferFrom(msg.sender,address(this),tokens)) revert TransferFailed();
    }
    function price(uint256 xInput,uint256 xReserves,uint256 yReserves) public pure returns(uint256) {
        return xInput * 997 * yReserves / (xReserves * 1000 + xInput * 997);
    }
    function getLiquidity(address lp) public view returns(uint256) { return liquidity[lp]; }
    function ethToToken() public payable nonReentrant returns(uint256 tokenOutput) {
        if(msg.value == 0) revert InvalidEthAmount();
        tokenOutput = price(msg.value,address(this).balance-msg.value,token.balanceOf(address(this)));
        if(!token.transfer(msg.sender,tokenOutput)) revert TransferFailed();
        emit EthToTokenSwap(msg.sender,tokenOutput,msg.value);
    }
    function tokenToEth(uint256 tokenInput) public nonReentrant returns(uint256 ethOutput) {
        if(tokenInput == 0) revert InvalidTokenAmount();
        ethOutput = price(tokenInput,token.balanceOf(address(this)),address(this).balance);
        if(!token.transferFrom(msg.sender,address(this),tokenInput)) revert TransferFailed();
        _send(msg.sender,ethOutput);
        emit TokenToEthSwap(msg.sender,tokenInput,ethOutput);
    }
    function deposit() public payable nonReentrant returns(uint256 tokensDeposited) {
        if(msg.value == 0) revert InvalidEthAmount();
        uint256 reserve = address(this).balance-msg.value;
        tokensDeposited = msg.value * token.balanceOf(address(this)) / reserve + 1;
        uint256 minted = msg.value * totalLiquidity / reserve;
        if(minted == 0) revert InsufficientLiquidity();
        liquidity[msg.sender] += minted; totalLiquidity += minted;
        if(!token.transferFrom(msg.sender,address(this),tokensDeposited)) revert TransferFailed();
        emit LiquidityProvided(msg.sender,minted,msg.value,tokensDeposited);
    }
    function withdraw(uint256 amount) public nonReentrant returns(uint256 ethAmount,uint256 tokenAmount) {
        if(amount == 0 || liquidity[msg.sender] < amount) revert InsufficientLiquidity();
        ethAmount = amount * address(this).balance / totalLiquidity;
        tokenAmount = amount * token.balanceOf(address(this)) / totalLiquidity;
        liquidity[msg.sender] -= amount; totalLiquidity -= amount;
        if(!token.transfer(msg.sender,tokenAmount)) revert TransferFailed();
        _send(msg.sender,ethAmount);
        emit LiquidityRemoved(msg.sender,amount,tokenAmount,ethAmount);
    }
    function _send(address to,uint256 amount) internal {
        (bool ok,) = to.call{value:amount}(""); if(!ok) revert TransferFailed();
    }
}
