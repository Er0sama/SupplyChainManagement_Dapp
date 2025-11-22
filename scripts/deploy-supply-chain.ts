import { network } from "hardhat";

const { ethers } = await network.connect();

async function main() {
  console.log("🚀 Deploying SaadLone_SupplyChain contract...\n");

  // Get the contract factory
  const SupplyChain = await ethers.getContractFactory("SaadLone_SupplyChain");

  // Deploy the contract
  console.log("📝 Deploying contract...");
  const supplyChain = await SupplyChain.deploy();

  // Wait for deployment to finish
  await supplyChain.waitForDeployment();

  // Get the deployed contract address
  const address = await supplyChain.getAddress();

  console.log("\n✅ Contract deployed successfully!");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📍 Contract Address:", address);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // Get deployer info
  const [deployer] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const balance = await ethers.provider.getBalance(deployerAddress);

  console.log("👤 Deployer Address:", deployerAddress);
  console.log("💰 Deployer Balance:", ethers.formatEther(balance), "MATIC\n");

  // Next steps
  console.log("📋 Next Steps:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("1. Copy the contract address above");
  console.log("2. Create frontend/.env.local file:");
  console.log(`   echo "NEXT_PUBLIC_CONTRACT_ADDRESS=${address}" > frontend/.env.local`);
  console.log("3. Start the frontend:");
  console.log("   cd frontend && npm install && npm run dev");
  console.log("4. Open http://localhost:3000 in your browser");
  console.log("5. Switch MetaMask to Polygon Amoy network");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // Contract details
  console.log("📊 Contract Details:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  const owner = await supplyChain.owner();
  const shippingFee = await supplyChain.shippingFee();
  const retailerMargin = await supplyChain.retailerMargin();

  console.log("👑 Owner:", owner);
  console.log("🚢 Shipping Fee:", ethers.formatEther(shippingFee), "MATIC");
  console.log("💵 Retailer Margin:", ethers.formatEther(retailerMargin), "MATIC");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log("🔍 View on Amoy PolygonScan:");
  console.log(`https://amoy.polygonscan.com/address/${address}\n`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed!");
    console.error(error);
    process.exit(1);
  });




