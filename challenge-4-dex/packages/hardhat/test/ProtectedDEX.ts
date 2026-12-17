import { network } from "hardhat";
import { expect } from "chai";

describe("ProtectedDEX extension — output bounds and deadlines", function () {
  let ethers: Awaited<ReturnType<typeof network.create>>["ethers"];
  before(async () => {
    ({ ethers } = await network.create());
  });
  async function fixture() {
    const [owner, trader] = await ethers.getSigners();
    const token = await (await ethers.getContractFactory("Balloons")).deploy();
    const dex = await (await ethers.getContractFactory("ProtectedDEX")).deploy(await token.getAddress());
    await token.approve(await dex.getAddress(), ethers.parseEther("1000"));
    await dex.init(ethers.parseEther("100"), { value: ethers.parseEther("10") });
    await token.transfer(trader.address, ethers.parseEther("100"));
    await token.connect(trader).approve(await dex.getAddress(), ethers.parseEther("100"));
    const deadline = BigInt((await ethers.provider.getBlock("latest"))!.timestamp + 1200);
    return { owner, trader, token, dex, deadline };
  }
  it("executes ETH to BAL at the quoted bound and emits protection parameters", async () => {
    const { trader, token, dex, deadline } = await fixture();
    const amount = ethers.parseEther("0.1"),
      quote = await dex.quoteEthToToken(amount);
    await expect(dex.connect(trader).ethToTokenProtected(quote, deadline, { value: amount }))
      .to.emit(dex, "ProtectedSwap")
      .withArgs(trader.address, true, amount, quote, quote, deadline);
    expect(await token.balanceOf(trader.address)).to.equal(ethers.parseEther("100") + quote);
  });
  it("executes BAL to ETH using approve and the protected entrypoint", async () => {
    const { trader, token, dex, deadline } = await fixture();
    const amount = ethers.parseEther("1"),
      quote = await dex.quoteTokenToEth(amount);
    const reserve = await ethers.provider.getBalance(await dex.getAddress());
    await expect(dex.connect(trader).tokenToEthProtected(amount, quote, deadline))
      .to.emit(dex, "ProtectedSwap")
      .withArgs(trader.address, false, amount, quote, quote, deadline);
    expect(await ethers.provider.getBalance(await dex.getAddress())).to.equal(reserve - quote);
    expect(await token.balanceOf(trader.address)).to.equal(ethers.parseEther("99"));
  });
  it("reverts a stale ETH quote after another trade; reserves and token balances roll back", async () => {
    const { trader, token, dex, deadline } = await fixture();
    const amount = ethers.parseEther("0.1"),
      quote = await dex.quoteEthToToken(amount);
    await dex.ethToToken({ value: ethers.parseEther("2") });
    const ethBefore = await ethers.provider.getBalance(await dex.getAddress());
    const tokensBefore = await token.balanceOf(await dex.getAddress());
    const traderBefore = await token.balanceOf(trader.address);
    await expect(
      dex.connect(trader).ethToTokenProtected((quote * 995n) / 1000n, deadline, { value: amount }),
    ).to.be.revertedWithCustomError(dex, "InsufficientOutput");
    expect(await ethers.provider.getBalance(await dex.getAddress())).to.equal(ethBefore);
    expect(await token.balanceOf(await dex.getAddress())).to.equal(tokensBefore);
    expect(await token.balanceOf(trader.address)).to.equal(traderBefore);
  });
  it("rolls back token transfers and allowance use when a stale BAL quote fails", async () => {
    const { trader, token, dex, deadline } = await fixture();
    const amount = ethers.parseEther("1"),
      quote = await dex.quoteTokenToEth(amount);
    await dex.tokenToEth(ethers.parseEther("10"));
    const balance = await token.balanceOf(trader.address);
    const allowance = await token.allowance(trader.address, await dex.getAddress());
    await expect(dex.connect(trader).tokenToEthProtected(amount, quote, deadline)).to.be.revertedWithCustomError(
      dex,
      "InsufficientOutput",
    );
    expect(await token.balanceOf(trader.address)).to.equal(balance);
    expect(await token.allowance(trader.address, await dex.getAddress())).to.equal(allowance);
  });
  it("rejects an expired order before receiving tokens or swapping", async () => {
    const { trader, dex } = await fixture();
    await expect(
      dex.connect(trader).ethToTokenProtected(1n, 1n, { value: ethers.parseEther("0.1") }),
    ).to.be.revertedWithCustomError(dex, "DeadlineExpired");
    await expect(dex.connect(trader).tokenToEthProtected(1n, 1n, 1n)).to.be.revertedWithCustomError(
      dex,
      "DeadlineExpired",
    );
  });
  it("rejects zero minimum output in both directions", async () => {
    const { dex, deadline } = await fixture();
    await expect(dex.ethToTokenProtected(0n, deadline, { value: 1n })).to.be.revertedWithCustomError(
      dex,
      "ZeroMinimumOutput",
    );
    await expect(dex.tokenToEthProtected(1n, 0n, deadline)).to.be.revertedWithCustomError(dex, "ZeroMinimumOutput");
  });
});
