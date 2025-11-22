import "dotenv/config";
import { Wallet, JsonRpcProvider, formatEther } from "ethers";

async function main() {
  const rpcUrl = process.env.AMOY_RPC_URL!;
  if (!rpcUrl) throw new Error("AMOY_RPC_URL not set in .env");

  let privateKey = process.env.AMOY_PRIVATE_KEY!;
  if (!privateKey) throw new Error("AMOY_PRIVATE_KEY not set in .env");

  if (!privateKey.startsWith("0x")) privateKey = "0x" + privateKey;

  const provider = new JsonRpcProvider(rpcUrl);
  const wallet = new Wallet(privateKey, provider);

  console.log("Wallet address:", wallet.address);

  // ✅ Correct way to get balance in ethers v6
  const balance = await provider.getBalance(wallet.address);
  console.log("Balance (MATIC):", formatEther(balance));

  const network = await provider.getNetwork();
  console.log("Connected to network:", network.name, "chainId:", network.chainId);
}

main().catch((err) => {
  console.error("Error:", err.message || err);
  process.exitCode = 1;
});
