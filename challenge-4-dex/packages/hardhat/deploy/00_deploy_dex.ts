import { parseEther } from "viem";
import { artifacts, deployScript } from "../rocketh/deploy.js";

/**
 * Deploys "Balloons" and "DEX".
 *
 * On localhost, the deployer account is the one that comes with Hardhat, which is already funded.
 *
 * When deploying to live networks (e.g `yarn deploy --network sepolia`), the deployer account
 * should have sufficient balance to pay for the gas fees for contract creation.
 *
 * You can generate a random account with `yarn generate` which will fill DEPLOYER_PRIVATE_KEY_ENCRYPTED
 * in the .env file (used in hardhat.config.ts).
 * Run `yarn account` to check the deployer balance on every network.
 */
export default deployScript(
  async ({ deploy, execute, read, namedAccounts }) => {
    const { deployer } = namedAccounts;

    const balloons = await deploy("Balloons", {
      account: deployer,
      artifact: artifacts.Balloons,
      args: [],
    });

    const dex = await deploy("DEX", {
      account: deployer,
      artifact: artifacts.DEX,
      args: [balloons.address],
    });

    // Small initial ETH reserve suitable for Sepolia faucet funds.
    const initialTokens = parseEther("5");
    const supply = await read(dex, { functionName: "totalLiquidity", args: [] });
    if (BigInt(supply) === 0n) {
      const allowance = await read(balloons, { functionName: "allowance", args: [deployer, dex.address] });
      if (allowance < initialTokens) {
        await execute(balloons, { functionName: "approve", args: [dex.address, initialTokens], account: deployer });
      }
      await execute(dex, { functionName: "init", args: [initialTokens], value: parseEther("0.001"), account: deployer });
    }

  },
  // Tags are useful if you have multiple deploy files and only want to run one of them.
  // e.g. yarn deploy --tags DEX
  { tags: ["Balloons", "DEX"] },
);
