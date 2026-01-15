# Supply Chain Management

A blockchain-based supply chain tracking system built with Solidity and Next.js.

## What it does

Tracks products from manufacturer to customer with four roles:
- **Manufacturer** - Creates products
- **Distributor** - Ships products to retailers
- **Retailer** - Receives and sells to customers
- **Customer** - Purchases products

Each transaction is recorded on-chain with payments automatically distributed to the right parties.

## Tech Stack

- Hardhat + Solidity for smart contracts
- Next.js + TypeScript for the frontend
- Ethers.js for blockchain interaction
- Tailwind CSS for styling

## Getting Started

Install dependencies:
```bash
npm install
cd frontend && npm install
```

Run a local node:
```bash
npx hardhat node
```

Deploy the contract:
```bash
npx hardhat run scripts/deploy-supply-chain.ts --network localhost
```

Start the frontend:
```bash
cd frontend
npm run dev
```

## Contract

The main contract is `SaadLone_SupplyChain.sol`. It handles:
- Role-based access control
- Product registration and ownership transfers
- Payment tracking and withdrawals
- Shipping fees and retailer margins

## Testing

```bash
npx hardhat test
```
