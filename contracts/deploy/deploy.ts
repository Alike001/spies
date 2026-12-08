import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

/** cUSDTMock (ERC-7984) on Sepolia, from zama-ai/protocol-registry testnet.json (CONFIDENTIAL_USDT_MOCK). */
const SEPOLIA_CUSDT_MOCK = "0x4E7B06D78965594eB5EF5414c357ca21E1554491";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;
  let token = SEPOLIA_CUSDT_MOCK;
  if (hre.network.name !== "sepolia") {
    const mock = await deploy("MockConfidentialToken", { from: deployer, log: true });
    token = mock.address;
  }
  const game = await deploy("SpiesGame", { from: deployer, args: [token], log: true });
  console.log(`SpiesGame: ${game.address} (token ${token})`);
};
export default func;
func.id = "deploy_spies";
func.tags = ["SpiesGame"];
