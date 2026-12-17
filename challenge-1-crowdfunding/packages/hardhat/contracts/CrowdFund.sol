// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;
import "./FundingRecipient.sol";
contract CrowdFund {
    error NotOpenToWithdraw();
    error TooEarly(uint256 deadline, uint256 currentTimestamp);
    error AlreadyCompleted();
    error DeadlinePassed();
    error WithdrawTransferFailed(address to, uint256 amount);
    FundingRecipient public fundingRecipient;
    mapping(address => uint256) public balances;
    uint256 public constant threshold = 1 ether;
    uint256 public deadline = block.timestamp + 72 hours;
    bool public openToWithdraw;
    event Contribution(address indexed contributor, uint256 amount);
    modifier notCompleted() {
        if (fundingRecipient.completed()) revert AlreadyCompleted();
        _;
    }
    constructor(address fundingRecipientAddress) {
        fundingRecipient = FundingRecipient(fundingRecipientAddress);
    }
    function contribute() public payable notCompleted {
        if (block.timestamp >= deadline || openToWithdraw) revert DeadlinePassed();
        balances[msg.sender] += msg.value;
        emit Contribution(msg.sender, msg.value);
    }
    function withdraw() public notCompleted {
        if (!openToWithdraw) revert NotOpenToWithdraw();
        uint256 amount = balances[msg.sender];
        balances[msg.sender] = 0;
        (bool ok,) = msg.sender.call{value: amount}("");
        if (!ok) revert WithdrawTransferFailed(msg.sender, amount);
    }
    function execute() public notCompleted {
        if (block.timestamp < deadline) revert TooEarly(deadline, block.timestamp);
        if (address(this).balance >= threshold && !openToWithdraw) {
            fundingRecipient.complete{value: address(this).balance}();
        } else { openToWithdraw = true; }
    }
    receive() external payable { contribute(); }
    function timeLeft() public view returns (uint256) {
        return block.timestamp >= deadline ? 0 : deadline - block.timestamp;
    }
}
