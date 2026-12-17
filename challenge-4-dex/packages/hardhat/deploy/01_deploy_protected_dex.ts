import { parseEther } from "viem";
import { artifacts, deployScript } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;
    const balloons = env.get<typeof artifacts.Balloons.abi>("Balloons");
    const dex = await env.deploy("ProtectedDEX", {
      account: deployer,
      artifact: artifacts.ProtectedDEX,
      args: [balloons.address],
    });
    const supply = await env.read(dex, { functionName: "totalLiquidity", args: [] });
    if (supply === 0n) {
      const local = env.network.chain.id === 31337;
      const tokenAmount = parseEther(local ? "100" : "5");
      await env.execute(balloons, { functionName: "approve", args: [dex.address, tokenAmount], account: deployer });
      await env.execute(dex, {
        functionName: "init",
        args: [tokenAmount],
        value: parseEther(local ? "10" : "0.001"),
        account: deployer,
      });
    }
  },
  { tags: ["ProtectedDEX"], dependencies: ["Balloons"] },
);
