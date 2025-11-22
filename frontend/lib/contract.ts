/**
 * CONTRACT INTERACTION LAYER
 *
 * This file handles all interactions with the SaadLone_SupplyChain smart contract.
 * It provides a clean interface between the frontend and the blockchain.
 *
 * LEARNING POINTS:
 * 1. Using ethers.js to connect to MetaMask
 * 2. Reading from smart contracts (view functions)
 * 3. Writing to smart contracts (transactions)
 * 4. Handling contract events
 * 5. Managing wallet connections
 */

import { ethers } from 'ethers';

// Extend Window interface to include ethereum
declare global {
  interface Window {
    ethereum?: any;
  }
}

// Contract ABI - Complete ABI from compiled contract
const CONTRACT_ABI = [
  // Events
  "event ProductRegistered(uint256 productId, string name, address indexed owner)",
  "event OwnershipTransferred(uint256 indexed productId, address indexed from, address indexed to, uint256 timestamp)",
  "event ProductPurchased(uint256 productId, address indexed buyer, uint256 timestamp)",

  // Read functions
  "function owner() view returns (address)",
  "function roles(address) view returns (uint8)",
  "function products(uint256) view returns (string name, string description, uint8 status, address currentOwner)",
  "function productPrices(uint256) view returns (uint256)",
  "function productManufacturers(uint256) view returns (address)",
  "function shippingFee() view returns (uint256)",
  "function retailerMargin() view returns (uint256)",
  "function retailerPayments(address, uint256) view returns (uint256 amountPaid, bool paid)",
  "function customerPayments(address, uint256) view returns (uint256 amountPaid, bool paid)",
  "function userBalances(address, uint256) view returns (uint256)",
  "function getTotalPrice(uint256 _productId) view returns (uint256)",
  "function getProduct(uint256 _productId) view returns (tuple(string name, string description, uint8 status, address currentOwner))",
  "function hasCustomerPaid(address _customer, uint256 _productId) view returns (bool)",

  // Write functions
  "function registerRole(address _user, uint8 _role)",
  "function registerProduct(string memory _name, string memory _description, uint256 _price)",
  "function deliverToDistributor(uint256 _productId, address _distributor)",
  "function receiverProductFromDistributor(uint256 _productId) payable",
  "function deliverToRetailer(uint256 _productId, address _retailer)",
  "function purchaseProduct(uint256 _productId) payable",
  "function sellToCustomer(uint256 _productId, address _customer)",
  "function withdraw(uint256 _productId)",
  "function renounceOwnership()",
  "function transferOwnership(address newOwner)"
];

// Network configuration
const AMOY_CHAIN_ID = 80002;
const AMOY_NETWORK_CONFIG = {
  chainId: `0x${AMOY_CHAIN_ID.toString(16)}`, // 0x13882
  chainName: 'Polygon Amoy Testnet',
  nativeCurrency: {
    name: 'MATIC',
    symbol: 'MATIC',
    decimals: 18,
  },
  rpcUrls: ['https://rpc-amoy.polygon.technology/'],
  blockExplorerUrls: ['https://amoy.polygonscan.com/'],
};

// Contract address from environment variable
export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "";

// Validate contract address on module load
if (typeof window !== 'undefined' && !CONTRACT_ADDRESS) {
  console.error('NEXT_PUBLIC_CONTRACT_ADDRESS is not set in .env.local');
}

// Role enum mapping (must match your Solidity contract)
export enum Role {
  Manufacturer = 0,
  Distributor = 1,
  Retailer = 2,
  Customer = 3
}

// Status enum mapping (must match your Solidity contract)
export enum Status {
  Manufactured = 0,
  InTransit = 1,
  Delivered = 2,
  Sold = 3
}

// Type definitions for better TypeScript support
export interface Product {
  name: string;
  description: string;
  status: Status;
  currentOwner: string;
  price?: bigint;
  manufacturer?: string;
}

export interface PaymentStatus {
  amountPaid: bigint;
  paid: boolean;
}

/**
 * Switch to Polygon Amoy network
 */
export async function switchToAmoyNetwork(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.ethereum) {
    return false;
  }

  try {
    // Try to switch to the network
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: AMOY_NETWORK_CONFIG.chainId }],
    });
    return true;
  } catch (switchError: any) {
    // This error code indicates that the chain has not been added to MetaMask
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [AMOY_NETWORK_CONFIG],
        });
        return true;
      } catch (addError) {
        console.error('Error adding network:', addError);
        return false;
      }
    }
    console.error('Error switching network:', switchError);
    return false;
  }
}

/**
 * Check if currently on Amoy network
 */
export async function isOnAmoyNetwork(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.ethereum) {
    return false;
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum);
    const network = await provider.getNetwork();
    return network.chainId === BigInt(AMOY_CHAIN_ID);
  } catch (error) {
    console.error('Error checking network:', error);
    return false;
  }
}

/**
 * Get the connected wallet's provider and signer
 * This is the foundation for all contract interactions
 */
export async function getProviderAndSigner() {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('Please install MetaMask or another Web3 wallet');
  }

  // Create provider from MetaMask
  const provider = new ethers.BrowserProvider(window.ethereum);

  // Request account access first
  await provider.send("eth_requestAccounts", []);

  // Get signer (the user's wallet that can sign transactions)
  const signer = await provider.getSigner();

  // Check if on correct network
  const network = await provider.getNetwork();
  if (network.chainId !== BigInt(AMOY_CHAIN_ID)) {
    // Try to switch automatically
    const switched = await switchToAmoyNetwork();
    if (!switched) {
      throw new Error(
        `Please switch to Polygon Amoy Testnet in MetaMask.\n\n` +
        `Current Network: Chain ID ${network.chainId}\n` +
        `Required Network: Polygon Amoy (Chain ID: ${AMOY_CHAIN_ID})`
      );
    }
    // Get fresh provider after network switch
    const newProvider = new ethers.BrowserProvider(window.ethereum);
    const newSigner = await newProvider.getSigner();
    return { provider: newProvider, signer: newSigner };
  }

  return { provider, signer };
}

/**
 * Get the contract instance
 * @param withSigner - If true, returns contract connected to signer (for writing)
 *                     If false, returns read-only contract
 */
export async function getContract(withSigner: boolean = false) {
  const { provider, signer } = await getProviderAndSigner();

  if (withSigner) {
    // For write operations (transactions)
    return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  } else {
    // For read operations (free, no gas)
    return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
  }
}

/**
 * Connect to MetaMask and get user's address
 */
export async function connectWallet(): Promise<string> {
  try {
    const { signer } = await getProviderAndSigner();
    const address = await signer.getAddress();
    return address;
  } catch (error) {
    console.error('Error connecting wallet:', error);
    throw error;
  }
}

/**
 * Get the user's role from the contract
 */
export async function getUserRole(address: string): Promise<Role> {
  try {
    const contract = await getContract(false);
    const role = await contract.roles(address);
    return Number(role) as Role;
  } catch (error: any) {
    console.error('Error getting user role:', error);
    // Check if it's a contract address issue
    if (error?.code === 'BAD_DATA' || error?.message?.includes('could not decode result')) {
      throw new Error(
        `Contract error: The contract at ${CONTRACT_ADDRESS} may not be deployed correctly. ` +
        'Please check the contract address in .env.local or redeploy the contract.'
      );
    }
    throw error;
  }
}

/**
 * Check if the connected address is the contract owner
 */
export async function isOwner(address: string): Promise<boolean> {
  try {
    const contract = await getContract(false);
    const ownerAddress = await contract.owner();
    return ownerAddress.toLowerCase() === address.toLowerCase();
  } catch (error: any) {
    console.error('Error checking owner:', error);
    // Check if it's a contract address issue
    if (error?.code === 'BAD_DATA' || error?.message?.includes('could not decode result')) {
      console.warn(
        `Contract error: The contract at ${CONTRACT_ADDRESS} may not be deployed correctly. ` +
        'Please check the contract address in .env.local or redeploy the contract.'
      );
    }
    return false;
  }
}

// ============================================================================
// ADMIN FUNCTIONS (Only contract owner)
// ============================================================================

/**
 * Register a role for a user (owner only)
 */
export async function registerRole(userAddress: string, role: Role): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);
    const tx = await contract.registerRole(userAddress, role);
    return tx;
  } catch (error) {
    console.error('Error registering role:', error);
    throw error;
  }
}

// ============================================================================
// MANUFACTURER FUNCTIONS
// ============================================================================

/**
 * Register a new product (manufacturer only)
 */
export async function registerProduct(
  name: string,
  description: string,
  priceInEther: string
): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);
    const priceInWei = ethers.parseEther(priceInEther);
    const tx = await contract.registerProduct(name, description, priceInWei);
    return tx;
  } catch (error) {
    console.error('Error registering product:', error);
    throw error;
  }
}

/**
 * Deliver product to distributor (manufacturer only)
 */
export async function deliverToDistributor(
  productId: number,
  distributorAddress: string
): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);
    const tx = await contract.deliverToDistributor(productId, distributorAddress);
    return tx;
  } catch (error) {
    console.error('Error delivering to distributor:', error);
    throw error;
  }
}

// ============================================================================
// DISTRIBUTOR FUNCTIONS
// ============================================================================

/**
 * Deliver product to retailer (distributor only)
 */
export async function deliverToRetailer(
  productId: number,
  retailerAddress: string
): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);
    const tx = await contract.deliverToRetailer(productId, retailerAddress);
    return tx;
  } catch (error) {
    console.error('Error delivering to retailer:', error);
    throw error;
  }
}

// ============================================================================
// RETAILER FUNCTIONS
// ============================================================================

/**
 * Pay for product from distributor (retailer only)
 */
export async function payForProductFromDistributor(
  productId: number
): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);

    // Get the required payment amount
    const productPrice = await contract.productPrices(productId);
    const shippingFee = await contract.shippingFee();
    const totalPrice = productPrice + shippingFee;

    // Send transaction with ETH
    const tx = await contract.receiverProductFromDistributor(productId, {
      value: totalPrice
    });
    return tx;
  } catch (error) {
    console.error('Error paying for product:', error);
    throw error;
  }
}

/**
 * Sell product to customer (retailer only)
 */
export async function sellToCustomer(
  productId: number,
  customerAddress: string
): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);
    const tx = await contract.sellToCustomer(productId, customerAddress);
    return tx;
  } catch (error) {
    console.error('Error selling to customer:', error);
    throw error;
  }
}

// ============================================================================
// CUSTOMER FUNCTIONS
// ============================================================================

/**
 * Purchase product (customer only)
 */
export async function purchaseProduct(productId: number): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);

    // Get the total price
    const totalPrice = await contract.getTotalPrice(productId);

    // Send transaction with ETH
    const tx = await contract.purchaseProduct(productId, {
      value: totalPrice
    });
    return tx;
  } catch (error) {
    console.error('Error purchasing product:', error);
    throw error;
  }
}

// ============================================================================
// GENERAL FUNCTIONS (All users)
// ============================================================================

/**
 * Withdraw earned balance for a product
 */
export async function withdraw(productId: number): Promise<ethers.ContractTransactionResponse> {
  try {
    const contract = await getContract(true);
    const tx = await contract.withdraw(productId);
    return tx;
  } catch (error) {
    console.error('Error withdrawing funds:', error);
    throw error;
  }
}

/**
 * Get product details
 */
export async function getProduct(productId: number): Promise<Product> {
  try {
    const contract = await getContract(false);
    const product = await contract.getProduct(productId);
    const price = await contract.productPrices(productId);
    const manufacturer = await contract.productManufacturers(productId);

    return {
      name: product.name,
      description: product.description,
      status: Number(product.status) as Status,
      currentOwner: product.currentOwner,
      price: price,
      manufacturer: manufacturer
    };
  } catch (error) {
    console.error('Error getting product:', error);
    throw error;
  }
}

/**
 * Get user's balance for a product
 */
export async function getUserBalance(address: string, productId: number): Promise<bigint> {
  try {
    const contract = await getContract(false);
    const balance = await contract.userBalances(address, productId);
    return balance;
  } catch (error) {
    console.error('Error getting user balance:', error);
    throw error;
  }
}

/**
 * Get retailer payment status
 */
export async function getRetailerPaymentStatus(
  retailerAddress: string,
  productId: number
): Promise<PaymentStatus> {
  try {
    const contract = await getContract(false);
    const payment = await contract.retailerPayments(retailerAddress, productId);
    return {
      amountPaid: payment.amountPaid,
      paid: payment.paid
    };
  } catch (error) {
    console.error('Error getting retailer payment status:', error);
    throw error;
  }
}

/**
 * Get customer payment status
 */
export async function getCustomerPaymentStatus(
  customerAddress: string,
  productId: number
): Promise<PaymentStatus> {
  try {
    const contract = await getContract(false);
    const payment = await contract.customerPayments(customerAddress, productId);
    return {
      amountPaid: payment.amountPaid,
      paid: payment.paid
    };
  } catch (error) {
    console.error('Error getting customer payment status:', error);
    throw error;
  }
}

/**
 * Get contract fees
 */
export async function getFees(): Promise<{ shippingFee: bigint; retailerMargin: bigint }> {
  try {
    const contract = await getContract(false);
    const shippingFee = await contract.shippingFee();
    const retailerMargin = await contract.retailerMargin();
    return { shippingFee, retailerMargin };
  } catch (error) {
    console.error('Error getting fees:', error);
    throw error;
  }
}

// ============================================================================
// EVENT LISTENERS
// ============================================================================

/**
 * Listen for ProductRegistered events
 */
export async function onProductRegistered(
  callback: (productId: bigint, name: string, owner: string) => void
) {
  try {
    const contract = await getContract(false);
    contract.on("ProductRegistered", callback);

    // Return cleanup function
    return () => {
      contract.off("ProductRegistered", callback);
    };
  } catch (error) {
    console.error('Error setting up ProductRegistered listener:', error);
    throw error;
  }
}

/**
 * Listen for OwnershipTransferred events
 */
export async function onOwnershipTransferred(
  callback: (productId: bigint, from: string, to: string, timestamp: bigint) => void
) {
  try {
    const contract = await getContract(false);
    contract.on("OwnershipTransferred", callback);

    return () => {
      contract.off("OwnershipTransferred", callback);
    };
  } catch (error) {
    console.error('Error setting up OwnershipTransferred listener:', error);
    throw error;
  }
}

/**
 * Listen for ProductPurchased events
 */
export async function onProductPurchased(
  callback: (productId: bigint, buyer: string, timestamp: bigint) => void
) {
  try {
    const contract = await getContract(false);
    contract.on("ProductPurchased", callback);

    return () => {
      contract.off("ProductPurchased", callback);
    };
  } catch (error) {
    console.error('Error setting up ProductPurchased listener:', error);
    throw error;
  }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Format Wei to Ether for display
 */
export function formatEther(wei: bigint): string {
  return ethers.formatEther(wei);
}

/**
 * Parse Ether string to Wei
 */
export function parseEther(ether: string): bigint {
  return ethers.parseEther(ether);
}

/**
 * Get role name from enum
 */
export function getRoleName(role: Role): string {
  switch (role) {
    case Role.Manufacturer:
      return 'Manufacturer';
    case Role.Distributor:
      return 'Distributor';
    case Role.Retailer:
      return 'Retailer';
    case Role.Customer:
      return 'Customer';
    default:
      return 'Unknown';
  }
}

/**
 * Get status name from enum
 */
export function getStatusName(status: Status): string {
  switch (status) {
    case Status.Manufactured:
      return 'Manufactured';
    case Status.InTransit:
      return 'In Transit';
    case Status.Delivered:
      return 'Delivered';
    case Status.Sold:
      return 'Sold';
    default:
      return 'Unknown';
  }
}

/**
 * Get status color for UI
 */
export function getStatusColor(status: Status): string {
  switch (status) {
    case Status.Manufactured:
      return 'bg-gray-100 text-gray-800';
    case Status.InTransit:
      return 'bg-blue-100 text-blue-800';
    case Status.Delivered:
      return 'bg-green-100 text-green-800';
    case Status.Sold:
      return 'bg-purple-100 text-purple-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

// ============================================================================
// ERROR HANDLING
// ============================================================================

/**
 * Parse and format contract errors for user display
 */
export function parseContractError(error: any): string {
  if (error.reason) {
    return error.reason;
  }

  if (error.message) {
    // Extract revert reason from error message
    const match = error.message.match(/reverted with reason string '(.+)'/);
    if (match) {
      return match[1];
    }

    // Handle user rejected transaction
    if (error.message.includes('user rejected')) {
      return 'Transaction was rejected';
    }

    return error.message;
  }

  return 'An unknown error occurred';
}

/**
 * Setup network change listener
 * Returns cleanup function to remove listener
 */
export function setupNetworkListener(): () => void {
  if (typeof window === 'undefined' || !window.ethereum) {
    return () => {};
  }

  const handleChainChanged = (chainId: string) => {
    console.log('Network changed to:', chainId);
    // Reload the page when network changes to refresh state
    window.location.reload();
  };

  const handleAccountsChanged = (accounts: string[]) => {
    console.log('Accounts changed:', accounts);
    // Reload the page when account changes to refresh state
    if (accounts.length === 0) {
      console.log('Please connect to MetaMask.');
    } else {
      window.location.reload();
    }
  };

  window.ethereum.on('chainChanged', handleChainChanged);
  window.ethereum.on('accountsChanged', handleAccountsChanged);

  // Return cleanup function
  return () => {
    if (window.ethereum) {
      window.ethereum.removeListener('chainChanged', handleChainChanged);
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
    }
  };
}
