import { artifacts, deployScript } from "../rocketh/deploy.js";
import { parseEther } from "viem";
export default deployScript(async env => {
  const diceGame = env.get("DiceGame");
  const riggedRoll = await env.deploy("RiggedRoll", {
    account: env.namedAccounts.deployer,
    artifact: artifacts.RiggedRoll,
    args: [diceGame.address],
  });
  await env.tx({ account: env.namedAccounts.deployer, to: riggedRoll.address, value: parseEther("0.005") });
}, { tags: ["RiggedRoll"] });
