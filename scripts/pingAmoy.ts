import "dotenv/config";
import { JsonRpcProvider } from "ethers";

async function main() {
  const rpcUrl = process.env.AMOY_RPC_URL!;
  if (!rpcUrl) throw new Error("AMOY_RPC_URL not set in .env");

  // Connect to the network
  const provider = new JsonRpcProvider(rpcUrl);

  // Get network info
  const network = await provider.getNetwork();
  console.log("Connected to network:", network.name, "chainId:", network.chainId);

  // Get latest block
  const blockNumber = await provider.getBlockNumber();
  console.log("Latest block number:", blockNumber);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
